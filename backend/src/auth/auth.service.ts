import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { Clock } from '../common/clock.js';
import { AppConflict, isUniqueViolation } from '../common/errors.js';
import type { Env } from '../config/env.js';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { passwordResetTokens, refreshTokens, users } from '../db/schema.js';
import { toPublicUser, UsersService, type PublicUser } from '../users/users.service.js';
import type { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from './auth.dto.js';
import { MailService } from './mail.service.js';
import { getDummyHash, hashPassword, verifyPassword } from './password.js';
import { REFRESH_TTL_SECONDS, TokensService } from './tokens.service.js';

export interface IssuedTokens {
  access: string;
  refresh: string;
}

const RESET_TTL_MINUTES = 30;
/** A refresh token rotated this recently may be presented again (parallel tabs). */
const REUSE_GRACE_SECONDS = 30;

@Injectable()
export class AuthService {
  constructor(
    @InjectDb() private readonly db: Database,
    private readonly usersService: UsersService,
    private readonly tokens: TokensService,
    private readonly mail: MailService,
    private readonly clock: Clock,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: PublicUser; tokens: IssuedTokens }> {
    if (await this.usersService.findByEmail(dto.email)) {
      throw new AppConflict('EMAIL_TAKEN', 'An account with this email already exists.');
    }
    try {
      const user = await this.usersService.create({
        name: dto.name,
        email: dto.email,
        passwordHash: await hashPassword(dto.password),
        timezone: dto.timezone ?? 'Asia/Kolkata',
      });
      return { user: toPublicUser(user), tokens: await this.issue(user.id) };
    } catch (err) {
      if (isUniqueViolation(err, 'users_email_lower_uq')) {
        throw new AppConflict('EMAIL_TAKEN', 'An account with this email already exists.');
      }
      throw err;
    }
  }

  async login(dto: LoginDto): Promise<{ user: PublicUser; tokens: IssuedTokens }> {
    const user = await this.usersService.findByEmail(dto.email);
    // Always run a hash comparison so response time does not reveal whether the email exists.
    const ok = await verifyPassword(dto.password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !ok) throw new UnauthorizedException('Incorrect email or password.');
    return { user: toPublicUser(user), tokens: await this.issue(user.id) };
  }

  /**
   * Rotates a refresh token within its family. Presenting a token that was
   * rotated more than a few seconds ago (or whose family was killed) is treated
   * as theft: the whole family is revoked.
   */
  async refresh(presented: string | undefined): Promise<IssuedTokens> {
    if (!presented) throw new UnauthorizedException('Please log in again.');
    const now = this.clock.now();
    const [row] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, this.tokens.hashOpaque(presented)))
      .limit(1);
    if (!row || row.expiresAt <= now) throw new UnauthorizedException('Please log in again.');

    if (row.revokedAt) {
      const inGrace =
        row.rotatedAt !== null && now.getTime() - row.rotatedAt.getTime() <= REUSE_GRACE_SECONDS * 1000;
      if (!inGrace) {
        await this.killFamily(row.familyId);
        throw new UnauthorizedException('Please log in again.');
      }
      // Parallel tabs refreshing at once: hand out another token in the same family.
      return this.issue(row.userId, row.familyId);
    }

    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now, rotatedAt: now })
      .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)));
    return this.issue(row.userId, row.familyId);
  }

  async logout(presented: string | undefined): Promise<void> {
    if (!presented) return;
    const [row] = await this.db
      .select({ familyId: refreshTokens.familyId })
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, this.tokens.hashOpaque(presented)))
      .limit(1);
    if (row) await this.killFamily(row.familyId);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException('Please log in again.');
    return toPublicUser(user);
  }

  /** Always succeeds from the caller's view so it cannot be used to discover accounts. */
  async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) return;
    const token = this.tokens.newOpaqueToken();
    const expiresAt = new Date(this.clock.now().getTime() + RESET_TTL_MINUTES * 60_000);
    await this.db.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: this.tokens.hashOpaque(token),
      expiresAt,
    });
    const base = this.config.get('FRONTEND_URL', { infer: true }).split(',')[0].trim();
    await this.mail.sendPasswordReset(user.email, `${base}/reset-password?token=${encodeURIComponent(token)}`);
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const now = this.clock.now();
    const hash = this.tokens.hashOpaque(dto.token);
    const passwordHash = await hashPassword(dto.password);
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(passwordResetTokens)
        .set({ usedAt: now })
        .where(and(eq(passwordResetTokens.tokenHash, hash), isNull(passwordResetTokens.usedAt)))
        .returning();
      if (!row || row.expiresAt <= now) {
        throw new BadRequestException('This reset link is invalid or has expired. Please request a new one.');
      }
      await tx.update(users).set({ passwordHash }).where(eq(users.id, row.userId));
      // Sign out everywhere: no token of this user stays usable, grace included.
      await tx
        .update(refreshTokens)
        .set({ revokedAt: sql`coalesce(${refreshTokens.revokedAt}, ${now})`, rotatedAt: null })
        .where(eq(refreshTokens.userId, row.userId));
    });
  }

  private async issue(userId: string, familyId: string = randomUUID()): Promise<IssuedTokens> {
    const refresh = this.tokens.newOpaqueToken();
    await this.db.insert(refreshTokens).values({
      userId,
      familyId,
      tokenHash: this.tokens.hashOpaque(refresh),
      expiresAt: new Date(this.clock.now().getTime() + REFRESH_TTL_SECONDS * 1000),
    });
    return { access: await this.tokens.signAccess(userId), refresh };
  }

  /** Revokes every token in a family and removes grace eligibility. */
  private async killFamily(familyId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: sql`coalesce(${refreshTokens.revokedAt}, ${this.clock.now()})`, rotatedAt: null })
      .where(eq(refreshTokens.familyId, familyId));
  }
}
