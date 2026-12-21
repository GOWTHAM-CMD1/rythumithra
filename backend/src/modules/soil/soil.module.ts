import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createSoilRequestSchema, submitSoilReportSchema } from '@rythumithra/validators';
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

function generateSoilRecommendations(input: z.infer<typeof submitSoilReportSchema>): string[] {
  const recs: string[] = [];
  if (input.ph < 6.0) {
    recs.push('Soil is acidic (pH < 6.0) — consider agricultural lime amendment after lab verification.');
  } else if (input.ph > 8.2) {
    recs.push('Soil is alkaline (pH > 8.2) — consider gypsum + organic matter incorporation.');
  } else {
    recs.push(`Soil pH (${input.ph}) is in an optimal range for most regional crops.`);
  }
  if (input.nitrogenKgHa < 280) {
    recs.push('Nitrogen is low — apply split nitrogen doses aligned with crop vegetative stages.');
  }
  if (input.phosphorusKgHa < 15) {
    recs.push('Phosphorus is low — apply basal DAP / single super phosphate at sowing.');
  }
  if (input.potassiumKgHa < 140) {
    recs.push('Potassium is low — supplement with MOP for grain/fruit quality.');
  }
  if (input.organicCarbonPct < 0.5) {
    recs.push('Organic carbon is below 0.5% — add FYM, compost, or green manuring.');
  }
  return recs;
}

@Injectable()
export class SoilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listLabs() {
    return this.prisma.soilLab.findMany({ orderBy: { name: 'asc' } });
  }

  async listRequests(farmerId: string) {
    const reqs = await this.prisma.soilTestRequest.findMany({
      where: { farmerId },
      include: {
        farm: { select: { name: true } },
        lab: { select: { name: true } },
        report: true,
      },
      orderBy: { requestedAt: 'desc' },
    });

    return reqs.map((r) => ({
      id: r.id,
      sampleCode: r.sampleCode,
      farmName: r.farm.name,
      labName: r.lab.name,
      status: r.status,
      requestedAt: r.requestedAt,
      report: r.report
        ? {
            id: r.report.id,
            ph: r.report.ph.toString(),
            nitrogenKgHa: r.report.nitrogenKgHa.toString(),
            phosphorusKgHa: r.report.phosphorusKgHa.toString(),
            potassiumKgHa: r.report.potassiumKgHa.toString(),
            organicCarbonPct: r.report.organicCarbonPct.toString(),
            recommendations: r.report.recommendations,
            testedAt: r.report.testedAt,
          }
        : null,
    }));
  }

  async createRequest(farmerId: string, input: z.infer<typeof createSoilRequestSchema>) {
    const farm = await this.prisma.farm.findUnique({ where: { id: input.farmId } });
    if (!farm || farm.farmerId !== farmerId) {
      throw new ForbiddenException('Farm not found');
    }
    const lab = await this.prisma.soilLab.findUnique({ where: { id: input.labId } });
    if (!lab) throw new NotFoundException('Soil lab not found');

    const sampleCode = `RM-SOIL-${new Date().getFullYear()}-${randomInt(1000, 9999)}`;
    const req = await this.prisma.soilTestRequest.create({
      data: {
        sampleCode,
        farmerId,
        farmId: farm.id,
        labId: lab.id,
      },
    });

    await this.auditService.log({
      actorId: farmerId,
      action: 'SOIL_TEST_REQUESTED',
      entityType: 'SOIL_TEST_REQUEST',
      entityId: req.id,
      afterState: { sampleCode, labName: lab.name },
    });

    return req;
  }

  async submitReport(
    actorId: string,
    requestId: string,
    input: z.infer<typeof submitSoilReportSchema>,
  ) {
    const req = await this.prisma.soilTestRequest.findUnique({ where: { id: requestId } });
    if (!req) throw new NotFoundException('Soil test request not found');

    const recs = generateSoilRecommendations(input);
    return this.prisma.$transaction(async (tx) => {
      const report = await tx.soilReport.create({
        data: {
          requestId: req.id,
          ph: input.ph,
          nitrogenKgHa: input.nitrogenKgHa,
          phosphorusKgHa: input.phosphorusKgHa,
          potassiumKgHa: input.potassiumKgHa,
          organicCarbonPct: input.organicCarbonPct,
          recommendations: recs,
        },
      });
      await tx.soilTestRequest.update({
        where: { id: req.id },
        data: { status: 'COMPLETED' },
      });
      await this.auditService.log(
        {
          actorId,
          action: 'SOIL_REPORT_PUBLISHED',
          entityType: 'SOIL_REPORT',
          entityId: report.id,
        },
        tx,
      );
      return report;
    });
  }
}

@ApiTags('Soil Testing & Health')
@ApiBearerAuth()
@Controller('soil')
export class SoilController {
  constructor(private readonly soilService: SoilService) {}

  @RequirePermissions('soil:read')
  @Get('labs')
  labs() {
    return this.soilService.listLabs();
  }

  @RequirePermissions('soil:read')
  @Get('requests')
  requests(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.soilService.listRequests(user.userId);
  }

  @RequirePermissions('soil:manage')
  @Post('requests')
  createRequest(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createSoilRequestSchema))
    body: z.infer<typeof createSoilRequestSchema>,
  ) {
    return this.soilService.createRequest(user.userId, body);
  }

  @RequirePermissions('soil:manage')
  @Post('requests/:id/report')
  submitReport(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(submitSoilReportSchema))
    body: z.infer<typeof submitSoilReportSchema>,
  ) {
    return this.soilService.submitReport(user.userId, id, body);
  }
}

@Module({
  controllers: [SoilController],
  providers: [SoilService],
})
export class SoilModule {}
