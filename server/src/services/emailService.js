const nodemailer = require('nodemailer');
const env = require('../config/env');

let cachedTransporter = null;

function getTransporter() {
  if (!env.gmailUser || !env.gmailAppPassword) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: env.gmailUser,
        pass: env.gmailAppPassword,
      },
    });
  }
  return cachedTransporter;
}

async function sendVerificationEmail({ to, name, token }) {
  const verifyUrl = `${env.clientOrigin.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(
    token
  )}`;

  // Never send real emails during automated tests
  if (env.nodeEnv === 'test') {
    return { skipped: true, verifyUrl };
  }

  const transporter = getTransporter();
  if (!transporter) {
    console.warn(`[emailService] Gmail SMTP not configured. Verification link for ${to}: ${verifyUrl}`);
    return { skipped: true, verifyUrl };
  }

  const safeName = (name || 'there').replace(/[<>&"']/g, '');

  await transporter.sendMail({
    from: env.emailFrom,
    to,
    subject: 'Verify your BugBack email address',
    text: `Hi ${safeName},\n\nClick the link below to verify your BugBack account (expires in 1 hour):\n\n${verifyUrl}\n\nIf you did not create this account, you can ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#050608;color:#f2f4f8;padding:32px;border-radius:12px;max-width:520px;margin:0 auto;">
        <h2 style="margin:0 0 12px;font-size:22px;color:#ffffff;">Verify your email</h2>
        <p style="margin:0 0 20px;color:#aab3c5;font-size:15px;line-height:1.5;">
          Hi ${safeName}, click below to confirm your email and activate your BugBack account. This link expires in <strong>1 hour</strong> and can only be used once.
        </p>
        <a href="${verifyUrl}" style="display:inline-block;background:#00a6e6;color:#04070d;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;font-size:14px;">
          Verify email address
        </a>
        <p style="margin:24px 0 0;color:#727d93;font-size:12px;line-height:1.5;">
          Or copy this link:<br/>
          <a href="${verifyUrl}" style="color:#00a6e6;word-break:break-all;">${verifyUrl}</a>
        </p>
      </div>
    `,
  });

  return { sent: true };
}

module.exports = { sendVerificationEmail };
