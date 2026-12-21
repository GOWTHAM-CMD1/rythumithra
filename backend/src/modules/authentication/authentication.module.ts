import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
  Controller,
  Post,
  Body,
  Req,
  Res,
  Module,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LocaleCode, OtpPurpose, UserStatus } from '@prisma/client';
import {
  emailLoginSchema,
  emailRegisterSchema,
  otpRequestSchema,
  otpVerifySchema,
  type EmailLoginInput,
  type EmailRegisterInput,
  type OtpRequestInput,
  type OtpVerifyInput,
} from '@rythumithra/validators';
import type { RoleCode } from '@rythumithra/types';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { getEnv } from '../../common/config/env.config';
import {
  generateNumericOtp,
  generateOpaqueToken,
  hashPassword,
  hmacOtp,
  sha256Hex,
  verifyOtpHmac,
  verifyPassword,
} from '../../common/crypto/crypto.util';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  Public,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';

const REFRESH_COOKIE_NAME = 'rm_refresh_token';

function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const tenDigits = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return `+91${tenDigits}`;
}

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
  ) {}

  async requestOtp(input: OtpRequestInput) {
    const phone = normalizeIndianPhone(input.phone);
    const windowStart = new Date(Date.now() - 15 * 60 * 1000);
    const recentCount = await this.prisma.otpVerification.count({
      where: {
        phone,
        createdAt: { gte: windowStart },
      },
    });

    if (recentCount >= 5) {
      throw new ForbiddenException('Too many OTP requests. Please wait 15 minutes.');
    }

    const env = getEnv();
    const otp = generateNumericOtp();
    const otpHash = hmacOtp(otp, env.OTP_HMAC_PEPPER);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otpVerification.create({
      data: {
        phone,
        otpHmac: otpHash,
        purpose: input.purpose as OtpPurpose,
        expiresAt,
      },
    });

    if (env.SMS_PROVIDER === 'console') {
      this.logger.log(`[DEV SMS] OTP for ${phone}: ${otp}`);
    }

    return {
      otpSent: true,
      phone,
      expiresInSeconds: 300,
      ...(env.NODE_ENV === 'development' && env.SMS_PROVIDER === 'console' ? { devOtp: otp } : {}),
    };
  }

  async verifyOtp(input: OtpVerifyInput, meta: { ip?: string; userAgent?: string }) {
    const phone = normalizeIndianPhone(input.phone);
    const env = getEnv();

    const record = await this.prisma.otpVerification.findFirst({
      where: {
        phone,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new UnauthorizedException('OTP expired or not found');
    }

    if (record.attempts >= 5) {
      throw new UnauthorizedException('Maximum OTP attempts exceeded. Request a new OTP.');
    }

    const valid = verifyOtpHmac(input.otp, record.otpHmac, env.OTP_HMAC_PEPPER);
    if (!valid) {
      await this.prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid OTP code');
    }

    await this.prisma.otpVerification.update({
      where: { id: record.id },
      data: { consumedAt: new Date() },
    });

    let user = await this.prisma.user.findUnique({ where: { phone } });
    let isNewUser = false;

    if (!user) {
      isNewUser = true;
      const roleCode = input.portalPreference === 'PROVIDER' ? 'PROVIDER' : 'FARMER';
      const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
      if (!role) {
        throw new BadRequestException(`Seed role ${roleCode} missing. Run database seed.`);
      }

      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            phone,
            fullName: input.fullName?.trim() || 'RythuMithra User',
            preferredLocale: (input.preferredLocale as LocaleCode) ?? LocaleCode.en,
            phoneVerifiedAt: new Date(),
          },
        });
        await tx.userRole.create({
          data: { userId: created.id, roleId: role.id },
        });
        if (input.dpdpConsentAccepted) {
          await tx.userConsent.create({
            data: {
              userId: created.id,
              consentType: 'DPDP_CORE',
              policyVersion: '2026.1',
              locale: created.preferredLocale,
              granted: true,
              ipAddress: meta.ip ?? null,
            },
          });
        }
        return created;
      });
    } else {
      if (user.status === UserStatus.SUSPENDED) {
        throw new ForbiddenException('Account suspended. Contact RythuMithra support.');
      }
      if (!user.phoneVerifiedAt) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { phoneVerifiedAt: new Date() },
        });
      }
    }

    const session = await this.issueSessionTokens(user.id, meta);
    await this.auditService.log({
      actorId: user.id,
      action: isNewUser ? 'USER_REGISTERED_OTP' : 'USER_LOGIN_OTP',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });

    return { ...session, isNewUser };
  }

  async registerWithEmail(input: EmailRegisterInput, meta: { ip?: string; userAgent?: string }) {
    const email = input.email.toLowerCase();
    const phone = input.phone ? normalizeIndianPhone(input.phone) : null;

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email }, ...(phone ? [{ phone }] : [])],
      },
    });
    if (existing) {
      throw new ConflictException('An account with this email or phone already exists');
    }

    const roleCode = input.portalRole === 'PROVIDER' ? 'PROVIDER' : 'FARMER';
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) {
      throw new BadRequestException(`Seed role ${roleCode} missing. Run database seed.`);
    }

    const passwordHash = hashPassword(input.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          phone,
          passwordHash,
          fullName: input.fullName,
          preferredLocale: input.preferredLocale as LocaleCode,
        },
      });
      await tx.userRole.create({
        data: { userId: created.id, roleId: role.id },
      });
      await tx.userConsent.create({
        data: {
          userId: created.id,
          consentType: 'DPDP_CORE',
          policyVersion: '2026.1',
          locale: created.preferredLocale,
          granted: true,
          ipAddress: meta.ip ?? null,
        },
      });
      return created;
    });

    const session = await this.issueSessionTokens(user.id, meta);
    await this.auditService.log({
      actorId: user.id,
      action: 'USER_REGISTERED_EMAIL',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });
    return session;
  }

  async loginWithEmail(input: EmailLoginInput, meta: { ip?: string; userAgent?: string }) {
    const email = input.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new ForbiddenException('Account suspended. Contact RythuMithra support.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException('Account temporarily locked due to failed login attempts.');
    }

    const valid = verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      const failedCount = user.failedLogins + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLogins: failedCount,
          lockedUntil: failedCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.failedLogins > 0 || user.lockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: null },
      });
    }

    const session = await this.issueSessionTokens(user.id, meta);
    await this.auditService.log({
      actorId: user.id,
      action: 'USER_LOGIN_EMAIL',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
    });
    return session;
  }

  async rotateRefreshToken(rawToken: string | undefined, meta: { ip?: string; userAgent?: string }) {
    if (!rawToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const tokenHash = sha256Hex(rawToken);
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (existing.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.auditService.log({
        actorId: existing.userId,
        action: 'SECURITY_TOKEN_REUSE_DETECTED',
        entityType: 'REFRESH_TOKEN_FAMILY',
        entityId: existing.familyId,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Refresh token reuse detected. Session revoked.');
    }

    if (existing.expiresAt <= new Date() || existing.user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Refresh token expired');
    }

    return this.issueSessionTokens(existing.userId, meta, {
      familyId: existing.familyId,
      parentTokenId: existing.id,
    });
  }

  async revokeRefreshToken(rawToken: string | undefined, userId?: string) {
    if (!rawToken) return;
    const tokenHash = sha256Hex(rawToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, ...(userId ? { userId } : {}), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async buildUserDto(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
        farmerProfile: { select: { id: true } },
        serviceProviderProfile: { select: { id: true } },
        adminStaffProfile: { select: { id: true } },
      },
    });
    if (!user) {
      throw new UnauthorizedException('User account not found');
    }

    const roles = user.roles.map((ur) => ur.role.code as RoleCode);
    const permSet = new Set<string>();
    for (const ur of user.roles) {
      for (const rp of ur.role.permissions) {
        permSet.add(rp.permission.code);
      }
    }

    return {
      id: user.id,
      phone: user.phone,
      email: user.email,
      fullName: user.fullName,
      preferredLocale: user.preferredLocale,
      avatarKey: user.avatarKey,
      status: user.status,
      roles,
      permissions: Array.from(permSet),
      hasFarmerProfile: Boolean(user.farmerProfile),
      hasProviderProfile: Boolean(user.serviceProviderProfile),
      hasAdminProfile: Boolean(user.adminStaffProfile),
    };
  }

  private async issueSessionTokens(
    userId: string,
    meta: { ip?: string; userAgent?: string },
    rotation?: { familyId: string; parentTokenId: string },
  ) {
    const env = getEnv();
    const userDto = await this.buildUserDto(userId);
    const rawRefreshToken = generateOpaqueToken();
    const tokenHash = sha256Hex(rawRefreshToken);
    const familyId = rotation?.familyId ?? randomUUID();
    const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      if (rotation?.parentTokenId) {
        await tx.refreshToken.update({
          where: { id: rotation.parentTokenId },
          data: { revokedAt: new Date() },
        });
      }
      await tx.refreshToken.create({
        data: {
          userId,
          familyId,
          tokenHash,
          parentTokenId: rotation?.parentTokenId ?? null,
          ipAddress: meta.ip ?? null,
          userAgent: meta.userAgent ?? null,
          expiresAt,
        },
      });
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: userDto.id,
        roles: userDto.roles,
        permissions: userDto.permissions,
        sid: familyId,
      },
      {
        secret: env.JWT_ACCESS_SECRET,
        expiresIn: env.JWT_ACCESS_EXPIRES_IN as `${number}${'s' | 'm' | 'h' | 'd'}`,
      },
    );

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      refreshExpiresAt: expiresAt,
      user: userDto,
    };
  }
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthenticationController {
  constructor(private readonly authService: AuthenticationService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('otp/request')
  requestOtp(@Body(new ZodValidationPipe(otpRequestSchema)) body: OtpRequestInput) {
    return this.authService.requestOtp(body);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('otp/verify')
  async verifyOtp(
    @Body(new ZodValidationPipe(otpVerifySchema)) body: OtpVerifyInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyOtp(body, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return {
      accessToken: result.accessToken,
      user: result.user,
      isNewUser: result.isNewUser,
    };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(emailRegisterSchema)) body: EmailRegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.registerWithEmail(body, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(emailLoginSchema)) body: EmailLoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.loginWithEmail(body, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await this.authService.rotateRefreshToken(rawCookie, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt);
    return { accessToken: result.accessToken, user: result.user };
  }

  @ApiBearerAuth()
  @Post('logout')
  async logout(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawCookie = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await this.authService.revokeRefreshToken(rawCookie, user.userId);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return { loggedOut: true };
  }

  private setRefreshCookie(res: Response, token: string, expiresAt: Date) {
    const isProd = getEnv().NODE_ENV === 'production';
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/api/v1/auth',
      expires: expiresAt,
    });
  }
}

@Module({
  controllers: [AuthenticationController],
  providers: [AuthenticationService],
  exports: [AuthenticationService],
})
export class AuthenticationModule {}
