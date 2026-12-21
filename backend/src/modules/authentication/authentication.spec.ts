import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  decryptPii,
  encryptPii,
  hashPassword,
  hmacOtp,
  sha256Hex,
  verifyOtpHmac,
  verifyPassword,
} from '../../common/crypto/crypto.util';
import { PermissionsGuard } from '../../common/guards/auth.guards';
import { AuthenticationService } from './authentication.module';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
process.env.JWT_ACCESS_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
process.env.OTP_HMAC_PEPPER = 'test_pepper_0123456789abcdef';
process.env.PII_ENCRYPTION_KEY = 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';

describe('Security & Crypto Utilities', () => {
  it('hashes and verifies passwords with scrypt timingSafeEqual', () => {
    const hash = hashPassword('RythuStrong@2026');
    expect(hash.startsWith('scrypt:')).toBe(true);
    expect(verifyPassword('RythuStrong@2026', hash)).toBe(true);
    expect(verifyPassword('WrongPassword', hash)).toBe(false);
  });

  it('verifies OTP HMACs and rejects wrong codes', () => {
    const pepper = process.env.OTP_HMAC_PEPPER!;
    const digest = hmacOtp('482910', pepper);
    expect(verifyOtpHmac('482910', digest, pepper)).toBe(true);
    expect(verifyOtpHmac('482911', digest, pepper)).toBe(false);
  });

  it('encrypts and decrypts PII with AES-256-GCM', () => {
    const key = process.env.PII_ENCRYPTION_KEY!;
    const cipher = encryptPii('36AABCU9603R1ZM', key);
    expect(cipher).not.toContain('36AABCU9603R1ZM');
    expect(decryptPii(cipher, key)).toBe('36AABCU9603R1ZM');
  });
});

describe('PermissionsGuard (RBAC Enforcement)', () => {
  it('denies access when required permission is missing', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false) // IS_PUBLIC_KEY
        .mockReturnValueOnce(['kyc:approve']), // PERMISSIONS_KEY
    } as unknown as Reflector;

    const guard = new PermissionsGuard(reflector);
    const mockCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { userId: 'u1', roles: ['ADMIN_SUPPORT'], permissions: ['tickets:read'] },
        }),
      }),
    } as never;

    expect(() => guard.canActivate(mockCtx)).toThrow(ForbiddenException);
  });

  it('allows access when all required permissions are present', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(['kyc:approve']),
    } as unknown as Reflector;

    const guard = new PermissionsGuard(reflector);
    const mockCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          user: { userId: 'u2', roles: ['ADMIN_MANAGER'], permissions: ['kyc:approve'] },
        }),
      }),
    } as never;

    expect(guard.canActivate(mockCtx)).toBe(true);
  });
});

describe('AuthenticationService Refresh Token Reuse Detection', () => {
  it('revokes entire token family when an already-revoked refresh token is replayed', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const mockPrisma = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'tok-1',
          userId: 'user-1',
          familyId: 'fam-1',
          tokenHash: sha256Hex('replayed-token'),
          revokedAt: new Date('2026-01-01T00:00:00Z'),
          expiresAt: new Date(Date.now() + 86400000),
          user: { status: 'ACTIVE' },
        }),
        updateMany,
      },
    } as never;

    const mockAudit = { log: jest.fn().mockResolvedValue(undefined) } as never;
    const service = new AuthenticationService(mockPrisma, new JwtService(), mockAudit);

    await expect(
      service.rotateRefreshToken('replayed-token', { ip: '127.0.0.1' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateMany).toHaveBeenCalledWith({
      where: { familyId: 'fam-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
