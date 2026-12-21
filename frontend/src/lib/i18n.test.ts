import { describe, expect, it } from 'vitest';
import { getTranslations } from '@rythumithra/i18n';
import {
  farmerProfileSchema,
  kycDecisionSchema,
  otpRequestSchema,
} from '@rythumithra/validators';

describe('Shared i18n and Validators', () => {
  it('provides English, Telugu, and Hindi translations', () => {
    expect(getTranslations('en').brand.name).toBe('RythuMithra');
    expect(getTranslations('te').brand.name).toBe('రైతుమిత్ర');
    expect(getTranslations('hi').brand.name).toBe('रैतुमित्र');
  });

  it('validates Indian mobile numbers and rejects invalid ones', () => {
    expect(otpRequestSchema.safeParse({ phone: '9876543210' }).success).toBe(true);
    expect(otpRequestSchema.safeParse({ phone: '12345' }).success).toBe(false);
  });

  it('requires rejection reason when rejecting KYC', () => {
    expect(kycDecisionSchema.safeParse({ decision: 'REJECTED' }).success).toBe(false);
    expect(
      kycDecisionSchema.safeParse({
        decision: 'REJECTED',
        rejectionReason: 'Document image is unreadable',
      }).success,
    ).toBe(true);
  });

  it('validates farmer profile fields', () => {
    const valid = farmerProfileSchema.safeParse({
      village: 'Shankarpally',
      mandal: 'Shankarpally',
      district: 'Rangareddy',
      state: 'Telangana',
      pincode: '501203',
      totalLandAcres: 4.5,
      farmingExperienceYrs: 10,
      primaryCrops: ['Paddy'],
    });
    expect(valid.success).toBe(true);
  });
});
