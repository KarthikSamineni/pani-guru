import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac, randomBytes } from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import type { Env } from '../config/env.js';

export const ACCESS_COOKIE = 'pg_at';
export const REFRESH_COOKIE = 'pg_rt';
export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60;

interface AccessPayload {
  sub: string;
  typ: 'access';
}

/**
 * Access tokens: short-lived HS256 JWTs. Refresh tokens: random opaque values;
 * only their HMAC (keyed with JWT_REFRESH_SECRET) is stored. Both travel in
 * HttpOnly, SameSite=Lax cookies (Secure in production).
 */
@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  signAccess(userId: string): Promise<string> {
    const payload: AccessPayload = { sub: userId, typ: 'access' };
    return this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
      algorithm: 'HS256',
      expiresIn: ACCESS_TTL_SECONDS,
    });
  }

  /** Returns the user id, or null when the token is invalid or expired. */
  async verifyAccess(token: string): Promise<string | null> {
    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token, {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        algorithms: ['HS256'],
      });
      return payload.typ === 'access' && typeof payload.sub === 'string' ? payload.sub : null;
    } catch {
      return null;
    }
  }

  newOpaqueToken(): string {
    return randomBytes(32).toString('base64url');
  }

  hashOpaque(token: string): string {
    return createHmac('sha256', this.config.get('JWT_REFRESH_SECRET', { infer: true }))
      .update(token)
      .digest('hex');
  }

  private cookieOptions(maxAgeSeconds: number): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: maxAgeSeconds * 1000,
    };
  }

  setCookies(res: Response, access: string, refresh: string): void {
    res.cookie(ACCESS_COOKIE, access, this.cookieOptions(ACCESS_TTL_SECONDS));
    res.cookie(REFRESH_COOKIE, refresh, this.cookieOptions(REFRESH_TTL_SECONDS));
  }

  clearCookies(res: Response): void {
    const { maxAge: _ignored, ...opts } = this.cookieOptions(0);
    res.clearCookie(ACCESS_COOKIE, opts);
    res.clearCookie(REFRESH_COOKIE, opts);
  }
}
