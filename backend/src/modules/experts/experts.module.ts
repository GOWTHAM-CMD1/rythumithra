import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConsultationMode, ServicePlanTier } from '@prisma/client';
import { createConsultationSchema, type CreateConsultationInput } from '@rythumithra/validators';
import { randomInt } from 'node:crypto';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';

@Injectable()
export class ExpertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listExperts() {
    const experts = await this.prisma.expertProfile.findMany({
      include: { user: { select: { fullName: true } } },
      orderBy: { ratingAvg: 'desc' },
    });
    return experts.map((e) => ({
      id: e.id,
      fullName: e.user.fullName,
      specialization: e.specialization,
      experienceYrs: e.experienceYrs,
      languages: e.languages,
      basicFeePaise: e.basicFeePaise,
      standardFeePaise: e.standardFeePaise,
      premiumFeePaise: e.premiumFeePaise,
      ratingAvg: e.ratingAvg.toString(),
    }));
  }

  async listConsultations(userId: string) {
    const rows = await this.prisma.consultation.findMany({
      where: {
        OR: [{ farmerId: userId }, { expert: { userId } }],
      },
      include: {
        expert: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { scheduledAt: 'desc' },
    });

    return rows.map((c) => ({
      id: c.id,
      consultationCode: c.consultationCode,
      expertName: c.expert.user.fullName,
      specialization: c.expert.specialization,
      mode: c.mode,
      planTier: c.planTier,
      scheduledAt: c.scheduledAt,
      status: c.status,
      feePaise: c.feePaise,
      notes: c.notes,
    }));
  }

  async bookConsultation(farmerId: string, input: CreateConsultationInput) {
    const expert = await this.prisma.expertProfile.findUnique({
      where: { id: input.expertId },
      include: { user: { select: { fullName: true } } },
    });
    if (!expert) throw new NotFoundException('Agricultural expert not found');

    const feePaise =
      input.planTier === 'PREMIUM'
        ? expert.premiumFeePaise
        : input.planTier === 'STANDARD'
          ? expert.standardFeePaise
          : expert.basicFeePaise;

    const consultationCode = `RM-EXP-${randomInt(100000, 999999)}`;
    const created = await this.prisma.consultation.create({
      data: {
        consultationCode,
        farmerId,
        expertId: expert.id,
        mode: input.mode as ConsultationMode,
        planTier: input.planTier as ServicePlanTier,
        scheduledAt: new Date(input.scheduledAt),
        feePaise,
        notes: input.notes ?? null,
      },
    });

    await this.auditService.log({
      actorId: farmerId,
      action: 'EXPERT_CONSULTATION_BOOKED',
      entityType: 'CONSULTATION',
      entityId: created.id,
      afterState: { consultationCode, mode: created.mode, planTier: created.planTier },
    });

    await this.notificationsService.sendInApp({
      userId: expert.userId,
      category: 'CONSULTATION',
      title: `New Consultation ${consultationCode}`,
      body: `A farmer scheduled a ${created.mode} consultation (${created.planTier}).`,
      actionUrl: '/agronomy',
    });

    return {
      ...created,
      expertName: expert.user.fullName,
      specialization: expert.specialization,
    };
  }
}

@ApiTags('Agricultural Experts')
@ApiBearerAuth()
@Controller('experts')
export class ExpertsController {
  constructor(private readonly expertsService: ExpertsService) {}

  @RequirePermissions('experts:read')
  @Get()
  listExperts() {
    return this.expertsService.listExperts();
  }

  @RequirePermissions('experts:read')
  @Get('consultations')
  listConsultations(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.expertsService.listConsultations(user.userId);
  }

  @RequirePermissions('consultations:create')
  @Post('consultations')
  book(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createConsultationSchema)) body: CreateConsultationInput,
  ) {
    return this.expertsService.bookConsultation(user.userId, body);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [ExpertsController],
  providers: [ExpertsService],
})
export class ExpertsModule {}
