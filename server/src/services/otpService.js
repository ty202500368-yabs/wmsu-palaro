import crypto from 'node:crypto';
import { z } from 'zod';

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_REGEX = /^\d{6}$/;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(150),
});

export const verifyResetOtpSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').max(150),
  otp: z.string().trim().regex(OTP_REGEX, 'OTP must be a 6-digit numeric code'),
});

export const resetPasswordWithOtpSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address').max(150),
    otp: z.string().trim().regex(OTP_REGEX, 'OTP must be a 6-digit numeric code'),
    new_password: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(100, 'New password must be at most 100 characters'),
    confirm_password: z.string().min(1, 'Please confirm your new password').max(100),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'New password and confirmation do not match',
    path: ['confirm_password'],
  });

export function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(userId, otp, secret) {
  return crypto
    .createHmac('sha256', String(secret))
    .update(`${userId}:${String(otp).trim()}`)
    .digest('hex');
}

export function verifyOtpHash(userId, otp, storedHash, secret) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const candidate = hashOtp(userId, otp, secret);
  const candidateBuf = Buffer.from(candidate, 'hex');
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidateBuf.length === 0 || candidateBuf.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(candidateBuf, storedBuf);
}
