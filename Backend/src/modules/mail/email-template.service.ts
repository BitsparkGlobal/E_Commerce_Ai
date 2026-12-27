import { Injectable } from '@nestjs/common';

export type EmailTemplateKey =
  | 'welcome'
  | 'email-verification-otp'
  | 'password-recovery-otp'
  | 'email-verified'
  | 'password-changed'
  | 'new-device-login'
  | 'suspicious-login'
  | 'account-locked'
  | 'two-factor-enabled'
  | 'session-revoked';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

@Injectable()
export class EmailTemplateService {
  private layout(title: string, bodyHtml: string, appUrl: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#F5F4F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#101010;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E5E5E5;">
          <tr>
            <td style="padding:32px 36px 20px;border-bottom:1px solid #ECECEC;">
              <span style="font-size:20px;font-weight:900;letter-spacing:0.18em;color:#101010;">FORME</span>
              <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#FF7900;margin-left:6px;vertical-align:middle;"></span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 36px;font-size:15px;line-height:1.65;color:#101010;">
              <h1 style="margin:0 0 16px;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#101010;">${title}</h1>
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 36px 28px;border-top:1px solid #ECECEC;font-size:12px;line-height:1.5;color:#717171;">
              If you did not initiate this request, you can safely ignore this email or contact <a href="mailto:support@forme.local" style="color:#101010;text-decoration:underline;">support@forme.local</a>.<br />
              &copy; ${new Date().getFullYear()} FORME. All rights reserved. &middot; <a href="${appUrl}" style="color:#717171;">Visit Store</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  private otpBlock(otp: string, expiresMinutes: number): string {
    return `<div style="margin:24px 0;padding:20px;background:#D9D5E7;border-left:4px solid #FF7900;text-align:center;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#101010;margin-bottom:8px;">Verification Code</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#101010;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;">${otp}</div>
      <div style="font-size:12px;color:#525252;margin-top:8px;">Expires in ${expiresMinutes} minutes &middot; Single use only</div>
    </div>`;
  }

  render(template: EmailTemplateKey, data: Record<string, string | number>, appUrl: string): RenderedEmail {
    const name = String(data.name ?? 'there');
    const otp = String(data.otp ?? '');
    const expires = Number(data.expiresMinutes ?? 5);
    const device = String(data.device ?? 'Unknown device');
    const ip = String(data.ipAddress ?? 'Unknown IP');
    const timestamp = String(data.timestamp ?? new Date().toUTCString());

    switch (template) {
      case 'welcome':
        return {
          subject: 'Welcome to FORME',
          html: this.layout(
            `Welcome, ${name}.`,
            `<p style="margin:0 0 16px;color:#404040;">Your FORME account has been created. Verify your email address to unlock full access to your orders, saved pieces, and account security settings.</p>
             <p style="margin:24px 0;"><a href="${appUrl}/login" style="display:inline-block;padding:12px 24px;background:#101010;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Sign in to FORME &rarr;</a></p>`,
            appUrl,
          ),
          text: `Welcome to FORME, ${name}. Sign in at ${appUrl}/login`,
        };

      case 'email-verification-otp':
        return {
          subject: `${otp} is your FORME verification code`,
          html: this.layout(
            'Verify your email address',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, enter the code below to verify your email address and activate your FORME account.</p>
             ${this.otpBlock(otp, expires)}
             <p style="margin:0;color:#717171;font-size:13px;">Never share this code with anyone. FORME staff will never ask for it.</p>`,
            appUrl,
          ),
          text: `Hello ${name}, your FORME email verification code is ${otp}. It expires in ${expires} minutes.`,
        };

      case 'password-recovery-otp':
        return {
          subject: `${otp} is your FORME password reset code`,
          html: this.layout(
            'Reset your password',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, use the code below to verify your password reset request.</p>
             ${this.otpBlock(otp, expires)}
             <p style="margin:0;color:#717171;font-size:13px;">If you did not request a password reset, your account remains secure and no changes were made.</p>`,
            appUrl,
          ),
          text: `Your FORME password recovery code is ${otp}. It expires in ${expires} minutes.`,
        };

      case 'email-verified':
        return {
          subject: 'Email verified — FORME',
          html: this.layout(
            'Your email is verified',
            `<p style="margin:0 0 16px;color:#404040;">Hello ${name}, thank you for verifying your email address. Your account is now active.</p>
             <p style="margin:24px 0;"><a href="${appUrl}/login" style="display:inline-block;padding:12px 24px;background:#101010;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Continue to FORME &rarr;</a></p>`,
            appUrl,
          ),
          text: `Hello ${name}, your FORME email is verified and your account is active.`,
        };

      case 'password-changed':
        return {
          subject: 'Your FORME password was changed',
          html: this.layout(
            'Password updated',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, your password was changed on ${timestamp}.</p>
             <p style="margin:0 0 12px;color:#404040;">For your security, all other active sessions have been signed out.</p>
             <p style="margin:0;color:#DC2626;font-size:13px;">If this wasn't you, reset your password immediately and contact support.</p>`,
            appUrl,
          ),
          text: `Hello ${name}, your FORME password was changed on ${timestamp}. Other sessions were signed out.`,
        };

      case 'new-device-login':
        return {
          subject: 'New device sign-in — FORME',
          html: this.layout(
            'New sign-in detected',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, we noticed a new sign-in to your FORME account:</p>
             <div style="margin:16px 0;padding:16px;background:#F5F5F5;border-left:3px solid #101010;font-size:13px;color:#404040;">
               <strong>Device:</strong> ${device}<br />
               <strong>IP Address:</strong> ${ip}<br />
               <strong>Time (UTC):</strong> ${timestamp}
             </div>
             <p style="margin:0;color:#717171;font-size:13px;">If this wasn't you, revoke this session immediately in Account Security.</p>`,
            appUrl,
          ),
          text: `New FORME login detected: ${device} from ${ip} at ${timestamp}.`,
        };

      case 'suspicious-login':
        return {
          subject: 'Security alert: suspicious sign-in attempt — FORME',
          html: this.layout(
            'Suspicious activity detected',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, multiple failed sign-in attempts or unusual activity occurred on your account from ${ip} at ${timestamp}.</p>
             <p style="margin:0;color:#404040;">Consider changing your password and enabling two-factor authentication.</p>`,
            appUrl,
          ),
          text: `Security alert for FORME: suspicious login activity from ${ip} at ${timestamp}.`,
        };

      case 'account-locked':
        return {
          subject: 'Your FORME account has been temporarily locked',
          html: this.layout(
            'Account temporarily locked',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, due to repeated failed sign-in attempts, your account has been temporarily locked for your protection.</p>
             <p style="margin:0;color:#717171;font-size:13px;">You can try again shortly or use Forgot Password to recover access.</p>`,
            appUrl,
          ),
          text: `Your FORME account was temporarily locked due to repeated failed login attempts.`,
        };

      case 'two-factor-enabled':
        return {
          subject: 'Two-factor authentication enabled — FORME',
          html: this.layout(
            'Two-factor authentication is on',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, authenticator-based two-factor authentication has been enabled on your account.</p>
             <p style="margin:0;color:#717171;font-size:13px;">Store your one-time recovery codes in a safe place in case you lose access to your authenticator app.</p>`,
            appUrl,
          ),
          text: `Hello ${name}, two-factor authentication has been enabled on your FORME account.`,
        };

      case 'session-revoked':
        return {
          subject: 'Session signed out — FORME',
          html: this.layout(
            'A session was revoked',
            `<p style="margin:0 0 12px;color:#404040;">Hello ${name}, an active session (${device}) was signed out on ${timestamp}.</p>
             <p style="margin:0;color:#717171;font-size:13px;">If you did not perform this action, change your password right away.</p>`,
            appUrl,
          ),
          text: `Hello ${name}, session (${device}) was revoked on ${timestamp}.`,
        };
    }
  }
}
