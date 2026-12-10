import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OTP_REGEX,
  forgotPasswordSchema,
  generateNumericOtp,
  hashOtp,
  resetPasswordWithOtpSchema,
  verifyOtpHash,
  verifyResetOtpSchema,
} from '../src/services/otpService.js';

describe('otpService', () => {
  it('generates 6-digit numeric OTPs', () => {
    for (let i = 0; i < 10; i += 1) {
      const otp = generateNumericOtp();
      assert.match(otp, OTP_REGEX);
      assert.equal(otp.length, 6);
    }
  });

  it('hashes and verifies OTPs scoped to userId and secret', () => {
    const secret = 'test-jwt-secret';
    const otp = '482913';
    const storedHash = hashOtp(42, otp, secret);

    assert.equal(verifyOtpHash(42, otp, storedHash, secret), true);
    assert.equal(verifyOtpHash(42, '000000', storedHash, secret), false);
    assert.equal(verifyOtpHash(99, otp, storedHash, secret), false);
    assert.equal(verifyOtpHash(42, otp, storedHash, 'wrong-secret'), false);
    assert.equal(verifyOtpHash(42, otp, 'not-hex', secret), false);
  });

  it('validates forgot-password, verify-otp, and reset-password schemas', () => {
    assert.equal(forgotPasswordSchema.parse({ email: ' student@wmsu.edu.ph ' }).email, 'student@wmsu.edu.ph');
    assert.throws(() => forgotPasswordSchema.parse({ email: 'not-an-email' }));

    assert.equal(verifyResetOtpSchema.parse({ email: 'a@wmsu.edu.ph', otp: '123456' }).otp, '123456');
    assert.throws(() => verifyResetOtpSchema.parse({ email: 'a@wmsu.edu.ph', otp: '12ab56' }));

    const parsed = resetPasswordWithOtpSchema.parse({
      email: 'a@wmsu.edu.ph',
      otp: '654321',
      new_password: 'newpassword1',
      confirm_password: 'newpassword1',
    });
    assert.equal(parsed.new_password, 'newpassword1');

    assert.throws(() =>
      resetPasswordWithOtpSchema.parse({
        email: 'a@wmsu.edu.ph',
        otp: '654321',
        new_password: 'newpassword1',
        confirm_password: 'differentpassword',
      })
    );
  });
});
