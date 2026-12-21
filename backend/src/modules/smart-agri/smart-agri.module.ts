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
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IotSensorType, KycStatus } from '@prisma/client';
import {
  bookDroneSchema,
  createDroneServiceSchema,
  createIotSensorSchema,
  ingestTelemetrySchema,
  type BookDroneInput,
  type CreateDroneServiceInput,
  type CreateIotSensorInput,
} from '@rythumithra/validators';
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

const SENSOR_UNITS: Record<IotSensorType, string> = {
  SOIL_MOISTURE: '%',
  TEMPERATURE: '°C',
  HUMIDITY: '%',
  WATER_LEVEL: '%',
};

@Injectable()
export class SmartAgriService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listDrones() {
    const drones = await this.prisma.droneService.findMany({
      where: { isVerified: true },
      include: { provider: { select: { businessName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return drones.map((d) => ({
      ...d,
      providerName: d.provider.businessName,
    }));
  }

  async createDroneService(userId: string, input: CreateDroneServiceInput) {
    const provider = await this.prisma.serviceProviderProfile.findUnique({ where: { userId } });
    if (!provider || provider.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException('Verified provider KYC is required for DGCA drone services');
    }

    return this.prisma.droneService.create({
      data: {
        providerId: provider.id,
        title: input.title,
        dgcaLicenseNo: input.dgcaLicenseNo,
        serviceTypes: input.serviceTypes,
        ratePerAcrePaise: Math.round(input.ratePerAcreInr * 100),
        district: input.district,
        isVerified: true,
      },
    });
  }

  async bookDrone(farmerId: string, input: BookDroneInput) {
    const drone = await this.prisma.droneService.findUnique({
      where: { id: input.droneServiceId },
      include: { provider: true },
    });
    if (!drone || !drone.isVerified) {
      throw new NotFoundException('Verified drone service not found');
    }
    const farm = await this.prisma.farm.findUnique({ where: { id: input.farmId } });
    if (!farm || farm.farmerId !== farmerId) {
      throw new ForbiddenException('Farm not found');
    }

    const totalPaise = Math.round(drone.ratePerAcrePaise * input.acres);
    const bookingCode = `RM-DRN-${randomInt(100000, 999999)}`;

    const booking = await this.prisma.droneBooking.create({
      data: {
        bookingCode,
        droneServiceId: drone.id,
        farmerId,
        farmId: farm.id,
        serviceType: input.serviceType,
        acres: input.acres,
        totalPaise,
        scheduledDate: new Date(input.scheduledDate),
      },
    });

    await this.auditService.log({
      actorId: farmerId,
      action: 'DRONE_SERVICE_BOOKED',
      entityType: 'DRONE_BOOKING',
      entityId: booking.id,
      afterState: { bookingCode, serviceType: input.serviceType, dgcaLicenseNo: drone.dgcaLicenseNo },
    });

    await this.notificationsService.sendInApp({
      userId: drone.provider.userId,
      category: 'DRONE',
      title: `Drone Request ${bookingCode}`,
      body: `${input.serviceType} booked for ${input.acres} acres (${farm.name}).`,
      actionUrl: '/provider',
    });

    return booking;
  }

  async listDroneBookings(farmerId: string) {
    return this.prisma.droneBooking.findMany({
      where: { farmerId },
      include: {
        droneService: { select: { title: true, dgcaLicenseNo: true } },
        farm: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listSensors(farmerId: string) {
    const devices = await this.prisma.iotSensorDevice.findMany({
      where: { farm: { farmerId } },
      include: {
        farm: { select: { name: true } },
        telemetry: { orderBy: { recordedAt: 'desc' }, take: 12 },
      },
      orderBy: { createdAt: 'asc' },
    });

    return devices.map((d) => {
      const latest = d.telemetry[0]?.value ?? null;
      const isAlertActive =
        latest !== null &&
        d.alertThreshold !== null &&
        ((d.sensorType === IotSensorType.SOIL_MOISTURE || d.sensorType === IotSensorType.WATER_LEVEL)
          ? latest < d.alertThreshold
          : latest > d.alertThreshold);

      return {
        id: d.id,
        deviceCode: d.deviceCode,
        farmId: d.farmId,
        farmName: d.farm.name,
        sensorType: d.sensorType,
        label: d.label,
        latestValue: latest,
        unit: d.unit,
        alertThreshold: d.alertThreshold,
        isAlertActive,
        telemetry: [...d.telemetry]
          .reverse()
          .map((t) => ({ id: t.id, value: t.value, unit: d.unit, recordedAt: t.recordedAt })),
      };
    });
  }

  async registerSensor(farmerId: string, input: CreateIotSensorInput) {
    const farm = await this.prisma.farm.findUnique({ where: { id: input.farmId } });
    if (!farm || farm.farmerId !== farmerId) {
      throw new ForbiddenException('Farm not found');
    }
    const existing = await this.prisma.iotSensorDevice.findUnique({
      where: { deviceCode: input.deviceCode },
    });
    if (existing) throw new BadRequestException('Device code already registered');

    const sensorType = input.sensorType as IotSensorType;
    return this.prisma.iotSensorDevice.create({
      data: {
        farmId: farm.id,
        deviceCode: input.deviceCode,
        sensorType,
        label: input.label,
        unit: SENSOR_UNITS[sensorType],
        alertThreshold: input.alertThreshold ?? null,
      },
    });
  }

  async ingestTelemetry(farmerId: string, deviceId: string, value: number) {
    const device = await this.prisma.iotSensorDevice.findUnique({
      where: { id: deviceId },
      include: { farm: true },
    });
    if (!device || device.farm.farmerId !== farmerId) {
      throw new NotFoundException('Sensor device not found');
    }

    const point = await this.prisma.iotTelemetry.create({
      data: { deviceId: device.id, value },
    });

    const breached =
      device.alertThreshold !== null &&
      ((device.sensorType === IotSensorType.SOIL_MOISTURE ||
        device.sensorType === IotSensorType.WATER_LEVEL)
        ? value < device.alertThreshold
        : value > device.alertThreshold);

    if (breached) {
      await this.notificationsService.sendInApp({
        userId: farmerId,
        category: 'IOT_ALERT',
        title: `Sensor Alert: ${device.label}`,
        body: `Reading ${value}${device.unit} crossed threshold (${device.alertThreshold}${device.unit}). Check irrigation/field status.`,
        actionUrl: '/ai-assistant?tab=iot',
      });
    }

    return { point, alertTriggered: breached };
  }
}

@ApiTags('Drones & Smart IoT Sensors')
@ApiBearerAuth()
@Controller('smart-agri')
export class SmartAgriController {
  constructor(private readonly smartAgriService: SmartAgriService) {}

  @RequirePermissions('drones:read')
  @Get('drones')
  listDrones() {
    return this.smartAgriService.listDrones();
  }

  @RequirePermissions('drones:manage')
  @Post('drones')
  createDrone(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createDroneServiceSchema)) body: CreateDroneServiceInput,
  ) {
    return this.smartAgriService.createDroneService(user.userId, body);
  }

  @RequirePermissions('drones:book')
  @Post('drones/book')
  bookDrone(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(bookDroneSchema)) body: BookDroneInput,
  ) {
    return this.smartAgriService.bookDrone(user.userId, body);
  }

  @RequirePermissions('drones:read')
  @Get('drones/bookings')
  listBookings(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.smartAgriService.listDroneBookings(user.userId);
  }

  @RequirePermissions('iot:read')
  @Get('sensors')
  listSensors(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.smartAgriService.listSensors(user.userId);
  }

  @RequirePermissions('iot:manage')
  @Post('sensors')
  registerSensor(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createIotSensorSchema)) body: CreateIotSensorInput,
  ) {
    return this.smartAgriService.registerSensor(user.userId, body);
  }

  @RequirePermissions('iot:manage')
  @Post('sensors/:id/telemetry')
  ingest(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(ingestTelemetrySchema)) body: { value: number },
  ) {
    return this.smartAgriService.ingestTelemetry(user.userId, id, body.value);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [SmartAgriController],
  providers: [SmartAgriService],
})
export class SmartAgriModule {}
