import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CropSeasonType, ExpenseCategory } from '@prisma/client';
import {
  createCropSeasonSchema,
  createExpenseSchema,
  createFarmSchema,
  createHarvestSchema,
  type CreateCropSeasonInput,
  type CreateExpenseInput,
  type CreateFarmInput,
  type CreateHarvestInput,
} from '@rythumithra/validators';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

@Injectable()
export class CultivationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listFarms(farmerId: string) {
    const farms = await this.prisma.farm.findMany({
      where: { farmerId },
      orderBy: { createdAt: 'desc' },
    });
    return farms.map((f) => ({
      ...f,
      calculatedAreaAcres: f.calculatedAreaAcres.toString(),
      polygonCoords: Array.isArray(f.polygonCoords) ? f.polygonCoords : [],
    }));
  }

  async createFarm(farmerId: string, input: CreateFarmInput) {
    const fallbackArea = input.areaAcresFallback ?? 1.0;
    const coords = input.polygonCoords ?? [];

    const farm = await this.prisma.farm.create({
      data: {
        farmerId,
        name: input.name,
        village: input.village,
        district: input.district,
        soilType: input.soilType,
        irrigationSources: input.irrigationSources,
        polygonCoords: coords,
        calculatedAreaAcres: fallbackArea,
      },
    });

    if (coords.length >= 3) {
      // Ensure closed GeoJSON ring
      const closedRing =
        coords[0][0] === coords[coords.length - 1][0] &&
        coords[0][1] === coords[coords.length - 1][1]
          ? coords
          : [...coords, coords[0]];

      const geoJson = JSON.stringify({
        type: 'Polygon',
        coordinates: [closedRing],
      });

      const computed = await this.prisma.$queryRaw<
        Array<{ acres: number; lat: number; lng: number }>
      >`
        UPDATE farms
        SET
          boundary = ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}), 4326)::geography,
          centroid = ST_Centroid(ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}), 4326))::geography,
          centroid_lat = ST_Y(ST_Centroid(ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}), 4326))),
          centroid_lng = ST_X(ST_Centroid(ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}), 4326))),
          calculated_area_acres = GREATEST(
            0.01,
            ROUND((ST_Area(ST_SetSRID(ST_GeomFromGeoJSON(${geoJson}), 4326)::geography) / 4046.8564)::numeric, 2)
          )
        WHERE id = ${farm.id}::uuid
        RETURNING calculated_area_acres::float AS acres, centroid_lat AS lat, centroid_lng AS lng
      `;

      if (computed[0]) {
        farm.calculatedAreaAcres = computed[0].acres as never;
        farm.centroidLat = computed[0].lat;
        farm.centroidLng = computed[0].lng;
      }
    }

    await this.auditService.log({
      actorId: farmerId,
      actorRole: 'FARMER',
      action: 'FARM_MAPPED',
      entityType: 'FARM',
      entityId: farm.id,
      afterState: {
        name: farm.name,
        district: farm.district,
        areaAcres: farm.calculatedAreaAcres.toString(),
      },
    });

    return {
      ...farm,
      calculatedAreaAcres: farm.calculatedAreaAcres.toString(),
      polygonCoords: coords,
    };
  }

  async listSeasons(farmerId: string) {
    const seasons = await this.prisma.cropSeason.findMany({
      where: { farm: { farmerId } },
      include: {
        farm: { select: { name: true } },
        activities: { orderBy: { scheduledDate: 'asc' } },
      },
      orderBy: { sowingDate: 'desc' },
    });

    return seasons.map((s) => ({
      ...s,
      farmName: s.farm.name,
      actualYieldKg: s.actualYieldKg ? s.actualYieldKg.toString() : null,
    }));
  }

  async createSeason(farmerId: string, input: CreateCropSeasonInput) {
    const farm = await this.prisma.farm.findUnique({ where: { id: input.farmId } });
    if (!farm || farm.farmerId !== farmerId) {
      throw new ForbiddenException('Farm not found or access denied');
    }

    const sowing = new Date(input.sowingDate);
    const harvest = new Date(input.expectedHarvestDate);
    if (Number.isNaN(sowing.getTime()) || Number.isNaN(harvest.getTime()) || harvest <= sowing) {
      throw new BadRequestException('Expected harvest date must be after sowing date');
    }

    const totalDays = Math.max(30, Math.round((harvest.getTime() - sowing.getTime()) / 86400000));
    const offsetDate = (days: number) => new Date(sowing.getTime() + days * 86400000);

    const created = await this.prisma.cropSeason.create({
      data: {
        farmId: farm.id,
        cropName: input.cropName,
        variety: input.variety,
        season: input.season as CropSeasonType,
        sowingDate: sowing,
        expectedHarvestDate: harvest,
        estimatedCostPaise: Math.round(input.estimatedCostInr * 100),
        activities: {
          create: [
            { activityType: 'LAND_PREP', title: 'Land Preparation & Basal Manure', scheduledDate: offsetDate(-3) },
            { activityType: 'SOWING', title: `${input.cropName} Sowing / Transplanting`, scheduledDate: sowing },
            { activityType: 'IRRIGATION', title: 'Early Vegetative Irrigation Check', scheduledDate: offsetDate(Math.round(totalDays * 0.2)) },
            { activityType: 'FERTILIZER', title: 'Top Dressing Nutrient Application', scheduledDate: offsetDate(Math.round(totalDays * 0.35)) },
            { activityType: 'PEST_SCOUTING', title: 'Integrated Pest & Disease Scouting', scheduledDate: offsetDate(Math.round(totalDays * 0.55)) },
            { activityType: 'HARVEST', title: 'Harvest Readiness & Grading', scheduledDate: harvest },
          ],
        },
      },
      include: { farm: { select: { name: true } }, activities: { orderBy: { scheduledDate: 'asc' } } },
    });

    return {
      ...created,
      farmName: created.farm.name,
      actualYieldKg: null,
    };
  }

  async toggleActivity(farmerId: string, activityId: string) {
    const act = await this.prisma.cultivationActivity.findUnique({
      where: { id: activityId },
      include: { cropSeason: { include: { farm: true } } },
    });
    if (!act || act.cropSeason.farm.farmerId !== farmerId) {
      throw new NotFoundException('Calendar activity not found');
    }
    return this.prisma.cultivationActivity.update({
      where: { id: activityId },
      data: { completedAt: act.completedAt ? null : new Date() },
    });
  }

  async addExpense(farmerId: string, input: CreateExpenseInput) {
    const season = await this.prisma.cropSeason.findUnique({
      where: { id: input.cropSeasonId },
      include: { farm: true },
    });
    if (!season || season.farm.farmerId !== farmerId) {
      throw new ForbiddenException('Crop season not found');
    }

    return this.prisma.farmExpense.create({
      data: {
        cropSeasonId: season.id,
        category: input.category as ExpenseCategory,
        amountPaise: Math.round(input.amountInr * 100),
        incurredOn: new Date(input.incurredOn),
        notes: input.notes ?? null,
      },
    });
  }

  async addHarvest(farmerId: string, input: CreateHarvestInput) {
    const season = await this.prisma.cropSeason.findUnique({
      where: { id: input.cropSeasonId },
      include: { farm: true },
    });
    if (!season || season.farm.farmerId !== farmerId) {
      throw new ForbiddenException('Crop season not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const harvest = await tx.harvestRecord.create({
        data: {
          cropSeasonId: season.id,
          yieldKg: input.yieldKg,
          saleRevenuePaise: Math.round(input.saleRevenueInr * 100),
          harvestedOn: new Date(input.harvestedOn),
        },
      });
      await tx.cropSeason.update({
        where: { id: season.id },
        data: { actualYieldKg: input.yieldKg, status: 'HARVESTED' },
      });
      return harvest;
    });
  }

  async getSeasonPnl(farmerId: string, cropSeasonId: string) {
    const season = await this.prisma.cropSeason.findUnique({
      where: { id: cropSeasonId },
      include: { farm: true, expenses: true, harvests: true },
    });
    if (!season || season.farm.farmerId !== farmerId) {
      throw new NotFoundException('Crop season not found');
    }

    const byCategory = new Map<string, number>();
    let totalExpensesPaise = 0;
    for (const exp of season.expenses) {
      totalExpensesPaise += exp.amountPaise;
      byCategory.set(exp.category, (byCategory.get(exp.category) ?? 0) + exp.amountPaise);
    }

    const totalRevenuePaise = season.harvests.reduce((sum, h) => sum + h.saleRevenuePaise, 0);

    return {
      cropSeasonId: season.id,
      cropName: `${season.cropName} (${season.variety})`,
      totalExpensesPaise,
      totalRevenuePaise,
      netProfitPaise: totalRevenuePaise - totalExpensesPaise,
      expensesByCategory: Array.from(byCategory.entries()).map(([category, amountPaise]) => ({
        category,
        amountPaise,
      })),
    };
  }
}

