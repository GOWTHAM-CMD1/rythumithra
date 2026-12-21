import {
  BadRequestException,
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
import {
  BookingStatus,
  KycStatus,
  MachineryCategory,
  RentalDurationUnit,
} from '@prisma/client';
import {
  createMachineryBookingSchema,
  createMachinerySchema,
  createMaintenanceLogSchema,
  type CreateMachineryBookingInput,
  type CreateMachineryInput,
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
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';

const updateBookingStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
});

@Injectable()
export class MachineryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listListings(filters: { category?: string; district?: string; search?: string }) {
    const items = await this.prisma.machineryListing.findMany({
      where: {
        isActive: true,
        ...(filters.category ? { category: filters.category as MachineryCategory } : {}),
        ...(filters.district
          ? { district: { contains: filters.district, mode: 'insensitive' } }
          : {}),
        ...(filters.search
          ? {
              OR: [
                { title: { contains: filters.search, mode: 'insensitive' } },
                { brandModel: { contains: filters.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        provider: { select: { id: true, businessName: true, kycStatus: true } },
      },
      orderBy: [{ ratingAvg: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });

    return items.map((m) => ({
      ...m,
      providerName: m.provider.businessName,
      providerKycStatus: m.provider.kycStatus,
      ratingAvg: m.ratingAvg.toString(),
    }));
  }

  async createListing(userId: string, input: CreateMachineryInput) {
    const provider = await this.prisma.serviceProviderProfile.findUnique({
      where: { userId },
    });
    if (!provider) {
      throw new BadRequestException('Complete your Service Provider profile first');
    }
    if (provider.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException(
        'Your provider KYC must be VERIFIED before publishing machinery listings',
      );
    }

    const created = await this.prisma.machineryListing.create({
      data: {
        providerId: provider.id,
        category: input.category as MachineryCategory,
        title: input.title,
        brandModel: input.brandModel,
        horsepower: input.horsepower ?? null,
        hourlyRatePaise: Math.round(input.hourlyRateInr * 100),
        dailyRatePaise: Math.round(input.dailyRateInr * 100),
        weeklyRatePaise: input.weeklyRateInr ? Math.round(input.weeklyRateInr * 100) : null,
        seasonalRatePaise: input.seasonalRateInr ? Math.round(input.seasonalRateInr * 100) : null,
        operatorIncluded: input.operatorIncluded,
        deliveryFeePaise: Math.round(input.deliveryFeeInr * 100),
        district: input.district,
        state: input.state,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
      },
    });

    await this.auditService.log({
      actorId: userId,
      actorRole: 'PROVIDER',
      action: 'MACHINERY_LISTING_CREATED',
      entityType: 'MACHINERY_LISTING',
      entityId: created.id,
      afterState: { title: created.title, category: created.category },
    });

    return {
      ...created,
      providerName: provider.businessName,
      providerKycStatus: provider.kycStatus,
      ratingAvg: created.ratingAvg.toString(),
    };
  }

  async listMaintenanceLogs(machineryId: string) {
    return this.prisma.machineryMaintenanceLog.findMany({
      where: { machineryId },
      orderBy: { serviceDate: 'desc' },
    });
  }

  async addMaintenanceLog(
    userId: string,
    machineryId: string,
    input: z.infer<typeof createMaintenanceLogSchema>,
  ) {
    const machine = await this.prisma.machineryListing.findUnique({
      where: { id: machineryId },
      include: { provider: true },
    });
    if (!machine) throw new NotFoundException('Machinery listing not found');
    if (machine.provider.userId !== userId) {
      throw new ForbiddenException('Only the equipment owner can log maintenance');
    }

    const log = await this.prisma.machineryMaintenanceLog.create({
      data: {
        machineryId,
        serviceDate: new Date(input.serviceDate),
        maintenanceType: input.maintenanceType,
        description: input.description,
        costPaise: Math.round(input.costInr * 100),
        technicianName: input.technicianName,
        nextDueDate: input.nextDueDate ? new Date(input.nextDueDate) : null,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'MACHINERY_MAINTENANCE_LOGGED',
      entityType: 'MACHINERY_LISTING',
      entityId: machineryId,
      afterState: { maintenanceType: log.maintenanceType, costPaise: log.costPaise },
    });

    return log;
  }

  async listOpenGroupClusters(district?: string) {
    return this.prisma.groupBookingCluster.findMany({
      where: {
        status: 'OPEN',
        ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
      },
      include: {
        machinery: { select: { id: true, title: true, district: true, deliveryFeePaise: true } },
        leadFarmer: { select: { id: true, fullName: true } },
        _count: { select: { bookings: true } },
      },
      orderBy: { targetDate: 'asc' },
      take: 25,
    });
  }

  async createBooking(userId: string, input: CreateMachineryBookingInput) {
    const machine = await this.prisma.machineryListing.findUnique({
      where: { id: input.machineryId },
      include: { provider: true },
    });
    if (!machine || !machine.isActive) {
      throw new NotFoundException('Machinery listing not available');
    }

    const start = new Date(input.startDate);
    const end = new Date(input.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      throw new BadRequestException('Invalid booking date range');
    }

    // Prevent double-booking when not joining an existing cluster on the same day
    if (!input.joinGroupClusterId) {
      const overlapping = await this.prisma.machineryBooking.findFirst({
        where: {
          machineryId: machine.id,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS] },
          AND: [{ startDate: { lte: end } }, { endDate: { gte: start } }],
        },
      });
      if (overlapping) {
        throw new ConflictException('Machinery is already booked for the selected dates');
      }
    }

    const unitRate = this.resolveUnitRatePaise(machine, input.durationUnit as RentalDurationUnit);
    const baseAmountPaise = unitRate * input.quantityUnits;

    // Active membership discount
    const activeSub = await this.prisma.userSubscription.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: new Date() } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    const discountPct = activeSub?.plan.machineryDiscountPct ?? 0;
    const discountPaise = Math.round((baseAmountPaise * discountPct) / 100);

    const booking = await this.prisma.$transaction(async (tx) => {
      let groupClusterId: string | null = null;
      let deliverySharePaise = machine.deliveryFeePaise;

      if (input.joinGroupClusterId) {
        const cluster = await tx.groupBookingCluster.findUnique({
          where: { id: input.joinGroupClusterId },
          include: { bookings: true },
        });
        if (!cluster || cluster.status !== 'OPEN' || cluster.machineryId !== machine.id) {
          throw new BadRequestException('Selected group booking cluster is unavailable');
        }
        groupClusterId = cluster.id;
        const newCount = cluster.bookings.length + 1;
        deliverySharePaise = Math.round(cluster.totalDeliveryPaise / newCount);
        // Re-balance delivery share on existing bookings in cluster
        for (const existingBooking of cluster.bookings) {
          const updatedTotal =
            existingBooking.baseAmountPaise -
            existingBooking.discountPaise +
            deliverySharePaise;
          await tx.machineryBooking.update({
            where: { id: existingBooking.id },
            data: { deliverySharePaise, totalAmountPaise: updatedTotal },
          });
        }
      } else if (input.openForGroupShare) {
        const cluster = await tx.groupBookingCluster.create({
          data: {
            machineryId: machine.id,
            leadFarmerId: userId,
            district: machine.district,
            targetDate: start,
            totalDeliveryPaise: machine.deliveryFeePaise,
          },
        });
        groupClusterId = cluster.id;
      }

      const totalAmountPaise = Math.max(0, baseAmountPaise - discountPaise + deliverySharePaise);
      const bookingCode = `RM-BK-${randomInt(100000, 999999)}`;

      const created = await tx.machineryBooking.create({
        data: {
          bookingCode,
          machineryId: machine.id,
          farmerId: userId,
          groupClusterId,
          durationUnit: input.durationUnit as RentalDurationUnit,
          quantityUnits: input.quantityUnits,
          startDate: start,
          endDate: end,
          baseAmountPaise,
          deliverySharePaise,
          discountPaise,
          totalAmountPaise,
          notes: input.notes ?? null,
        },
      });

      await this.auditService.log(
        {
          actorId: userId,
          actorRole: 'FARMER',
          action: 'MACHINERY_BOOKING_CREATED',
          entityType: 'MACHINERY_BOOKING',
          entityId: created.id,
          afterState: { bookingCode, totalAmountPaise, groupClusterId },
        },
        tx,
      );

      return created;
    });

    await this.notificationsService.sendInApp({
      userId: machine.provider.userId,
      category: 'BOOKING',
      title: `New Booking Request ${booking.bookingCode}`,
      body: `A farmer requested ${machine.title}. Confirm or review in Partner Hub.`,
      actionUrl: '/provider',
    });

    return {
      ...booking,
      machineryTitle: machine.title,
    };
  }

  async listBookings(principal: AuthenticatedPrincipal) {
    const isAdmin = principal.roles.some((r) => r.startsWith('ADMIN_'));
    const isProvider = principal.roles.includes('PROVIDER');

    const whereClause = isAdmin
      ? {}
      : isProvider
        ? {
            OR: [
              { farmerId: principal.userId },
              { machinery: { provider: { userId: principal.userId } } },
            ],
          }
        : { farmerId: principal.userId };

    const rows = await this.prisma.machineryBooking.findMany({
      where: whereClause,
      include: {
        machinery: { select: { title: true, provider: { select: { userId: true } } } },
        farmer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return rows.map((b) => ({
      ...b,
      machineryTitle: b.machinery.title,
      farmerName: b.farmer.fullName,
    }));
  }

  async updateBookingStatus(
    principal: AuthenticatedPrincipal,
    bookingId: string,
    nextStatus: BookingStatus,
  ) {
    const booking = await this.prisma.machineryBooking.findUnique({
      where: { id: bookingId },
      include: { machinery: { include: { provider: true } } },
    });
    if (!booking) throw new NotFoundException('Booking not found');

    const isOwner = booking.machinery.provider.userId === principal.userId;
    const isFarmer = booking.farmerId === principal.userId;
    const isAdmin = principal.roles.some((r) => r.startsWith('ADMIN_'));

    if (!isOwner && !isAdmin && !(isFarmer && nextStatus === BookingStatus.CANCELLED)) {
      throw new ForbiddenException('You do not have permission to update this booking');
    }

    const updated = await this.prisma.machineryBooking.update({
      where: { id: bookingId },
      data: { status: nextStatus },
    });

    await this.auditService.log({
      actorId: principal.userId,
      action: 'MACHINERY_BOOKING_STATUS_UPDATED',
      entityType: 'MACHINERY_BOOKING',
      entityId: bookingId,
      beforeState: { status: booking.status },
      afterState: { status: nextStatus },
    });

    await this.notificationsService.sendInApp({
      userId: booking.farmerId,
      category: 'BOOKING',
      title: `Booking ${booking.bookingCode} ${nextStatus}`,
      body: `${booking.machinery.title} booking is now ${nextStatus}.`,
      actionUrl: '/farmer',
    });

    return updated;
  }

  private resolveUnitRatePaise(
    machine: {
      hourlyRatePaise: number;
      dailyRatePaise: number;
      weeklyRatePaise: number | null;
      monthlyRatePaise: number | null;
      seasonalRatePaise: number | null;
    },
    unit: RentalDurationUnit,
  ): number {
    switch (unit) {
      case RentalDurationUnit.HOURLY:
        return machine.hourlyRatePaise;
      case RentalDurationUnit.DAILY:
        return machine.dailyRatePaise;
      case RentalDurationUnit.WEEKLY:
        return machine.weeklyRatePaise ?? machine.dailyRatePaise * 6;
      case RentalDurationUnit.MONTHLY:
        return machine.monthlyRatePaise ?? machine.dailyRatePaise * 24;
      case RentalDurationUnit.SEASONAL:
        return machine.seasonalRatePaise ?? machine.dailyRatePaise * 60;
    }
  }
}

@ApiTags('Machinery')
@ApiBearerAuth()
@Controller('machinery')
export class MachineryController {
  constructor(private readonly machineryService: MachineryService) {}

  @RequirePermissions('machinery:read')
  @Get()
  list(
    @Query('category') category?: string,
    @Query('district') district?: string,
    @Query('search') search?: string,
  ) {
    return this.machineryService.listListings({ category, district, search });
  }

  @RequirePermissions('machinery:manage')
  @Post()
  create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createMachinerySchema)) body: CreateMachineryInput,
  ) {
    return this.machineryService.createListing(user.userId, body);
  }

  @RequirePermissions('machinery:read')
  @Get('group-clusters')
  groupClusters(@Query('district') district?: string) {
    return this.machineryService.listOpenGroupClusters(district);
  }

  @RequirePermissions('machinery:read')
  @Get('bookings')
  listBookings(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.machineryService.listBookings(user);
  }

  @RequirePermissions('bookings:create')
  @Post('bookings')
  createBooking(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createMachineryBookingSchema)) body: CreateMachineryBookingInput,
  ) {
    return this.machineryService.createBooking(user.userId, body);
  }

  @RequirePermissions('bookings:manage')
  @Patch('bookings/:id/status')
  updateBookingStatus(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBookingStatusSchema)) body: { status: BookingStatus },
  ) {
    return this.machineryService.updateBookingStatus(user, id, body.status);
  }

  @RequirePermissions('machinery:read')
  @Get(':id/maintenance')
  listMaintenance(@Param('id') id: string) {
    return this.machineryService.listMaintenanceLogs(id);
  }

  @RequirePermissions('machinery:manage')
  @Post(':id/maintenance')
  addMaintenance(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createMaintenanceLogSchema))
    body: z.infer<typeof createMaintenanceLogSchema>,
  ) {
    return this.machineryService.addMaintenanceLog(user.userId, id, body);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [MachineryController],
  providers: [MachineryService],
  exports: [MachineryService],
})
export class MachineryModule {}
