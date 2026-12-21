import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KycStatus, LandAgreementType } from '@prisma/client';
import {
  createLandAgreementSchema,
  createLandListingSchema,
  type CreateLandListingInput,
} from '@rythumithra/validators';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class LandService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listListings(district?: string) {
    const items = await this.prisma.landListing.findMany({
      where: {
        isAvailable: true,
        ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
      },
      include: { owner: { select: { businessName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return items.map((l) => ({
      ...l,
      ownerName: l.owner.businessName,
      areaAcres: l.areaAcres.toString(),
    }));
  }

  async createListing(userId: string, input: CreateLandListingInput) {
    const owner = await this.prisma.serviceProviderProfile.findUnique({ where: { userId } });
    if (!owner) throw new BadRequestException('Complete Service Provider profile first');
    if (owner.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException('Provider KYC must be VERIFIED before listing agricultural land');
    }

    const created = await this.prisma.landListing.create({
      data: {
        ownerId: owner.id,
        title: input.title,
        village: input.village,
        district: input.district,
        state: input.state,
        areaAcres: input.areaAcres,
        soilType: input.soilType,
        waterSource: input.waterSource,
        agreementTypes: input.agreementTypes as LandAgreementType[],
        annualRentPaise: input.annualRentInr ? Math.round(input.annualRentInr * 100) : null,
        cropSharePct: input.cropSharePct ?? null,
        minLeaseMonths: input.minLeaseMonths,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'LAND_LISTING_CREATED',
      entityType: 'LAND_LISTING',
      entityId: created.id,
      afterState: { title: created.title, district: created.district },
    });

    return {
      ...created,
      ownerName: owner.businessName,
      areaAcres: created.areaAcres.toString(),
    };
  }

  async createAgreementRequest(
    userId: string,
    input: z.infer<typeof createLandAgreementSchema>,
  ) {
    const land = await this.prisma.landListing.findUnique({ where: { id: input.landId } });
    if (!land || !land.isAvailable) {
      throw new NotFoundException('Land listing not available');
    }
    if (input.leaseMonths < land.minLeaseMonths) {
      throw new BadRequestException(
        `Minimum lease duration for this parcel is ${land.minLeaseMonths} months`,
      );
    }

    const agreementCode = `RM-LA-${randomInt(100000, 999999)}`;
    const agreement = await this.prisma.landAgreement.create({
      data: {
        agreementCode,
        landId: land.id,
        farmerId: userId,
        agreementType: input.agreementType as LandAgreementType,
        leaseMonths: input.leaseMonths,
        complianceNotes: `Standardized ${land.state} agricultural tenancy facilitation template acknowledged. Subject to local revenue registration where applicable.`,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'LAND_AGREEMENT_REQUESTED',
      entityType: 'LAND_AGREEMENT',
      entityId: agreement.id,
      afterState: { agreementCode, agreementType: agreement.agreementType },
    });

    return agreement;
  }

  async listAgreements(userId: string) {
    return this.prisma.landAgreement.findMany({
      where: {
        OR: [{ farmerId: userId }, { land: { owner: { userId } } }],
      },
      include: {
        land: { select: { title: true, village: true, district: true, state: true } },
        farmer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}

@ApiTags('Land Rental')
@ApiBearerAuth()
@Controller('land')
export class LandController {
  constructor(private readonly landService: LandService) {}

  @RequirePermissions('land:read')
  @Get('listings')
  list(@Query('district') district?: string) {
    return this.landService.listListings(district);
  }

  @RequirePermissions('land:manage')
  @Post('listings')
  create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createLandListingSchema)) body: CreateLandListingInput,
  ) {
    return this.landService.createListing(user.userId, body);
  }

  @RequirePermissions('land:read')
  @Post('agreements')
  requestAgreement(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createLandAgreementSchema))
    body: z.infer<typeof createLandAgreementSchema>,
  ) {
    return this.landService.createAgreementRequest(user.userId, body);
  }

  @RequirePermissions('land:read')
  @Get('agreements')
  listAgreements(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.landService.listAgreements(user.userId);
  }
}

@Module({
  controllers: [LandController],
  providers: [LandService],
})
export class LandModule {}
