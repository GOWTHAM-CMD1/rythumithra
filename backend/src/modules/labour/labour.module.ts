import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LabourTaskType, RentalDurationUnit } from '@prisma/client';
import { createLabourJobSchema, type CreateLabourJobInput } from '@rythumithra/validators';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

const applyJobSchema = z.object({
  note: z.string().trim().max(300).optional(),
});

const updateAppStatusSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED', 'COMPLETED']),
});

@Injectable()
export class LabourService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listJobs(district?: string, taskType?: string) {
    const jobs = await this.prisma.labourJob.findMany({
      where: {
        status: 'OPEN',
        ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
        ...(taskType ? { taskType: taskType as LabourTaskType } : {}),
      },
      include: {
        farmer: { select: { fullName: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return jobs.map((j) => ({
      ...j,
      farmerName: j.farmer.fullName,
      applicationsCount: j._count.applications,
    }));
  }

  async createJob(userId: string, input: CreateLabourJobInput) {
    const job = await this.prisma.labourJob.create({
      data: {
        farmerId: userId,
        title: input.title,
        taskType: input.taskType as LabourTaskType,
        durationUnit: input.durationUnit as RentalDurationUnit,
        wagePaise: Math.round(input.wageInr * 100),
        workersNeeded: input.workersNeeded,
        district: input.district,
        startDate: new Date(input.startDate),
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'LABOUR_JOB_POSTED',
      entityType: 'LABOUR_JOB',
      entityId: job.id,
      afterState: { title: job.title, taskType: job.taskType },
    });

    return job;
  }

  async applyToJob(userId: string, jobId: string, note?: string) {
    const job = await this.prisma.labourJob.findUnique({ where: { id: jobId } });
    if (!job || job.status !== 'OPEN') {
      throw new NotFoundException('Labour job is not open');
    }

    const existing = await this.prisma.labourApplication.findUnique({
      where: { jobId_workerId: { jobId, workerId: userId } },
    });
    if (existing) {
      throw new ConflictException('You have already applied to this job');
    }

    return this.prisma.labourApplication.create({
      data: {
        jobId,
        workerId: userId,
        note: note ?? null,
      },
    });
  }

  async listApplications(userId: string) {
    return this.prisma.labourApplication.findMany({
      where: { OR: [{ workerId: userId }, { job: { farmerId: userId } }] },
      include: {
        job: { select: { title: true, taskType: true, district: true, wagePaise: true, startDate: true } },
        worker: { select: { fullName: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateApplicationStatus(
    userId: string,
    appId: string,
    status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED',
  ) {
    const app = await this.prisma.labourApplication.findUnique({
      where: { id: appId },
      include: { job: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (app.job.farmerId !== userId) {
      throw new ForbiddenException('Only the job poster can update applicant status');
    }
    return this.prisma.labourApplication.update({
      where: { id: appId },
      data: { status },
    });
  }
}

@ApiTags('Labour Marketplace')
@ApiBearerAuth()
@Controller('labour')
export class LabourController {
  constructor(private readonly labourService: LabourService) {}

  @RequirePermissions('labour:read')
  @Get('jobs')
  listJobs(@Query('district') district?: string, @Query('taskType') taskType?: string) {
    return this.labourService.listJobs(district, taskType);
  }

  @RequirePermissions('labour:manage')
  @Post('jobs')
  createJob(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createLabourJobSchema)) body: CreateLabourJobInput,
  ) {
    return this.labourService.createJob(user.userId, body);
  }

  @RequirePermissions('labour:manage')
  @Post('jobs/:id/apply')
  apply(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(applyJobSchema)) body: { note?: string },
  ) {
    return this.labourService.applyToJob(user.userId, id, body.note);
  }

  @RequirePermissions('labour:read')
  @Get('applications')
  listApplications(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.labourService.listApplications(user.userId);
  }

  @RequirePermissions('labour:manage')
  @Patch('applications/:id/status')
  updateAppStatus(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateAppStatusSchema))
    body: { status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED' },
  ) {
    return this.labourService.updateApplicationStatus(user.userId, id, body.status);
  }
}

@Module({
  controllers: [LabourController],
  providers: [LabourService],
})
export class LabourModule {}
