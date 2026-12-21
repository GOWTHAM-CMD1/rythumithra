import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KycStatus, UserStatus } from '@prisma/client';
import { kycDecisionSchema, type KycDecisionInput } from '@rythumithra/validators';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';

const updateUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});

@Injectable()
export class AdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async getOverview() {
    const [totalUsers, totalFarmers, totalProviders, pendingKycDocs, openTickets] =
      await Promise.all([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.farmerProfile.count(),
        this.prisma.serviceProviderProfile.count(),
        this.prisma.kycDocument.count({ where: { status: KycStatus.PENDING } }),
        this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      ]);

    return {
      totalUsers,
      totalFarmers,
      totalProviders,
      pendingKycDocs,
      openTickets,
    };
  }

  async listUsers(limit = 50, search?: string) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        preferredLocale: true,
        status: true,
        createdAt: true,
        roles: { include: { role: { select: { code: true, name: true } } } },
        farmerProfile: { select: { district: true, state: true, kycStatus: true } },
        serviceProviderProfile: {
          select: { businessName: true, providerTypes: true, kycStatus: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
  }

  async updateUserStatus(adminId: string, targetUserId: string, status: 'ACTIVE' | 'SUSPENDED') {
    if (adminId === targetUserId) {
      throw new BadRequestException('Administrators cannot suspend their own account');
    }
    const existing = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: { status: status as UserStatus },
      select: { id: true, fullName: true, status: true },
    });

    await this.auditService.log({
      actorId: adminId,
      action: 'ADMIN_USER_STATUS_CHANGED',
      entityType: 'USER',
      entityId: targetUserId,
      beforeState: { status: existing.status },
      afterState: { status: updated.status },
    });

    return updated;
  }

  async listKycQueue(status: KycStatus = KycStatus.PENDING) {
    return this.prisma.kycDocument.findMany({
      where: { status },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            serviceProviderProfile: {
              select: { businessName: true, providerTypes: true, district: true, state: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
  }

  async decideKyc(adminId: string, docId: string, input: KycDecisionInput) {
    const doc = await this.prisma.kycDocument.findUnique({ where: { id: docId } });
    if (!doc) {
      throw new NotFoundException('KYC document not found');
    }
    if (doc.status !== KycStatus.PENDING) {
      throw new BadRequestException(`KYC document is already ${doc.status}`);
    }

    const nextStatus = input.decision as KycStatus;
    const updatedDoc = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.kycDocument.update({
        where: { id: docId },
        data: {
          status: nextStatus,
          rejectionReason: nextStatus === KycStatus.REJECTED ? input.rejectionReason ?? null : null,
          reviewedBy: adminId,
          reviewedAt: new Date(),
        },
      });

      await tx.serviceProviderProfile.updateMany({
        where: { userId: doc.userId },
        data: {
          kycStatus: nextStatus,
          ...(nextStatus === KycStatus.VERIFIED ? { verifiedBy: adminId, verifiedAt: new Date() } : {}),
        },
      });

      await tx.farmerProfile.updateMany({
        where: { userId: doc.userId },
        data: { kycStatus: nextStatus },
      });

      await this.auditService.log(
        {
          actorId: adminId,
          action: nextStatus === KycStatus.VERIFIED ? 'KYC_APPROVED' : 'KYC_REJECTED',
          entityType: 'KYC_DOCUMENT',
          entityId: docId,
          beforeState: { status: doc.status },
          afterState: { status: nextStatus, rejectionReason: saved.rejectionReason },
        },
        tx,
      );

      return saved;
    });

    await this.notificationsService.sendInApp({
      userId: doc.userId,
      category: 'KYC',
      title: nextStatus === KycStatus.VERIFIED ? 'KYC Verified' : 'KYC Action Required',
      body:
        nextStatus === KycStatus.VERIFIED
          ? `Your ${doc.docType} document has been verified.`
          : `Your ${doc.docType} document was rejected: ${input.rejectionReason}`,
      actionUrl: '/provider',
    });

    return updatedDoc;
  }

  async listRolesAndPermissions() {
    return this.prisma.role.findMany({
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
      orderBy: { code: 'asc' },
    });
  }

  async listAuditLogs(limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    return this.prisma.auditLog.findMany({
      include: {
        actor: { select: { id: true, fullName: true, email: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
  }
}

@ApiTags('Administration')
@ApiBearerAuth()
@Controller('admin')
export class AdministrationController {
  constructor(private readonly adminService: AdministrationService) {}

  @RequirePermissions('admin:dashboard:read')
  @Get('overview')
  overview() {
    return this.adminService.getOverview();
  }

  @RequirePermissions('admin:users:read')
  @Get('users')
  users(@Query('limit') limit?: string, @Query('search') search?: string) {
    return this.adminService.listUsers(limit ? Number(limit) : 50, search);
  }

  @RequirePermissions('admin:users:manage')
  @Patch('users/:id/status')
  updateUserStatus(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserStatusSchema)) body: { status: 'ACTIVE' | 'SUSPENDED' },
  ) {
    return this.adminService.updateUserStatus(user.userId, id, body.status);
  }

  @RequirePermissions('kyc:review')
  @Get('kyc-queue')
  kycQueue(@Query('status') status?: KycStatus) {
    return this.adminService.listKycQueue(status ?? KycStatus.PENDING);
  }

  @RequirePermissions('kyc:approve')
  @Patch('kyc/:docId/decision')
  decideKyc(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('docId') docId: string,
    @Body(new ZodValidationPipe(kycDecisionSchema)) body: KycDecisionInput,
  ) {
    return this.adminService.decideKyc(user.userId, docId, body);
  }

  @RequirePermissions('roles:read')
  @Get('roles')
  roles() {
    return this.adminService.listRolesAndPermissions();
  }

  @RequirePermissions('audit:read')
  @Get('audit-logs')
  auditLogs(@Query('limit') limit?: string) {
    return this.adminService.listAuditLogs(limit ? Number(limit) : 50);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [AdministrationController],
  providers: [AdministrationService],
})
export class AdministrationModule {}
