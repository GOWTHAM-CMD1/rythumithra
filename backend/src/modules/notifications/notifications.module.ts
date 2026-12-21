import {
  Controller,
  Get,
  Injectable,
  Logger,
  Module,
  NotFoundException,
  Param,
  Patch,
  Query,
  Body,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationChannel } from '@prisma/client';
import { notificationPreferencesSchema } from '@rythumithra/validators';
import { PrismaService } from '../../common/database/prisma.service';
import { AuthenticatedPrincipal, CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async sendInApp(input: {
    userId: string;
    category: string;
    title: string;
    body: string;
    actionUrl?: string;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        channel: NotificationChannel.IN_APP,
        category: input.category,
        title: input.title,
        body: input.body,
        actionUrl: input.actionUrl ?? null,
        sentAt: new Date(),
      },
    });
    this.logger.debug(`In-app notification queued for user=${input.userId} category=${input.category}`);
    return notification;
  }

  async listForUser(userId: string, limit = 25) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);

    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: existing.readAt ?? new Date() },
    });
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    prefs: {
      smsEnabled?: boolean;
      pushEnabled?: boolean;
      emailEnabled?: boolean;
      weatherAlerts?: boolean;
      cropReminders?: boolean;
      marketingEnabled?: boolean;
    },
  ) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: prefs,
      create: { userId, ...prefs },
    });
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedPrincipal, @Query('limit') limit?: string) {
    return this.notificationsService.listForUser(user.userId, limit ? Number(limit) : 25);
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.notificationsService.markRead(user.userId, id);
  }

  @Get('preferences')
  getPreferences(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.notificationsService.getPreferences(user.userId);
  }

  @Patch('preferences')
  updatePreferences(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(notificationPreferencesSchema))
    body: Record<string, boolean>,
  ) {
    return this.notificationsService.updatePreferences(user.userId, body);
  }
}

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
