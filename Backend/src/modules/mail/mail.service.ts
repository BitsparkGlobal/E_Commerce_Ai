import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { EmailTemplateService, type EmailTemplateKey } from './email-template.service';

export interface SendMailOptions {
  to: string;
  template: EmailTemplateKey;
  data: Record<string, string | number>;
  idempotencyKey?: string;
}

@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  private readonly fromHeader: string;
  private readonly appUrl: string;
  private readonly provider: string;
  private readonly recentKeys = new Set<string>();

  constructor(
    private readonly configService: ConfigService,
    private readonly templates: EmailTemplateService,
  ) {
    this.provider = this.configService.get<string>('MAIL_PROVIDER', 'mailpit');
    const fromName = this.configService.get<string>('MAIL_FROM_NAME', 'FORME');
    const fromAddress = this.configService.get<string>('MAIL_FROM_ADDRESS', 'no-reply@forme.local');
    this.fromHeader = `"${fromName}" <${fromAddress}>`;
    this.appUrl = this.configService.get<string>('APP_URL', 'http://localhost:3000');

    const host = this.configService.get<string>('SMTP_HOST', '127.0.0.1');
    const port = this.configService.get<number>('SMTP_PORT', 1025);
    const secure = this.configService.get<boolean>('SMTP_SECURE', false);
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASSWORD');

    const hasAuth = Boolean(user && pass);
    if (this.provider === 'hostinger' && !hasAuth) {
      this.logger.warn(
        'MAIL_PROVIDER=hostinger configured without SMTP_USER/SMTP_PASSWORD; emails will be logged safely without live delivery.',
      );
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure && port === 587,
      auth: hasAuth ? { user, pass } : undefined,
      tls: {
        rejectUnauthorized: this.provider === 'hostinger',
      },
    });
  }

  async onModuleInit() {
    if (!this.transporter) return;
    try {
      await this.transporter.verify();
      this.logger.log(`SMTP transport (${this.provider}) verified`);
    } catch (error) {
      this.logger.warn(
        `SMTP transport (${this.provider}) not reachable at startup: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async send(
    options: SendMailOptions,
  ): Promise<{ delivered: boolean; messageId?: string; skipped?: boolean }> {
    if (options.idempotencyKey && this.recentKeys.has(options.idempotencyKey)) {
      return { delivered: false, skipped: true };
    }
    if (options.idempotencyKey) {
      this.recentKeys.add(options.idempotencyKey);
      setTimeout(() => this.recentKeys.delete(options.idempotencyKey!), 60_000).unref();
    }

    const rendered = this.templates.render(options.template, options.data, this.appUrl);

    if (!this.transporter) {
      this.logger.warn(
        `[Mail fallback] Skipped live SMTP send (${options.template}) to ${options.to} (provider=${this.provider})`,
      );
      return { delivered: false };
    }

    try {
      const info = await this.transporter.sendMail({
        from: this.fromHeader,
        to: options.to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
      this.logger.log(`Sent email (${options.template}) to ${options.to} [${info.messageId}]`);
      return { delivered: true, messageId: info.messageId };
    } catch (error) {
      this.logger.error(
        `Failed to send email (${options.template}) to ${options.to}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { delivered: false };
    }
  }
}
