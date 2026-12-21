import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { LocaleCode } from '@prisma/client';
import { consentSchema, updateMeSchema } from '@rythumithra/validators';
import type { Request } from 'express';
import { z } from 'zod';
import { PrismaService } from '../../common/database/prisma.service';
import { AuthenticatedPrincipal, CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';
import { AuthenticationModule, AuthenticationService } from '../authentication/authentication.module';

const enablePortalSchema = z.object({
  portal: z.enum(['FARMER', 'PROVIDER']),
});

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthenticationService,
    private readonly auditService: AuditService,
  ) {}

  async getMe(userId: string) {
    return this.authService.buildUserDto(userId);
  }

  async updateMe(
    userId: string,
    input: { fullName?: string; preferredLocale?: 'en' | 'te' | 'hi'; avatarKey?: string | null },
  ) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.preferredLocale !== undefined
          ? { preferredLocale: input.preferredLocale as LocaleCode }
          : {}),
        ...(input.avatarKey !== undefined ? { avatarKey: input.avatarKey } : {}),
      },
    });
    return this.authService.buildUserDto(userId);
  }

  async recordConsent(
    userId: string,
    input: { consentType: string; policyVersion: string; locale: 'en' | 'te' | 'hi'; granted: boolean },
    ipAddress?: string,
  ) {
    return this.prisma.userConsent.create({
      data: {
        userId,
        consentType: input.consentType,
        policyVersion: input.policyVersion,
        locale: input.locale as LocaleCode,
        granted: input.granted,
        ipAddress: ipAddress ?? null,
      },
    });
  }

  async enablePortalRole(userId: string, portal: 'FARMER' | 'PROVIDER') {
    const role = await this.prisma.role.findUnique({ where: { code: portal } });
    if (!role) {
      throw new BadRequestException(`Role ${portal} not found`);
    }

    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId: role.id } },
      update: {},
      create: { userId, roleId: role.id },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'USER_PORTAL_ENABLED',
      entityType: 'USER',
      entityId: userId,
      afterState: { portal },
    });

    return this.authService.buildUserDto(userId);
  }
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.usersService.getMe(user.userId);
  }

  @Patch('me')
  updateMe(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(updateMeSchema))
    body: { fullName?: string; preferredLocale?: 'en' | 'te' | 'hi'; avatarKey?: string | null },
  ) {
    return this.usersService.updateMe(user.userId, body);
  }

  @Post('me/consents')
  recordConsent(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(consentSchema))
    body: { consentType: string; policyVersion: string; locale: 'en' | 'te' | 'hi'; granted: boolean },
    @Req() req: Request,
  ) {
    return this.usersService.recordConsent(user.userId, body, req.ip);
  }

  @Post('me/enable-portal')
  enablePortal(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(enablePortalSchema)) body: { portal: 'FARMER' | 'PROVIDER' },
  ) {
    return this.usersService.enablePortalRole(user.userId, body.portal);
  }
}

@Module({
  imports: [AuthenticationModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
