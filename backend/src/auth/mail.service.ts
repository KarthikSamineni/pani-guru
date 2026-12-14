import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/**
 * Sends password-reset emails through Resend's HTTP API when RESEND_API_KEY
 * and MAIL_FROM are configured. Otherwise the link is logged (development).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  async sendPasswordReset(to: string, resetUrl: string): Promise<void> {
    const apiKey = this.config.get('RESEND_API_KEY', { infer: true });
    const from = this.config.get('MAIL_FROM', { infer: true });
    if (!apiKey || !from) {
      if (this.config.get('NODE_ENV', { infer: true }) === 'production') {
        this.logger.warn('Password reset requested but email is not configured (RESEND_API_KEY/MAIL_FROM).');
      } else {
        this.logger.log(`Password reset link for ${to}: ${resetUrl}`);
      }
      return;
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to,
          subject: 'Reset your Pani Guru password',
          text: `Use this link to reset your password. It expires in 30 minutes.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        }),
      });
      if (!res.ok) this.logger.error(`Resend responded ${res.status}`);
    } catch (err) {
      this.logger.error('Failed to send password reset email', err instanceof Error ? err.stack : String(err));
    }
  }
}
