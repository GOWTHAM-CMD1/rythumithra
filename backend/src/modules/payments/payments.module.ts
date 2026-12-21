import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaymentStatus } from '@prisma/client';
import { createReviewSchema, type CreateReviewInput } from '@rythumithra/validators';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

const subscribeSchema = z.object({
  planCode: z.string().trim().min(2).max(40),
});

const checkoutSchema = z.object({
  referenceType: z.enum(['MACHINERY_BOOKING', 'PRODUCT_ORDER']),
  referenceId: z.string().uuid(),
});

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listPlans() {
    return this.prisma.membershipPlan.findMany({ orderBy: { annualFeePaise: 'asc' } });
  }

  async getMySubscription(userId: string) {
    return this.prisma.userSubscription.findFirst({
      where: { userId, status: 'ACTIVE', expiresAt: { gt: new Date() } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async subscribe(userId: string, planCode: string) {
    const plan = await this.prisma.membershipPlan.findUnique({ where: { code: planCode } });
    if (!plan) throw new NotFoundException('Membership plan not found');

    const expiresAt = new Date(Date.now() + 365 * 86400000);
    const sub = await this.prisma.userSubscription.create({
      data: { userId, planId: plan.id, expiresAt },
      include: { plan: true },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'MEMBERSHIP_SUBSCRIBED',
      entityType: 'USER_SUBSCRIPTION',
      entityId: sub.id,
      afterState: { planCode: plan.code },
    });

    return sub;
  }

  async processDevCheckout(
    userId: string,
    input: { referenceType: 'MACHINERY_BOOKING' | 'PRODUCT_ORDER'; referenceId: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      let amountPaise = 0;

      if (input.referenceType === 'MACHINERY_BOOKING') {
        const booking = await tx.machineryBooking.findUnique({
          where: { id: input.referenceId },
        });
        if (!booking || booking.farmerId !== userId) {
          throw new NotFoundException('Booking not found');
        }
        if (booking.paymentStatus === PaymentStatus.PAID) {
          throw new BadRequestException('Booking is already paid');
        }
        amountPaise = booking.totalAmountPaise;
        await tx.machineryBooking.update({
          where: { id: booking.id },
          data: { paymentStatus: PaymentStatus.PAID },
        });
      } else {
        const order = await tx.order.findUnique({ where: { id: input.referenceId } });
        if (!order || order.buyerId !== userId) {
          throw new NotFoundException('Order not found');
        }
        if (order.paymentStatus === PaymentStatus.PAID) {
          throw new BadRequestException('Order is already paid');
        }
        amountPaise = order.totalPaise;
        await tx.order.update({
          where: { id: order.id },
          data: { paymentStatus: PaymentStatus.PAID },
        });
      }

      const payment = await tx.payment.create({
        data: {
          userId,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          amountPaise,
          gatewayProvider: 'DEV_SIMULATOR',
          gatewayRef: `dev_pay_${randomUUID().slice(0, 12)}`,
          status: PaymentStatus.PAID,
        },
      });

      await this.auditService.log(
        {
          actorId: userId,
          action: 'PAYMENT_CAPTURED_DEV',
          entityType: 'PAYMENT',
          entityId: payment.id,
          afterState: { referenceType: input.referenceType, amountPaise },
        },
        tx,
      );

      return payment;
    });
  }

  async createReview(userId: string, input: CreateReviewInput) {
    const review = await this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          authorId: userId,
          targetType: input.targetType,
          targetId: input.targetId,
          rating: input.rating,
          comment: input.comment,
        },
      });

      const stats = await tx.review.aggregate({
        where: { targetType: input.targetType, targetId: input.targetId },
        _avg: { rating: true },
        _count: { rating: true },
      });

      const avg = Number((stats._avg.rating ?? 0).toFixed(2));
      const count = stats._count.rating;

      if (input.targetType === 'MACHINERY') {
        await tx.machineryListing.updateMany({
          where: { id: input.targetId },
          data: { ratingAvg: avg, ratingCount: count },
        });
      } else if (input.targetType === 'PRODUCT') {
        await tx.agriProduct.updateMany({
          where: { id: input.targetId },
          data: { ratingAvg: avg, ratingCount: count },
        });
      }

      return created;
    });

    return review;
  }

  async listReviews(targetType: string, targetId: string) {
    return this.prisma.review.findMany({
      where: { targetType, targetId },
      include: { author: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
  }
}

@ApiTags('Payments, Memberships & Reviews')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('plans')
  plans() {
    return this.paymentsService.listPlans();
  }

  @Get('my-subscription')
  mySubscription(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.paymentsService.getMySubscription(user.userId);
  }

  @Post('subscribe')
  subscribe(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(subscribeSchema)) body: { planCode: string },
  ) {
    return this.paymentsService.subscribe(user.userId, body.planCode);
  }

  @Post('checkout')
  checkout(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(checkoutSchema))
    body: { referenceType: 'MACHINERY_BOOKING' | 'PRODUCT_ORDER'; referenceId: string },
  ) {
    return this.paymentsService.processDevCheckout(user.userId, body);
  }

  @RequirePermissions('reviews:create')
  @Post('reviews')
  createReview(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createReviewSchema)) body: CreateReviewInput,
  ) {
    return this.paymentsService.createReview(user.userId, body);
  }

  @Get('reviews')
  listReviews(@Query('targetType') targetType: string, @Query('targetId') targetId: string) {
    return this.paymentsService.listReviews(targetType, targetId);
  }
}

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}
