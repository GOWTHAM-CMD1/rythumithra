import { Body, Controller, Get, Injectable, Module, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { farmerProfileSchema, type FarmerProfileInput } from '@rythumithra/validators';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

function computeOnboardingPct(input: FarmerProfileInput): number {
  let score = 40;
  if (input.village && input.mandal && input.district && input.state && input.pincode) score += 25;
  if (input.totalLandAcres > 0) score += 15;
  if (input.primaryCrops.length > 0) score += 10;
  if (input.latitude != null && input.longitude != null) score += 10;
  return Math.min(score, 100);
}

@Injectable()
export class FarmersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.farmerProfile.findUnique({ where: { userId } });
    if (!profile) return null;
    return {
      ...profile,
      totalLandAcres: profile.totalLandAcres.toString(),
    };
  }

  async upsertProfile(userId: string, input: FarmerProfileInput) {
    const onboardingPct = computeOnboardingPct(input);
    const profile = await this.prisma.farmerProfile.upsert({
      where: { userId },
      update: {
        village: input.village,
        mandal: input.mandal,
        district: input.district,
        state: input.state,
        pincode: input.pincode,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        totalLandAcres: input.totalLandAcres,
        farmingExperienceYrs: input.farmingExperienceYrs,
        primaryCrops: input.primaryCrops,
        onboardingPct,
      },
      create: {
        userId,
        village: input.village,
        mandal: input.mandal,
        district: input.district,
        state: input.state,
        pincode: input.pincode,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        totalLandAcres: input.totalLandAcres,
        farmingExperienceYrs: input.farmingExperienceYrs,
        primaryCrops: input.primaryCrops,
        onboardingPct,
      },
    });

    await this.prisma.updatePointLocation(
      'farmer_profiles',
      'home_location',
      profile.id,
      input.latitude,
      input.longitude,
    );

    await this.auditService.log({
      actorId: userId,
      actorRole: 'FARMER',
      action: 'FARMER_PROFILE_SAVED',
      entityType: 'FARMER_PROFILE',
      entityId: profile.id,
      afterState: { district: profile.district, state: profile.state, onboardingPct },
    });

    return {
      ...profile,
      totalLandAcres: profile.totalLandAcres.toString(),
    };
  }
}

@ApiTags('Farmers')
@ApiBearerAuth()
@Controller('farmers')
export class FarmersController {
  constructor(private readonly farmersService: FarmersService) {}

  @RequirePermissions('farmer:profile:read')
  @Get('profile')
  getProfile(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.farmersService.getProfile(user.userId);
  }

  @RequirePermissions('farmer:profile:write')
  @Put('profile')
  upsertProfile(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(farmerProfileSchema)) body: FarmerProfileInput,
  ) {
    return this.farmersService.upsertProfile(user.userId, body);
  }
}

@Module({
  controllers: [FarmersController],
  providers: [FarmersService],
  exports: [FarmersService],
})
export class FarmersModule {}
