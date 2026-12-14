import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public, UserId } from '../common/decorators.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import type { PublicUser } from '../users/users.service.js';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { REFRESH_COOKIE, TokensService } from './tokens.service.js';

const FIFTEEN_MIN = 15 * 60;
const ONE_HOUR = 60 * 60;

function clientIp(req: Request): string {
  return req.ip ?? 'unknown';
}

function refreshCookie(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[REFRESH_COOKIE];
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Public()
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    await this.rateLimit.hit(`register:ip:${clientIp(req)}`, 10, ONE_HOUR);
    const { user, tokens } = await this.auth.register(dto);
    this.tokens.setCookies(res, tokens.access, tokens.refresh);
    return { user };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    await this.rateLimit.hit(`login:ip:${clientIp(req)}`, 30, FIFTEEN_MIN);
    await this.rateLimit.hit(`login:email:${dto.email}`, 10, FIFTEEN_MIN);
    const { user, tokens } = await this.auth.login(dto);
    this.tokens.setCookies(res, tokens.access, tokens.refresh);
    return { user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.rateLimit.hit(`refresh:ip:${clientIp(req)}`, 120, FIFTEEN_MIN);
    try {
      const tokens = await this.auth.refresh(refreshCookie(req));
      this.tokens.setCookies(res, tokens.access, tokens.refresh);
      return { ok: true };
    } catch (err) {
      this.tokens.clearCookies(res);
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    await this.auth.logout(refreshCookie(req));
    this.tokens.clearCookies(res);
    return { ok: true };
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request): Promise<{ message: string }> {
    await this.rateLimit.hit(`forgot:ip:${clientIp(req)}`, 10, ONE_HOUR);
    await this.rateLimit.hit(`forgot:email:${dto.email}`, 3, ONE_HOUR);
    await this.auth.forgotPassword(dto);
    return { message: 'If an account exists for this email, a reset link has been sent.' };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request): Promise<{ message: string }> {
    await this.rateLimit.hit(`reset:ip:${clientIp(req)}`, 10, ONE_HOUR);
    await this.auth.resetPassword(dto);
    return { message: 'Your password has been reset. Please log in.' };
  }

  @Get('me')
  async me(@UserId() userId: string): Promise<{ user: PublicUser }> {
    return { user: await this.auth.me(userId) };
  }
}
