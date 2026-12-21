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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { KycStatus, ProductCategory } from '@prisma/client';
import {
  createProductOrderSchema,
  createProductSchema,
  type CreateProductInput,
  type CreateProductOrderInput,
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

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listProducts(category?: string, search?: string) {
    const products = await this.prisma.agriProduct.findMany({
      where: {
        isActive: true,
        ...(category ? { category: category as ProductCategory } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { manufacturer: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { supplier: { select: { businessName: true } } },
      orderBy: [{ ratingAvg: 'desc' }, { pricePaise: 'asc' }],
      take: 50,
    });

    return products.map((p) => ({
      ...p,
      supplierName: p.supplier.businessName,
      ratingAvg: p.ratingAvg.toString(),
    }));
  }

  async compareProducts(ids: string[]) {
    if (ids.length === 0 || ids.length > 5) {
      throw new BadRequestException('Select between 1 and 5 products to compare');
    }
    const products = await this.prisma.agriProduct.findMany({
      where: { id: { in: ids }, isActive: true },
      include: { supplier: { select: { businessName: true } } },
    });
    return products.map((p) => ({
      ...p,
      supplierName: p.supplier.businessName,
      ratingAvg: p.ratingAvg.toString(),
      effectiveSavingsPct:
        p.mrpPaise > p.pricePaise
          ? Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100)
          : 0,
    }));
  }

  async verifyQrCode(qrCode: string) {
    const cleaned = qrCode.trim();
    const batch = await this.prisma.productBatch.findUnique({
      where: { qrCodeHash: cleaned },
      include: {
        product: {
          include: { supplier: { select: { businessName: true } } },
        },
      },
    });

    if (!batch || !batch.isVerified) {
      return {
        verified: false,
        qrCode: cleaned,
        notice:
          'This QR/batch code is not present in our verified manufacturer/distributor registry. Do not assume authenticity.',
      };
    }

    return {
      verified: true,
      qrCode: cleaned,
      productName: batch.product.name,
      manufacturer: batch.product.manufacturer,
      supplierName: batch.product.supplier.businessName,
      batchNumber: batch.batchNumber,
      mfgDate: batch.mfgDate.toISOString().slice(0, 10),
      expDate: batch.expDate.toISOString().slice(0, 10),
      certificationRef: batch.certificationRef,
      verificationSource: batch.verificationSource,
      notice: `Verified against ${batch.verificationSource}.`,
    };
  }

  async createProduct(userId: string, input: CreateProductInput) {
    const supplier = await this.prisma.serviceProviderProfile.findUnique({ where: { userId } });
    if (!supplier) throw new BadRequestException('Complete Service Provider profile first');
    if (supplier.kycStatus !== KycStatus.VERIFIED) {
      throw new ForbiddenException('Provider KYC must be VERIFIED before listing inputs');
    }

    const created = await this.prisma.agriProduct.create({
      data: {
        supplierId: supplier.id,
        category: input.category as ProductCategory,
        name: input.name,
        manufacturer: input.manufacturer,
        sku: input.sku,
        unit: input.unit,
        pricePaise: Math.round(input.priceInr * 100),
        mrpPaise: Math.round(input.mrpInr * 100),
        deliveryFeePaise: Math.round(input.deliveryFeeInr * 100),
        stockQty: input.stockQty,
        specs: input.specs,
      },
    });

    return {
      ...created,
      supplierName: supplier.businessName,
      ratingAvg: created.ratingAvg.toString(),
    };
  }

  async placeOrder(userId: string, input: CreateProductOrderInput) {
    const activeSub = await this.prisma.userSubscription.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: new Date() } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    const discountPct = activeSub?.plan.inputDiscountPct ?? 0;

    return this.prisma.$transaction(async (tx) => {
      let subtotalPaise = 0;
      let deliveryPaise = 0;
      const lineItems: Array<{ productId: string; quantity: number; unitPricePaise: number }> = [];

      for (const reqItem of input.items) {
        const product = await tx.agriProduct.findUnique({ where: { id: reqItem.productId } });
        if (!product || !product.isActive) {
          throw new NotFoundException(`Product ${reqItem.productId} not found`);
        }
        if (product.stockQty < reqItem.quantity) {
          throw new BadRequestException(`Insufficient stock for ${product.name}`);
        }

        await tx.agriProduct.update({
          where: { id: product.id },
          data: { stockQty: { decrement: reqItem.quantity } },
        });

        subtotalPaise += product.pricePaise * reqItem.quantity;
        deliveryPaise = Math.max(deliveryPaise, product.deliveryFeePaise);
        lineItems.push({
          productId: product.id,
          quantity: reqItem.quantity,
          unitPricePaise: product.pricePaise,
        });
      }

      const discountPaise = Math.round((subtotalPaise * discountPct) / 100);
      const totalPaise = Math.max(0, subtotalPaise - discountPaise + deliveryPaise);
      const orderCode = `RM-ORD-${randomInt(100000, 999999)}`;

      const order = await tx.order.create({
        data: {
          orderCode,
          buyerId: userId,
          subtotalPaise,
          deliveryPaise,
          discountPaise,
          totalPaise,
          deliveryAddress: input.deliveryAddress,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      await this.auditService.log(
        {
          actorId: userId,
          action: 'PRODUCT_ORDER_PLACED',
          entityType: 'ORDER',
          entityId: order.id,
          afterState: { orderCode, totalPaise },
        },
        tx,
      );

      return order;
    });
  }

  async listOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { buyerId: userId },
      include: {
        items: { include: { product: { select: { name: true, unit: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
}

@ApiTags('Agricultural Inputs & QR')
@ApiBearerAuth()
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @RequirePermissions('products:read')
  @Get()
  list(@Query('category') category?: string, @Query('search') search?: string) {
    return this.productsService.listProducts(category, search);
  }

  @RequirePermissions('products:read')
  @Get('compare')
  compare(@Query('ids') idsParam?: string) {
    const ids = (idsParam ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.productsService.compareProducts(ids);
  }

  @RequirePermissions('products:read')
  @Get('verify-qr/:code')
  verifyQr(@Param('code') code: string) {
    return this.productsService.verifyQrCode(code);
  }

  @RequirePermissions('products:manage')
  @Post()
  create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createProductSchema)) body: CreateProductInput,
  ) {
    return this.productsService.createProduct(user.userId, body);
  }

  @RequirePermissions('orders:create')
  @Post('orders')
  placeOrder(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createProductOrderSchema)) body: CreateProductOrderInput,
  ) {
    return this.productsService.placeOrder(user.userId, body);
  }

  @RequirePermissions('products:read')
  @Get('orders')
  listOrders(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.productsService.listOrders(user.userId);
  }
}

@Module({
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
