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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma, ProduceQualityGrade } from '@prisma/client';
import {
  createBuyerBidSchema,
  createProcessingOrderSchema,
  createProcurementSchema,
  createProduceListingSchema,
  createStorageBookingSchema,
  type CreateBuyerBidInput,
  type CreateProcessingOrderInput,
  type CreateProcurementInput,
  type CreateProduceListingInput,
  type CreateStorageBookingInput,
} from '@rythumithra/validators';
import { createHash, randomInt } from 'node:crypto';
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

const updateProcurementStageSchema = z.object({
  stage: z.enum(['INSPECTED', 'GRADED', 'PACKAGED', 'DISPATCHED']),
});

@Injectable()
export class SupplyChainService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async appendTraceEvent(
    tx: Prisma.TransactionClient,
    input: {
      lotCode: string;
      stage: string;
      actorName: string;
      location: string;
      summary: string;
    },
  ) {
    const latest = await tx.traceabilityEvent.findFirst({
      where: { lotCode: input.lotCode },
      orderBy: { createdAt: 'desc' },
    });
    const prevHash = latest?.eventHash ?? 'GENESIS';
    const eventHash = createHash('sha256')
      .update(`${input.lotCode}:${input.stage}:${input.summary}:${prevHash}`)
      .digest('hex');

    return tx.traceabilityEvent.create({
      data: {
        lotCode: input.lotCode,
        stage: input.stage,
        actorName: input.actorName,
        location: input.location,
        summary: input.summary,
        prevHash,
        eventHash,
      },
    });
  }

  async listProduce(crop?: string, district?: string) {
    const rows = await this.prisma.produceListing.findMany({
      where: {
        ...(crop ? { cropName: { contains: crop, mode: 'insensitive' } } : {}),
        ...(district ? { district: { contains: district, mode: 'insensitive' } } : {}),
      },
      include: {
        farmer: { select: { fullName: true } },
        _count: { select: { bids: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => ({
      ...r,
      quantityKg: r.quantityKg.toString(),
      farmerName: r.farmer.fullName,
      bidsCount: r._count.bids,
    }));
  }

  async createProduceListing(farmerId: string, input: CreateProduceListingInput) {
    const farmer = await this.prisma.user.findUniqueOrThrow({ where: { id: farmerId } });
    const lotCode = `RM-LOT-${new Date().getFullYear()}-${randomInt(1000, 9999)}`;

    return this.prisma.$transaction(async (tx) => {
      const listing = await tx.produceListing.create({
        data: {
          lotCode,
          farmerId,
          cropName: input.cropName,
          variety: input.variety,
          quantityKg: input.quantityKg,
          qualityGrade: input.qualityGrade as ProduceQualityGrade,
          expectedPricePerKgPaise: Math.round(input.expectedPricePerKgInr * 100),
          harvestDate: new Date(input.harvestDate),
          district: input.district,
        },
      });

      await this.appendTraceEvent(tx, {
        lotCode,
        stage: 'HARVEST',
        actorName: farmer.fullName,
        location: input.district,
        summary: `${input.quantityKg} kg ${input.cropName} (${input.variety}, ${input.qualityGrade}) listed for sale.`,
      });

      return {
        ...listing,
        quantityKg: listing.quantityKg.toString(),
        farmerName: farmer.fullName,
        bidsCount: 0,
      };
    });
  }

  async submitBid(buyerId: string, listingId: string, input: CreateBuyerBidInput) {
    const listing = await this.prisma.produceListing.findUnique({ where: { id: listingId } });
    if (!listing || listing.status !== 'OPEN') {
      throw new BadRequestException('Produce listing is no longer open for bids');
    }

    const bid = await this.prisma.buyerBid.create({
      data: {
        listingId,
        buyerId,
        bidPricePerKgPaise: Math.round(input.bidPricePerKgInr * 100),
        quantityKg: input.quantityKg,
        note: input.note ?? null,
      },
    });

    await this.notificationsService.sendInApp({
      userId: listing.farmerId,
      category: 'MARKETPLACE',
      title: `New Bid on ${listing.lotCode}`,
      body: `A buyer offered ₹${input.bidPricePerKgInr}/kg for ${listing.cropName}.`,
      actionUrl: '/supply-chain',
    });

    return bid;
  }

  async listBids(userId: string) {
    const rows = await this.prisma.buyerBid.findMany({
      where: { OR: [{ buyerId: userId }, { listing: { farmerId: userId } }] },
      include: {
        listing: { select: { cropName: true, lotCode: true } },
        buyer: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((b) => ({
      id: b.id,
      listingId: b.listingId,
      listingCrop: b.listing.cropName,
      lotCode: b.listing.lotCode,
      buyerName: b.buyer.fullName,
      bidPricePerKgPaise: b.bidPricePerKgPaise,
      quantityKg: b.quantityKg.toString(),
      note: b.note,
      status: b.status,
      createdAt: b.createdAt,
    }));
  }

  async acceptBid(farmerId: string, bidId: string) {
    const bid = await this.prisma.buyerBid.findUnique({
      where: { id: bidId },
      include: { listing: true, buyer: { select: { fullName: true } } },
    });
    if (!bid) throw new NotFoundException('Bid not found');
    if (bid.listing.farmerId !== farmerId) {
      throw new ForbiddenException('Only the listing farmer can accept a bid');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const accepted = await tx.buyerBid.update({
        where: { id: bidId },
        data: { status: 'ACCEPTED' },
      });
      await tx.buyerBid.updateMany({
        where: { listingId: bid.listingId, id: { not: bidId }, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
      await tx.produceListing.update({
        where: { id: bid.listingId },
        data: { status: 'SOLD' },
      });

      await this.appendTraceEvent(tx, {
        lotCode: bid.listing.lotCode,
        stage: 'BUYER_SALE',
        actorName: bid.buyer.fullName,
        location: bid.listing.district,
        summary: `Bid accepted for ${bid.quantityKg.toString()} kg at ₹${(bid.bidPricePerKgPaise / 100).toFixed(2)}/kg.`,
      });
      return accepted;
    });

    await this.notificationsService.sendInApp({
      userId: bid.buyerId,
      category: 'MARKETPLACE',
      title: `Bid Accepted (${bid.listing.lotCode})`,
      body: `Your bid for ${bid.listing.cropName} was accepted by the farmer.`,
      actionUrl: '/supply-chain',
    });

    return updated;
  }

  async listProcurementOrders() {
    const rows = await this.prisma.procurementOrder.findMany({
      include: {
        listing: {
          include: { farmer: { select: { fullName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((p) => ({
      id: p.id,
      procurementCode: p.procurementCode,
      lotCode: p.listing.lotCode,
      cropName: p.listing.cropName,
      farmerName: p.listing.farmer.fullName,
      quantityKg: p.listing.quantityKg.toString(),
      agreedPricePerKgPaise: p.agreedPricePerKgPaise,
      totalPaise: p.totalPaise,
      stage: p.stage,
      channel: p.channel,
      moisturePct: p.moisturePct?.toString() ?? null,
      assignedGrade: p.assignedGrade,
    }));
  }

  async createProcurement(adminId: string, input: CreateProcurementInput) {
    const listing = await this.prisma.produceListing.findUnique({ where: { id: input.listingId } });
    if (!listing) throw new NotFoundException('Produce listing not found');

    const agreedPricePerKgPaise = Math.round(input.agreedPricePerKgInr * 100);
    const totalPaise = Math.round(Number(listing.quantityKg) * agreedPricePerKgPaise);
    const procurementCode = `RM-PROC-${randomInt(100000, 999999)}`;

    return this.prisma.$transaction(async (tx) => {
      const proc = await tx.procurementOrder.create({
        data: {
          procurementCode,
          listingId: listing.id,
          agreedPricePerKgPaise,
          totalPaise,
          moisturePct: input.moisturePct,
          assignedGrade: input.assignedGrade,
          channel: input.channel,
        },
      });
      await tx.produceListing.update({
        where: { id: listing.id },
        data: { status: 'PROCURED' },
      });

      await this.appendTraceEvent(tx, {
        lotCode: listing.lotCode,
        stage: 'QUALITY_INSPECTION',
        actorName: 'RythuMithra Procurement QA',
        location: listing.district,
        summary: `Procured (${procurementCode}). Moisture ${input.moisturePct}%, Grade ${input.assignedGrade}, Channel ${input.channel}.`,
      });

      await this.auditService.log(
        {
          actorId: adminId,
          action: 'COMPANY_PROCUREMENT_CREATED',
          entityType: 'PROCUREMENT_ORDER',
          entityId: proc.id,
          afterState: { procurementCode, lotCode: listing.lotCode, totalPaise },
        },
        tx,
      );

      return proc;
    });
  }

  async advanceProcurementStage(
    adminId: string,
    procId: string,
    stage: 'INSPECTED' | 'GRADED' | 'PACKAGED' | 'DISPATCHED',
  ) {
    const proc = await this.prisma.procurementOrder.findUnique({
      where: { id: procId },
      include: { listing: true },
    });
    if (!proc) throw new NotFoundException('Procurement order not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.procurementOrder.update({
        where: { id: procId },
        data: { stage },
      });
      await this.appendTraceEvent(tx, {
        lotCode: proc.listing.lotCode,
        stage: `PROCUREMENT_${stage}`,
        actorName: 'RythuMithra Fulfillment Centre',
        location: proc.listing.district,
        summary: `Lot ${proc.listing.lotCode} moved to ${stage} (${proc.channel}).`,
      });
      await this.auditService.log(
        {
          actorId: adminId,
          action: 'PROCUREMENT_STAGE_UPDATED',
          entityType: 'PROCUREMENT_ORDER',
          entityId: procId,
          afterState: { stage },
        },
        tx,
      );
      return updated;
    });
  }

  async listFacilities() {
    return this.prisma.processingFacility.findMany({ orderBy: { name: 'asc' } });
  }

  async bookProcessing(userId: string, input: CreateProcessingOrderInput) {
    const facility = await this.prisma.processingFacility.findUnique({
      where: { id: input.facilityId },
    });
    if (!facility) throw new NotFoundException('Processing facility not found');

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const quintals = input.rawQuantityKg / 100;
    const feePaise = Math.round(quintals * facility.ratePerQuintalPaise);
    const estOutputKg = Number(((input.rawQuantityKg * facility.conversionYieldPct) / 100).toFixed(2));
    const orderCode = `RM-PRC-${randomInt(100000, 999999)}`;

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.processingOrder.create({
        data: {
          orderCode,
          facilityId: facility.id,
          userId,
          lotCode: input.lotCode,
          rawQuantityKg: input.rawQuantityKg,
          estOutputKg,
          feePaise,
        },
      });
      await this.appendTraceEvent(tx, {
        lotCode: input.lotCode,
        stage: 'PROCESSING',
        actorName: facility.name,
        location: facility.district,
        summary: `${input.rawQuantityKg} kg ${facility.inputCrop} scheduled for conversion to ${facility.outputProduct} (est. ${estOutputKg} kg) by ${user.fullName}.`,
      });
      return order;
    });
  }

  async listWarehouses() {
    const rows = await this.prisma.warehouse.findMany({ orderBy: { name: 'asc' } });
    return rows.map((w) => ({
      ...w,
      totalCapacityTons: w.totalCapacityTons.toString(),
      availableTons: w.availableTons.toString(),
    }));
  }

  async bookStorage(userId: string, input: CreateStorageBookingInput) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: input.warehouseId } });
    if (!warehouse) throw new NotFoundException('Warehouse not found');
    if (Number(warehouse.availableTons) < input.tons) {
      throw new BadRequestException('Insufficient available storage capacity');
    }

    const totalPaise = Math.round(input.tons * input.durationDays * warehouse.ratePerTonDayPaise);
    const bookingCode = `RM-STR-${randomInt(100000, 999999)}`;

    return this.prisma.$transaction(async (tx) => {
      await tx.warehouse.update({
        where: { id: warehouse.id },
        data: { availableTons: { decrement: input.tons } },
      });

      const booking = await tx.storageBooking.create({
        data: {
          bookingCode,
          warehouseId: warehouse.id,
          userId,
          lotCode: input.lotCode,
          tons: input.tons,
          durationDays: input.durationDays,
          totalPaise,
        },
      });

      await this.appendTraceEvent(tx, {
        lotCode: input.lotCode,
        stage: 'STORAGE',
        actorName: warehouse.name,
        location: warehouse.district,
        summary: `${input.tons} tons stored for ${input.durationDays} days (${warehouse.storageType}).`,
      });

      let shipment = null;
      if (input.requestTransport) {
        const shipmentCode = `RM-TRN-${randomInt(100000, 999999)}`;
        shipment = await tx.transportShipment.create({
          data: {
            shipmentCode,
            userId,
            lotCode: input.lotCode,
            pickupVillage: input.pickupVillage || 'Farm Gate',
            dropLocation: warehouse.name,
            vehicleType: warehouse.storageType === 'COLD_STORAGE' ? 'Reefer Van' : '10-Ton Agri Truck',
            freightPaise: 250000,
          },
        });

        await this.appendTraceEvent(tx, {
          lotCode: input.lotCode,
          stage: 'TRANSPORT',
          actorName: shipment.vehicleType,
          location: `${shipment.pickupVillage} → ${warehouse.district}`,
          summary: `Dispatch ${shipmentCode} coordinated to ${warehouse.name}.`,
        });
      }

      return { booking, shipment };
    });
  }

  async listMarketPrices(crop?: string) {
    const prices = await this.prisma.marketPrice.findMany({
      where: crop ? { cropName: { contains: crop, mode: 'insensitive' } } : {},
      orderBy: [{ cropName: 'asc' }, { recordedDate: 'desc' }],
    });

    return {
      disclaimer:
        'Historical and current prices reflect recorded mandi snapshots. Forecast figures are indicative estimates and carry market uncertainty.',
      prices,
    };
  }

  async getTraceability(lotCode: string) {
    const events = await this.prisma.traceabilityEvent.findMany({
      where: { lotCode: lotCode.trim() },
      orderBy: { createdAt: 'asc' },
    });
    return {
      lotCode: lotCode.trim(),
      found: events.length > 0,
      events,
    };
  }
}

@ApiTags('Supply Chain, Market Intel & Traceability')
@ApiBearerAuth()
@Controller('supply-chain')
export class SupplyChainController {
  constructor(private readonly supplyService: SupplyChainService) {}

  @RequirePermissions('produce:read')
  @Get('produce')
  listProduce(@Query('crop') crop?: string, @Query('district') district?: string) {
    return this.supplyService.listProduce(crop, district);
  }

  @RequirePermissions('produce:sell')
  @Post('produce')
  createProduce(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createProduceListingSchema)) body: CreateProduceListingInput,
  ) {
    return this.supplyService.createProduceListing(user.userId, body);
  }

  @RequirePermissions('produce:bid')
  @Post('produce/:id/bids')
  submitBid(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createBuyerBidSchema)) body: CreateBuyerBidInput,
  ) {
    return this.supplyService.submitBid(user.userId, id, body);
  }

  @RequirePermissions('produce:read')
  @Get('bids')
  listBids(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.supplyService.listBids(user.userId);
  }

  @RequirePermissions('produce:sell')
  @Patch('bids/:id/accept')
  acceptBid(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.supplyService.acceptBid(user.userId, id);
  }

  @RequirePermissions('procurement:manage')
  @Get('procurement')
  listProcurement() {
    return this.supplyService.listProcurementOrders();
  }

  @RequirePermissions('procurement:manage')
  @Post('procurement')
  createProcurement(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createProcurementSchema)) body: CreateProcurementInput,
  ) {
    return this.supplyService.createProcurement(user.userId, body);
  }

  @RequirePermissions('procurement:manage')
  @Patch('procurement/:id/stage')
  advanceProcurement(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProcurementStageSchema))
    body: { stage: 'INSPECTED' | 'GRADED' | 'PACKAGED' | 'DISPATCHED' },
  ) {
    return this.supplyService.advanceProcurementStage(user.userId, id, body.stage);
  }

  @RequirePermissions('produce:read')
  @Get('facilities')
  listFacilities() {
    return this.supplyService.listFacilities();
  }

  @RequirePermissions('supply:book')
  @Post('processing-orders')
  bookProcessing(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createProcessingOrderSchema)) body: CreateProcessingOrderInput,
  ) {
    return this.supplyService.bookProcessing(user.userId, body);
  }

  @RequirePermissions('produce:read')
  @Get('warehouses')
  listWarehouses() {
    return this.supplyService.listWarehouses();
  }

  @RequirePermissions('supply:book')
  @Post('storage-bookings')
  bookStorage(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createStorageBookingSchema)) body: CreateStorageBookingInput,
  ) {
    return this.supplyService.bookStorage(user.userId, body);
  }

  @RequirePermissions('produce:read')
  @Get('market-prices')
  marketPrices(@Query('crop') crop?: string) {
    return this.supplyService.listMarketPrices(crop);
  }

  @RequirePermissions('produce:read')
  @Get('traceability/:lotCode')
  traceability(@Param('lotCode') lotCode: string) {
    return this.supplyService.getTraceability(lotCode);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [SupplyChainController],
  providers: [SupplyChainService],
})
export class SupplyChainModule {}
