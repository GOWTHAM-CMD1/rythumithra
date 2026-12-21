import { Body, Controller, Get, Injectable, Module, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KycDocType, KycStatus } from '@prisma/client';
import {
  providerProfileSchema,
  submitKycDocSchema,
  type ProviderProfileInput,
  type SubmitKycDocInput,
} from '@rythumithra/validators';
import { getEnv } from '../../common/config/env.config';
import { encryptPii } from '../../common/crypto/crypto.util';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class ProvidersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.serviceProviderProfile.findUnique({ where: { userId } });
    if (!profile) return null;
    return {
      ...profile,
      gstNumberEnc: undefined,
      hasGstNumber: Boolean(profile.gstNumberEnc),
      ratingAvg: profile.ratingAvg.toString(),
    };
  }

  async upsertProfile(userId: string, input: ProviderProfileInput) {
    const gstNumberEnc = input.gstNumber
      ? encryptPii(input.gstNumber, getEnv().PII_ENCRYPTION_KEY)
      : undefined;

    const profile = await this.prisma.serviceProviderProfile.upsert({
      where: { userId },
      update: {
        businessName: input.businessName,
        providerTypes: input.providerTypes,
        serviceRadiusKm: input.serviceRadiusKm,
        district: input.district,
        state: input.state,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        ...(gstNumberEnc !== undefined ? { gstNumberEnc } : {}),
      },
      create: {
        userId,
        businessName: input.businessName,
        providerTypes: input.providerTypes,
        serviceRadiusKm: input.serviceRadiusKm,
        district: input.district,
        state: input.state,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        gstNumberEnc: gstNumberEnc ?? null,
      },
    });

    await this.prisma.updatePointLocation(
      'service_provider_profiles',
      'base_location',
      profile.id,
      input.latitude,
      input.longitude,
    );

    await this.auditService.log({
      actorId: userId,
      actorRole: 'PROVIDER',
      action: 'PROVIDER_PROFILE_SAVED',
      entityType: 'SERVICE_PROVIDER_PROFILE',
      entityId: profile.id,
      afterState: { businessName: profile.businessName, providerTypes: profile.providerTypes },
    });

    return {
      ...profile,
      gstNumberEnc: undefined,
      hasGstNumber: Boolean(profile.gstNumberEnc),
      ratingAvg: profile.ratingAvg.toString(),
    };
  }

  async submitKycDocument(userId: string, input: SubmitKycDocInput) {
    const doc = await this.prisma.$transaction(async (tx) => {
      const created = await tx.kycDocument.create({
        data: {
          userId,
          docType: input.docType as KycDocType,
          maskedNumber: input.maskedNumber,
          s3ObjectKey: input.s3ObjectKey,
          mimeType: input.mimeType,
          status: KycStatus.PENDING,
        },
      });

      await tx.serviceProviderProfile.updateMany({
        where: { userId, kycStatus: { in: [KycStatus.UNSUBMITTED, KycStatus.REJECTED] } },
        data: { kycStatus: KycStatus.PENDING },
      });

      await tx.farmerProfile.updateMany({
        where: { userId, kycStatus: { in: [KycStatus.UNSUBMITTED, KycStatus.REJECTED] } },
        data: { kycStatus: KycStatus.PENDING },
      });

      await this.auditService.log(
        {
          actorId: userId,
          action: 'KYC_DOCUMENT_SUBMITTED',
          entityType: 'KYC_DOCUMENT',
          entityId: created.id,
          afterState: { docType: created.docType, maskedNumber: created.maskedNumber },
        },
        tx,
      );

      return created;
    });

    return doc;
  }

  async listKycDocuments(userId: string) {
    return this.prisma.kycDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }
}

@ApiTags('Providers')
@ApiBearerAuth()
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @RequirePermissions('provider:profile:read')
  @Get('profile')
  getProfile(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.providersService.getProfile(user.userId);
  }

  @RequirePermissions('provider:profile:write')
  @Put('profile')
  upsertProfile(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(providerProfileSchema)) body: ProviderProfileInput,
  ) {
    return this.providersService.upsertProfile(user.userId, body);
  }

  @RequirePermissions('provider:kyc:submit')
  @Post('kyc')
  submitKyc(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(submitKycDocSchema)) body: SubmitKycDocInput,
  ) {
    return this.providersService.submitKycDocument(user.userId, body);
  }

  @RequirePermissions('provider:kyc:submit')
  @Get('kyc')
  listKyc(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.providersService.listKycDocuments(user.userId);
  }
}

@Module({
  controllers: [ProvidersController],
  providers: [ProvidersService],
  exports: [ProvidersService],
})
export class ProvidersModule {}