@ApiTags('Farms, Cultivation & P&L')
@ApiBearerAuth()
@Controller('farms')
export class CultivationController {
  constructor(private readonly cultivationService: CultivationService) {}

  @RequirePermissions('farms:read')
  @Get()
  listFarms(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.cultivationService.listFarms(user.userId);
  }

  @RequirePermissions('farms:manage')
  @Post()
  createFarm(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createFarmSchema)) body: CreateFarmInput,
  ) {
    return this.cultivationService.createFarm(user.userId, body);
  }

  @RequirePermissions('farms:read')
  @Get('seasons')
  listSeasons(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.cultivationService.listSeasons(user.userId);
  }

  @RequirePermissions('farms:manage')
  @Post('seasons')
  createSeason(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createCropSeasonSchema)) body: CreateCropSeasonInput,
  ) {
    return this.cultivationService.createSeason(user.userId, body);
  }

  @RequirePermissions('farms:manage')
  @Patch('activities/:id/toggle')
  toggleActivity(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.cultivationService.toggleActivity(user.userId, id);
  }

  @RequirePermissions('farms:manage')
  @Post('expenses')
  addExpense(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createExpenseSchema)) body: CreateExpenseInput,
  ) {
    return this.cultivationService.addExpense(user.userId, body);
  }

  @RequirePermissions('farms:manage')
  @Post('harvests')
  addHarvest(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createHarvestSchema)) body: CreateHarvestInput,
  ) {
    return this.cultivationService.addHarvest(user.userId, body);
  }

  @RequirePermissions('farms:read')
  @Get('seasons/:id/pnl')
  getPnl(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.cultivationService.getSeasonPnl(user.userId, id);
  }
}

@Module({
  controllers: [CultivationController],
  providers: [CultivationService],
})
export class CultivationModule {}
