import {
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
import { TicketPriority, TicketStatus } from '@prisma/client';
import { createTicketSchema, type CreateTicketInput } from '@rythumithra/validators';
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

const updateTicketStatusSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
});

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async createTicket(userId: string, input: CreateTicketInput) {
    const ticketCode = `RM-${new Date().getFullYear()}-${randomInt(100000, 999999)}`;
    const ticket = await this.prisma.supportTicket.create({
      data: {
        ticketCode,
        reporterId: userId,
        category: input.category,
        priority: input.priority as TicketPriority,
        subject: input.subject,
        description: input.description,
        attachmentKeys: input.attachmentKeys ?? [],
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'SUPPORT_TICKET',
      entityId: ticket.id,
      afterState: { ticketCode, category: ticket.category, priority: ticket.priority },
    });

    return ticket;
  }

  async listTickets(principal: AuthenticatedPrincipal) {
    const canViewAll = principal.permissions.includes('tickets:resolve');
    return this.prisma.supportTicket.findMany({
      where: canViewAll ? {} : { reporterId: principal.userId },
      include: {
        reporter: { select: { id: true, fullName: true, phone: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async updateTicketStatus(
    adminId: string,
    ticketId: string,
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED',
  ) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!existing) {
      throw new NotFoundException('Support ticket not found');
    }

    const updated = await this.prisma.supportTicket.update({
      where: { id: ticketId },
      data: {
        status: status as TicketStatus,
        assignedTo: existing.assignedTo ?? adminId,
        resolvedAt: status === 'RESOLVED' || status === 'CLOSED' ? new Date() : null,
      },
    });

    await this.auditService.log({
      actorId: adminId,
      action: 'SUPPORT_TICKET_STATUS_UPDATED',
      entityType: 'SUPPORT_TICKET',
      entityId: ticketId,
      beforeState: { status: existing.status },
      afterState: { status: updated.status },
    });

    await this.notificationsService.sendInApp({
      userId: existing.reporterId,
      category: 'SUPPORT',
      title: `Ticket ${existing.ticketCode} Updated`,
      body: `Your support ticket status is now ${status}.`,
      actionUrl: '/farmer',
    });

    return updated;
  }
}

@ApiTags('Support Tickets')
@ApiBearerAuth()
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @RequirePermissions('tickets:create')
  @Post()
  create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createTicketSchema)) body: CreateTicketInput,
  ) {
    return this.ticketsService.createTicket(user.userId, body);
  }

  @RequirePermissions('tickets:read')
  @Get()
  list(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.ticketsService.listTickets(user);
  }

  @RequirePermissions('tickets:resolve')
  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateTicketStatusSchema))
    body: { status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' },
  ) {
    return this.ticketsService.updateTicketStatus(user.userId, id, body.status);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [TicketsController],
  providers: [TicketsService],
  exports: [TicketsService],
})
export class TicketsModule {}
