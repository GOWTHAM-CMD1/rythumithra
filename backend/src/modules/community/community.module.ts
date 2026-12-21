import {
  Body,
  ConflictException,
  Controller,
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
  createAssistanceAppSchema,
  createCommunityCommentSchema,
  createCommunityPostSchema,
  createEmergencySosSchema,
  createWasteRequestSchema,
  decideAssistanceSchema,
  type CreateAssistanceAppInput,
  type CreateCommunityPostInput,
  type CreateEmergencySosInput,
  type CreateWasteRequestInput,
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

const rsvpMeetingSchema = z.object({
  feedback: z.string().trim().max(400).optional(),
});

@Injectable()
export class CommunityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listSchemes(state?: string) {
    return this.prisma.governmentScheme.findMany({
      where: state
        ? { OR: [{ state: { contains: state, mode: 'insensitive' } }, { state: 'All India' }] }
        : {},
      orderBy: { title: 'asc' },
    });
  }

  async listFinancialOffers() {
    return this.prisma.financialPartnerOffer.findMany({ orderBy: { offerType: 'asc' } });
  }

  async listAssistanceApps(principal: AuthenticatedPrincipal) {
    const canApprove = principal.permissions.includes('finance:approve');
    const rows = await this.prisma.assistanceApplication.findMany({
      where: canApprove ? {} : { userId: principal.userId },
      include: { user: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      ...r,
      applicantName: r.user.fullName,
    }));
  }

  async createAssistanceApp(userId: string, input: CreateAssistanceAppInput) {
    const applicationCode = `RM-FIN-${randomInt(100000, 999999)}`;
    const app = await this.prisma.assistanceApplication.create({
      data: {
        applicationCode,
        userId,
        appType: input.appType,
        title: input.title,
        requestedAmountPaise: Math.round(input.requestedAmountInr * 100),
        reason: input.reason,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'ASSISTANCE_APP_SUBMITTED',
      entityType: 'ASSISTANCE_APPLICATION',
      entityId: app.id,
      afterState: { applicationCode, appType: input.appType },
    });

    return app;
  }

  async decideAssistanceApp(
    adminId: string,
    appId: string,
    status: 'APPROVED' | 'REJECTED',
  ) {
    const existing = await this.prisma.assistanceApplication.findUnique({ where: { id: appId } });
    if (!existing) throw new NotFoundException('Application not found');

    const updated = await this.prisma.assistanceApplication.update({
      where: { id: appId },
      data: { status, reviewedBy: adminId },
    });

    await this.auditService.log({
      actorId: adminId,
      action: `ASSISTANCE_APP_${status}`,
      entityType: 'ASSISTANCE_APPLICATION',
      entityId: appId,
      beforeState: { status: existing.status },
      afterState: { status },
    });

    await this.notificationsService.sendInApp({
      userId: existing.userId,
      category: 'FINANCE',
      title: `Application ${existing.applicationCode} ${status}`,
      body: `Your ${existing.appType} request (${existing.title}) has been ${status.toLowerCase()}.`,
      actionUrl: '/community?tab=finance',
    });

    return updated;
  }

  async listMeetings(userId: string) {
    const rows = await this.prisma.villageMeeting.findMany({
      include: {
        registrations: { select: { userId: true } },
        _count: { select: { registrations: true } },
      },
      orderBy: { meetingDate: 'asc' },
    });
    return rows.map((m) => ({
      id: m.id,
      title: m.title,
      village: m.village,
      district: m.district,
      meetingDate: m.meetingDate,
      villageRepName: m.villageRepName,
      agenda: m.agenda,
      registrationsCount: m._count.registrations,
      isRegistered: m.registrations.some((r) => r.userId === userId),
    }));
  }

  async registerMeeting(userId: string, meetingId: string, feedback?: string) {
    const meeting = await this.prisma.villageMeeting.findUnique({ where: { id: meetingId } });
    if (!meeting) throw new NotFoundException('Village meeting not found');

    const existing = await this.prisma.meetingRegistration.findUnique({
      where: { meetingId_userId: { meetingId, userId } },
    });
    if (existing) throw new ConflictException('Already registered for this village meeting');

    return this.prisma.meetingRegistration.create({
      data: { meetingId, userId, feedback: feedback ?? null },
    });
  }

  async listPosts(includeHidden = false) {
    const posts = await this.prisma.communityPost.findMany({
      where: includeHidden ? {} : { isHidden: false },
      include: {
        author: { select: { fullName: true } },
        comments: {
          include: { author: { select: { fullName: true } } },
          orderBy: { createdAt: 'asc' },
        },
        _count: { select: { comments: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    return posts.map((p) => ({
      id: p.id,
      authorName: p.author.fullName,
      category: p.category,
      title: p.title,
      body: p.body,
      villageGroup: p.villageGroup,
      reportsCount: p.reportsCount,
      isHidden: p.isHidden,
      commentsCount: p._count.comments,
      comments: p.comments.map((c) => ({
        id: c.id,
        authorName: c.author.fullName,
        body: c.body,
        createdAt: c.createdAt,
      })),
      createdAt: p.createdAt,
    }));
  }

  async createPost(userId: string, input: CreateCommunityPostInput) {
    return this.prisma.communityPost.create({
      data: {
        authorId: userId,
        category: input.category,
        title: input.title,
        body: input.body,
        villageGroup: input.villageGroup,
      },
    });
  }

  async addComment(userId: string, postId: string, body: string) {
    const post = await this.prisma.communityPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    return this.prisma.communityComment.create({
      data: { postId, authorId: userId, body },
    });
  }

  async reportPost(userId: string, postId: string) {
    const post = await this.prisma.communityPost.update({
      where: { id: postId },
      data: { reportsCount: { increment: 1 } },
    });
    await this.auditService.log({
      actorId: userId,
      action: 'COMMUNITY_POST_REPORTED',
      entityType: 'COMMUNITY_POST',
      entityId: postId,
      afterState: { reportsCount: post.reportsCount },
    });
    return post;
  }

  async toggleHidePost(adminId: string, postId: string, hide: boolean) {
    const updated = await this.prisma.communityPost.update({
      where: { id: postId },
      data: { isHidden: hide },
    });
    await this.auditService.log({
      actorId: adminId,
      action: hide ? 'COMMUNITY_POST_HIDDEN' : 'COMMUNITY_POST_RESTORED',
      entityType: 'COMMUNITY_POST',
      entityId: postId,
    });
    return updated;
  }

  async listLearningResources(locale?: string) {
    return this.prisma.learningResource.findMany({
      where: locale ? { locale: locale as 'en' | 'te' | 'hi' } : {},
      orderBy: { title: 'asc' },
    });
  }

  async listWasteRequests(userId: string) {
    return this.prisma.wasteRecyclingRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createWasteRequest(userId: string, input: CreateWasteRequestInput) {
    const requestCode = `RM-WST-${randomInt(100000, 999999)}`;
    return this.prisma.wasteRecyclingRequest.create({
      data: {
        requestCode,
        userId,
        residueType: input.residueType,
        estimatedTons: input.estimatedTons,
        servicePreference: input.servicePreference,
        district: input.district,
      },
    });
  }

  async listEmergencyRequests(principal: AuthenticatedPrincipal) {
    const canManage = principal.permissions.includes('emergency:manage');
    const rows = await this.prisma.emergencyRequest.findMany({
      where: canManage ? {} : { farmerId: principal.userId },
      include: { farmer: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((e) => ({
      ...e,
      farmerName: e.farmer.fullName,
    }));
  }

  async createEmergencySos(farmerId: string, input: CreateEmergencySosInput) {
    const sosCode = `RM-SOS-${randomInt(100000, 999999)}`;
    const req = await this.prisma.emergencyRequest.create({
      data: {
        sosCode,
        farmerId,
        emergencyType: input.emergencyType,
        district: input.district,
        description: input.description,
      },
    });

    await this.auditService.log({
      actorId: farmerId,
      action: 'EMERGENCY_SOS_CREATED',
      entityType: 'EMERGENCY_REQUEST',
      entityId: req.id,
      afterState: { sosCode, emergencyType: input.emergencyType, district: input.district },
    });

    // Notify admin staff
    const admins = await this.prisma.adminStaffProfile.findMany({ select: { userId: true } });
    for (const adm of admins) {
      await this.notificationsService.sendInApp({
        userId: adm.userId,
        category: 'EMERGENCY',
        title: `URGENT ${sosCode}: ${input.emergencyType}`,
        body: `${input.district} — ${input.description.slice(0, 140)}`,
        actionUrl: '/admin',
      });
    }

    return req;
  }

  async resolveEmergencySos(adminId: string, id: string) {
    return this.prisma.emergencyRequest.update({
      where: { id },
      data: { status: 'RESOLVED' },
    });
  }
}

@ApiTags('Schemes, Finance, Community, Learning & Emergency')
@ApiBearerAuth()
@Controller('community')
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @RequirePermissions('schemes:read')
  @Get('schemes')
  schemes(@Query('state') state?: string) {
    return this.communityService.listSchemes(state);
  }

  @RequirePermissions('schemes:read')
  @Get('financial-offers')
  offers() {
    return this.communityService.listFinancialOffers();
  }

  @RequirePermissions('schemes:read')
  @Get('assistance-apps')
  listApps(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.communityService.listAssistanceApps(user);
  }

  @RequirePermissions('finance:apply')
  @Post('assistance-apps')
  createApp(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createAssistanceAppSchema)) body: CreateAssistanceAppInput,
  ) {
    return this.communityService.createAssistanceApp(user.userId, body);
  }

  @RequirePermissions('finance:approve')
  @Patch('assistance-apps/:id/decision')
  decideApp(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(decideAssistanceSchema))
    body: { status: 'APPROVED' | 'REJECTED' },
  ) {
    return this.communityService.decideAssistanceApp(user.userId, id, body.status);
  }

  @RequirePermissions('schemes:read')
  @Get('meetings')
  meetings(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.communityService.listMeetings(user.userId);
  }

  @RequirePermissions('community:participate')
  @Post('meetings/:id/register')
  registerMeeting(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rsvpMeetingSchema)) body: { feedback?: string },
  ) {
    return this.communityService.registerMeeting(user.userId, id, body.feedback);
  }

  @RequirePermissions('schemes:read')
  @Get('posts')
  posts(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.communityService.listPosts(user.permissions.includes('community:moderate'));
  }

  @RequirePermissions('community:participate')
  @Post('posts')
  createPost(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createCommunityPostSchema)) body: CreateCommunityPostInput,
  ) {
    return this.communityService.createPost(user.userId, body);
  }

  @RequirePermissions('community:participate')
  @Post('posts/:id/comments')
  addComment(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createCommunityCommentSchema)) body: { body: string },
  ) {
    return this.communityService.addComment(user.userId, id, body.body);
  }

  @RequirePermissions('community:participate')
  @Post('posts/:id/report')
  reportPost(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.communityService.reportPost(user.userId, id);
  }

  @RequirePermissions('community:moderate')
  @Patch('posts/:id/moderate')
  moderatePost(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Param('id') id: string,
    @Body() body: { hide?: boolean },
  ) {
    return this.communityService.toggleHidePost(user.userId, id, Boolean(body?.hide));
  }

  @RequirePermissions('schemes:read')
  @Get('learning')
  learning(@Query('locale') locale?: string) {
    return this.communityService.listLearningResources(locale);
  }

  @RequirePermissions('community:participate')
  @Get('waste-requests')
  wasteRequests(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.communityService.listWasteRequests(user.userId);
  }

  @RequirePermissions('community:participate')
  @Post('waste-requests')
  createWasteRequest(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createWasteRequestSchema)) body: CreateWasteRequestInput,
  ) {
    return this.communityService.createWasteRequest(user.userId, body);
  }

  @RequirePermissions('schemes:read')
  @Get('emergency')
  listEmergency(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.communityService.listEmergencyRequests(user);
  }

  @RequirePermissions('emergency:create')
  @Post('emergency')
  createEmergency(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createEmergencySosSchema)) body: CreateEmergencySosInput,
  ) {
    return this.communityService.createEmergencySos(user.userId, body);
  }

  @RequirePermissions('emergency:manage')
  @Patch('emergency/:id/resolve')
  resolveEmergency(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.communityService.resolveEmergencySos(user.userId, id);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [CommunityController],
  providers: [CommunityService],
})
export class CommunityModule {}
