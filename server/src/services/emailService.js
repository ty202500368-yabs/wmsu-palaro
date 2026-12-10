import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

function getEmailProviderConfig() {
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || '';
  const smtpUser = process.env.SMTP_USER?.trim() || '';
  const smtpPass = process.env.SMTP_PASS?.trim() || '';
  const smtpHost =
    process.env.SMTP_HOST?.trim() ||
    (smtpUser.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;
  const fromAddress =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    (smtpUser ? `WMSU Palaro <${smtpUser}>` : 'WMSU Palaro <onboarding@resend.dev>');

  return {
    resendApiKey,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    fromAddress,
  };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Sends a 6-digit password reset OTP email via Resend API or SMTP (nodemailer).
 * In local non-production without credentials configured, logs the OTP to console.
 */
export async function sendPasswordResetOtpEmail({ to, fullName, otp, expiresMinutes = 10 }) {
  const cfg = getEmailProviderConfig();
  const safeName = fullName || 'WMSU Palaro User';
  const subject = 'WMSU Palaro — Password Reset Verification Code';
  const text = [
    `Hello ${safeName},`,
    '',
    `Your WMSU Palaro password reset code is: ${otp}`,
    `This code expires in ${expiresMinutes} minutes.`,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e7e5e4; border-radius: 12px; color: #0f172a;">
      <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #800020; margin-bottom: 6px;">
        WMSU Palaro
      </div>
      <h2 style="margin: 0 0 12px; font-size: 20px;">Password Reset Verification</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #475569;">
        Hello ${escapeHtml(safeName)}, use the 6-digit code below to reset your WMSU Palaro password:
      </p>
      <div style="font-family: monospace; font-size: 28px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 16px; background: #fdf2f4; border: 1px solid #fbe5e9; border-radius: 8px; color: #800020; margin-bottom: 16px;">
        ${escapeHtml(otp)}
      </div>
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        This code expires in ${expiresMinutes} minutes. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  `;

  if (cfg.resendApiKey) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.fromAddress,
        to: [to],
        subject,
        text,
        html,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const err = new Error(`Failed to send verification email${errBody ? `: ${errBody}` : ''}`);
      err.status = 502;
      throw err;
    }

    return { delivered: true, provider: 'resend' };
  }

  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpSecure,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass,
      },
    });

    await transporter.sendMail({
      from: cfg.fromAddress,
      to,
      subject,
      text,
      html,
    });

    return { delivered: true, provider: 'smtp' };
  }

  if (config.isProduction) {
    const err = new Error(
      'Email OTP delivery is not configured on the server yet. Please contact your College Admin or Super Admin to reset your password.'
    );
    err.status = 503;
    throw err;
  }

  console.log(`[DEV EMAIL OTP] To: ${to} | Code: ${otp} (expires in ${expiresMinutes}m)`);
  return { delivered: false, provider: 'dev_console' };
}
