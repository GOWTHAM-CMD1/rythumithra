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
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  advanceDeliveryStatusSchema,
  advanceExportStageSchema,
  advanceResearchStageSchema,
  createDeliveryOrderSchema,
  createExportShipmentSchema,
  createFarmToHomeBoxSchema,
  createManufacturingLineSchema,
  createResearchTrialSchema,
  type CreateDeliveryOrderInput,
  type CreateExportShipmentInput,
  type CreateFarmToHomeBoxInput,
  type CreateManufacturingLineInput,
  type CreateResearchTrialInput,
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

@Injectable()
export class FutureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listResearchTrials() {
    const trials = await this.prisma.researchTrial.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return trials.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
    }));
  }

  async createResearchTrial(input: CreateResearchTrialInput, actorId: string) {
    const trialCode = `RND-2026-${randomInt(200, 999)}`;
    const trial = await this.prisma.researchTrial.create({
      data: {
        trialCode,
        labName: input.labName,
        isCompanyOwned: input.isCompanyOwned,
        trialCategory: input.trialCategory,
        title: input.title,
        targetCrop: input.targetCrop,
        regulatoryStage: 'PROPOSED',
        complianceNotes: input.complianceNotes,
        leadScientist: input.leadScientist,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'RESEARCH_TRIAL_CREATED',
      entityType: 'research_trials',
      entityId: trial.id,
      afterState: { trialCode, trialCategory: input.trialCategory },
    });
    return { ...trial, createdAt: trial.createdAt.toISOString() };
  }

  async advanceResearchStage(id: string, regulatoryStage: string, actorId: string) {
    const existing = await this.prisma.researchTrial.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Research trial not found');
    const updated = await this.prisma.researchTrial.update({
      where: { id },
      data: { regulatoryStage },
    });
    await this.auditService.log({
      actorId,
      action: 'RESEARCH_STAGE_UPDATED',
      entityType: 'research_trials',
      entityId: id,
      afterState: { regulatoryStage },
    });
    return { ...updated, createdAt: updated.createdAt.toISOString() };
  }

  async listManufacturingLines() {
    const lines = await this.prisma.manufacturingLine.findMany({
      orderBy: { createdAt: 'asc' },
    });
    return lines.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    }));
  }

  async createManufacturingLine(input: CreateManufacturingLineInput, actorId: string) {
    const lineCode = `MFG-${randomInt(100, 999)}`;
    const line = await this.prisma.manufacturingLine.create({
      data: {
        lineCode,
        facilityName: input.facilityName,
        sector: input.sector,
        currentCapacity: input.currentCapacity,
        plannedOutputUnit: input.plannedOutputUnit,
        readinessStage: input.readinessStage,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'MANUFACTURING_LINE_CREATED',
      entityType: 'manufacturing_lines',
      entityId: line.id,
      afterState: { lineCode, sector: input.sector },
    });
    return { ...line, createdAt: line.createdAt.toISOString() };
  }

  async logManufacturingBatch(id: string, actorId: string) {
    const existing = await this.prisma.manufacturingLine.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Manufacturing line not found');
    const updated = await this.prisma.manufacturingLine.update({
      where: { id },
      data: {
        batchCount: { increment: 1 },
        readinessStage: existing.readinessStage === 'BLUEPRINT' ? 'PILOT_TOOLING' : existing.readinessStage,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'MANUFACTURING_BATCH_LOGGED',
      entityType: 'manufacturing_lines',
      entityId: id,
      afterState: { batchCount: updated.batchCount },
    });
    return { ...updated, createdAt: updated.createdAt.toISOString() };
  }

  async listExportShipments() {
    const shipments = await this.prisma.exportShipment.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return shipments.map((s) => ({
      ...s,
      quantityTons: s.quantityTons.toString(),
      createdAt: s.createdAt.toISOString(),
    }));
  }

  async createExportShipment(input: CreateExportShipmentInput, actorId: string) {
    const exportCode = `EXP-2026-${randomInt(600, 999)}`;
    const shipment = await this.prisma.exportShipment.create({
      data: {
        exportCode,
        cropOrProduct: input.cropOrProduct,
        destinationCountry: input.destinationCountry,
        hsCode: input.hsCode,
        quantityTons: input.quantityTons,
        fobValueUsd: input.fobValueUsd,
        coldChainRequired: input.coldChainRequired,
        lotCode: input.lotCode,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'EXPORT_SHIPMENT_CREATED',
      entityType: 'export_shipments',
      entityId: shipment.id,
      afterState: { exportCode, destinationCountry: input.destinationCountry },
    });
    return {
      ...shipment,
      quantityTons: shipment.quantityTons.toString(),
      createdAt: shipment.createdAt.toISOString(),
    };
  }

  async advanceExportStage(id: string, phytosanitaryStatus: string, actorId: string) {
    const existing = await this.prisma.exportShipment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Export shipment not found');
    const updated = await this.prisma.exportShipment.update({
      where: { id },
      data: { phytosanitaryStatus },
    });
    await this.auditService.log({
      actorId,
      action: 'EXPORT_STAGE_UPDATED',
      entityType: 'export_shipments',
      entityId: id,
      afterState: { phytosanitaryStatus },
    });
    return {
      ...updated,
      quantityTons: updated.quantityTons.toString(),
      createdAt: updated.createdAt.toISOString(),
    };
  }

  async listFarmToHomeBoxes() {
    const boxes = await this.prisma.farmToHomeBox.findMany({
      orderBy: { productName: 'asc' },
    });
    return boxes.map((b) => ({
      ...b,
      weightKg: b.weightKg.toString(),
    }));
  }

  async createFarmToHomeBox(input: CreateFarmToHomeBoxInput, actorId: string) {
    const skuCode = `F2H-${randomInt(1000, 9999)}`;
    const box = await this.prisma.farmToHomeBox.create({
      data: {
        skuCode,
        productName: input.productName,
        farmerSource: input.farmerSource,
        villageOrigin: input.villageOrigin,
        grade: input.grade,
        weightKg: input.weightKg,
        pricePaise: Math.round(input.priceInr * 100),
        coldChainRequired: input.coldChainRequired,
        lotCode: input.lotCode,
        stockQty: input.stockQty,
      },
    });
    await this.auditService.log({
      actorId,
      action: 'FARM_TO_HOME_BOX_CREATED',
      entityType: 'farm_to_home_boxes',
      entityId: box.id,
      afterState: { skuCode, lotCode: input.lotCode },
    });
    return { ...box, weightKg: box.weightKg.toString() };
  }

  async listDeliveryOrders(user: AuthenticatedPrincipal) {
    const canManage = user.permissions.includes('delivery:manage');
    const orders = await this.prisma.consumerDeliveryOrder.findMany({
      where: canManage ? {} : { customerId: user.userId },
      include: { box: true },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    return orders.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      boxId: o.boxId,
      productName: o.box.productName,
      lotCode: o.box.lotCode,
      quantity: o.quantity,
      totalPaise: o.totalPaise,
      deliveryAddress: o.deliveryAddress,
      deliveryCity: o.deliveryCity,
      coldChainTempC: o.coldChainTempC,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    }));
  }

  async createDeliveryOrder(input: CreateDeliveryOrderInput, user: AuthenticatedPrincipal) {
    const order = await this.prisma.$transaction(async (tx) => {
      const box = await tx.farmToHomeBox.findUnique({ where: { id: input.boxId } });
      if (!box) throw new NotFoundException('Farm-to-home product box not found');
      if (box.stockQty < input.quantity) {
        throw new BadRequestException(`Only ${box.stockQty} units remaining in stock`);
      }

      await tx.farmToHomeBox.update({
        where: { id: box.id },
        data: { stockQty: { decrement: input.quantity } },
      });

      return tx.consumerDeliveryOrder.create({
        data: {
          orderCode: `DEL-${randomInt(10000, 99999)}`,
          boxId: box.id,
          customerId: user.userId,
          quantity: input.quantity,
          totalPaise: box.pricePaise * input.quantity,
          deliveryAddress: input.deliveryAddress,
          deliveryCity: input.deliveryCity,
          coldChainTempC: box.coldChainRequired ? 4.2 : null,
          status: 'PACKING',
        },
        include: { box: true },
      });
    });

    await this.auditService.log({
      actorId: user.userId,
      action: 'FARM_TO_HOME_ORDER_CREATED',
      entityType: 'consumer_delivery_orders',
      entityId: order.id,
      afterState: { orderCode: order.orderCode, lotCode: order.box.lotCode },
    });

    await this.notificationsService.sendInApp({
      userId: user.userId,
      category: 'DELIVERY_CONFIRMED',
      title: `Farm-to-Home order ${order.orderCode} confirmed`,
      body: `Sourced from ${order.box.villageOrigin} (Lot ${order.box.lotCode}). Current stage: PACKING.`,
      actionUrl: '/future?tab=delivery',
    });

    return {
      id: order.id,
      orderCode: order.orderCode,
      boxId: order.boxId,
      productName: order.box.productName,
      lotCode: order.box.lotCode,
      quantity: order.quantity,
      totalPaise: order.totalPaise,
      deliveryAddress: order.deliveryAddress,
      deliveryCity: order.deliveryCity,
      coldChainTempC: order.coldChainTempC,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
    };
  }

  async advanceDeliveryStatus(id: string, status: string, actorId: string) {
    const existing = await this.prisma.consumerDeliveryOrder.findUnique({
      where: { id },
      include: { box: true },
    });
    if (!existing) throw new NotFoundException('Delivery order not found');
    const updated = await this.prisma.consumerDeliveryOrder.update({
      where: { id },
      data: {
        status,
        coldChainTempC: existing.box.coldChainRequired ? 4.1 : existing.coldChainTempC,
      },
      include: { box: true },
    });
    await this.auditService.log({
      actorId,
      action: 'FARM_TO_HOME_STATUS_UPDATED',
      entityType: 'consumer_delivery_orders',
      entityId: id,
      afterState: { status },
    });
    await this.notificationsService.sendInApp({
      userId: updated.customerId,
      category: 'DELIVERY_STAGE_UPDATED',
      title: `Order ${updated.orderCode}: ${status.replaceAll('_', ' ')}`,
      body: `Your traced produce box (${updated.box.lotCode}) is now ${status}.`,
      actionUrl: '/future?tab=delivery',
    });
    return {
      id: updated.id,
      orderCode: updated.orderCode,
      boxId: updated.boxId,
      productName: updated.box.productName,
      lotCode: updated.box.lotCode,
      quantity: updated.quantity,
      totalPaise: updated.totalPaise,
      deliveryAddress: updated.deliveryAddress,
      deliveryCity: updated.deliveryCity,
      coldChainTempC: updated.coldChainTempC,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
    };
  }
}

@ApiTags('future')
@ApiBearerAuth()
@Controller('future')
export class FutureController {
  constructor(private readonly futureService: FutureService) {}

  @RequirePermissions('research:read')
  @Get('research')
  listResearchTrials() {
    return this.futureService.listResearchTrials();
  }

  @RequirePermissions('research:manage')
  @Post('research')
  createResearchTrial(
    @Body(new ZodValidationPipe(createResearchTrialSchema)) body: CreateResearchTrialInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.createResearchTrial(body, user.userId);
  }

  @RequirePermissions('research:manage')
  @Patch('research/:id/stage')
  advanceResearchStage(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(advanceResearchStageSchema)) body: { regulatoryStage: string },
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.advanceResearchStage(id, body.regulatoryStage, user.userId);
  }

  @RequirePermissions('research:read')
  @Get('manufacturing')
  listManufacturingLines() {
    return this.futureService.listManufacturingLines();
  }

  @RequirePermissions('research:manage')
  @Post('manufacturing')
  createManufacturingLine(
    @Body(new ZodValidationPipe(createManufacturingLineSchema)) body: CreateManufacturingLineInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.createManufacturingLine(body, user.userId);
  }

  @RequirePermissions('research:manage')
  @Patch('manufacturing/:id/batch')
  logManufacturingBatch(@Param('id') id: string, @CurrentUser() user: AuthenticatedPrincipal) {
    return this.futureService.logManufacturingBatch(id, user.userId);
  }

  @RequirePermissions('research:read')
  @Get('exports')
  listExportShipments() {
    return this.futureService.listExportShipments();
  }

  @RequirePermissions('research:manage')
  @Post('exports')
  createExportShipment(
    @Body(new ZodValidationPipe(createExportShipmentSchema)) body: CreateExportShipmentInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.createExportShipment(body, user.userId);
  }

  @RequirePermissions('research:manage')
  @Patch('exports/:id/stage')
  advanceExportStage(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(advanceExportStageSchema)) body: { phytosanitaryStatus: string },
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.advanceExportStage(id, body.phytosanitaryStatus, user.userId);
  }

  @RequirePermissions('research:read')
  @Get('boxes')
  listFarmToHomeBoxes() {
    return this.futureService.listFarmToHomeBoxes();
  }

  @RequirePermissions('delivery:manage')
  @Post('boxes')
  createFarmToHomeBox(
    @Body(new ZodValidationPipe(createFarmToHomeBoxSchema)) body: CreateFarmToHomeBoxInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.createFarmToHomeBox(body, user.userId);
  }

  @RequirePermissions('research:read')
  @Get('deliveries')
  listDeliveryOrders(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.futureService.listDeliveryOrders(user);
  }

  @RequirePermissions('delivery:order')
  @Post('deliveries')
  createDeliveryOrder(
    @Body(new ZodValidationPipe(createDeliveryOrderSchema)) body: CreateDeliveryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.createDeliveryOrder(body, user);
  }

  @RequirePermissions('delivery:manage')
  @Patch('deliveries/:id/status')
  advanceDeliveryStatus(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(advanceDeliveryStatusSchema)) body: { status: string },
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return this.futureService.advanceDeliveryStatus(id, body.status, user.userId);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [FutureController],
  providers: [FutureService],
})
export class FutureModule {}
