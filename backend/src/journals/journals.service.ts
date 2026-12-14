import { Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { AppConflict, isUniqueViolation, notFound } from '../common/errors.js';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { dailyJournals, type DailyJournal } from '../db/schema.js';
import type { CreateJournalDto, JournalFieldsDto } from './journals.dto.js';

export type JournalView = Omit<DailyJournal, 'userId' | 'createdAt' | 'updatedAt'> & { updatedAt: string };

const toView = ({ userId: _u, createdAt: _c, updatedAt, ...rest }: DailyJournal): JournalView => ({
  ...rest,
  updatedAt: updatedAt.toISOString(),
});

/** One journal entry per user per date. */
@Injectable()
export class JournalsService {
  constructor(@InjectDb() private readonly db: Database) {}

  async get(userId: string, date: string): Promise<JournalView | null> {
    const [row] = await this.db
      .select()
      .from(dailyJournals)
      .where(and(eq(dailyJournals.userId, userId), eq(dailyJournals.journalDate, date)))
      .limit(1);
    return row ? toView(row) : null;
  }

  async create(userId: string, dto: CreateJournalDto): Promise<JournalView> {
    try {
      const [row] = await this.db.insert(dailyJournals).values({ ...this.fields(dto), userId, journalDate: dto.journalDate }).returning();
      return toView(row);
    } catch (err) {
      if (isUniqueViolation(err, 'daily_journals_user_date_uq')) {
        throw new AppConflict('JOURNAL_EXISTS', 'You already have a journal entry for this day.');
      }
      throw err;
    }
  }

  async update(userId: string, date: string, dto: JournalFieldsDto): Promise<JournalView> {
    const [row] = await this.db
      .update(dailyJournals)
      .set(this.fields(dto))
      .where(and(eq(dailyJournals.userId, userId), eq(dailyJournals.journalDate, date)))
      .returning();
    if (!row) throw notFound('Journal entry');
    return toView(row);
  }

  private fields(dto: JournalFieldsDto): Partial<typeof dailyJournals.$inferInsert> {
    return {
      wentWell: dto.wentWell,
      improvements: dto.improvements,
      reminders: dto.reminders,
      tomorrowPriorities: dto.tomorrowPriorities,
      dailyRating: dto.dailyRating,
      energyLevel: dto.energyLevel,
      mood: dto.mood,
      overallSatisfaction: dto.overallSatisfaction,
    };
  }
}
