import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC, type AuthedRequest } from '../common/decorators.js';
import { ACCESS_COOKIE, TokensService } from './tokens.service.js';

/** Global guard: every route requires a valid access token unless marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) {
      return true;
    }
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const token = this.extract(req);
    const userId = token ? await this.tokens.verifyAccess(token) : null;
    if (!userId) {
      throw new UnauthorizedException({ statusCode: 401, error: 'Unauthorized', code: 'TOKEN_INVALID', message: 'Please log in again.' });
    }
    req.user = { id: userId };
    return true;
  }

  private extract(req: AuthedRequest): string | undefined {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return header.slice(7);
    const cookies = req.cookies as Record<string, string | undefined> | undefined;
    return cookies?.[ACCESS_COOKIE];
  }
}
