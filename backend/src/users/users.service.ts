import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { categories, users, userSettings, type User, type UserSettings } from '../db/schema.js';
import { DEFAULT_CATEGORIES } from './default-categories.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export function toPublicUser(u: User): PublicUser {
  return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt.toISOString() };
}

@Injectable()
export class UsersService {
  constructor(@InjectDb() private readonly db: Database) {}

  async findByEmail(email: string): Promise<User | undefined> {
    const [u] = await this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email.toLowerCase()}`)
      .limit(1);
    return u;
  }

  async findById(id: string): Promise<User | undefined> {
    const [u] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return u;
  }

  /** Creates the user with default settings and categories in one transaction. */
  async create(input: {
    name: string;
    email: string;
    passwordHash: string;
    timezone: string;
  }): Promise<User> {
    return this.db.transaction(async (tx) => {
      const [user] = await tx.insert(users).values(input).returning();
      await tx.insert(userSettings).values({ userId: user.id, timezone: input.timezone });
      await tx
        .insert(categories)
        .values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: user.id })));
      return user;
    });
  }

  async updateName(userId: string, name: string): Promise<User> {
    const [u] = await this.db.update(users).set({ name }).where(eq(users.id, userId)).returning();
    return u;
  }

  async getSettings(userId: string): Promise<UserSettings> {
    const [existing] = await this.db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    if (existing) return existing;
    await this.db.insert(userSettings).values({ userId }).onConflictDoNothing();
    const [created] = await this.db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1);
    return created;
  }

  /** The user's IANA timezone (user_settings is the source of truth). */
  async timezoneOf(userId: string): Promise<string> {
    return (await this.getSettings(userId)).timezone;
  }
}
