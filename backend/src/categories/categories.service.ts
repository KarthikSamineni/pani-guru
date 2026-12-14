import { BadRequestException, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { AppConflict, isUniqueViolation, notFound } from '../common/errors.js';
import type { Database } from '../db/client.js';
import { InjectDb } from '../db/database.module.js';
import { categories, type Category } from '../db/schema.js';
import type { CreateCategoryDto, UpdateCategoryDto } from './categories.dto.js';

export interface CategoryView {
  id: string;
  name: string;
  color: string;
  isActive: boolean;
}

const toView = (c: Category): CategoryView => ({ id: c.id, name: c.name, color: c.color.toUpperCase(), isActive: c.isActive });

@Injectable()
export class CategoriesService {
  constructor(@InjectDb() private readonly db: Database) {}

  async list(userId: string, includeInactive: boolean): Promise<CategoryView[]> {
    const rows = await this.db
      .select()
      .from(categories)
      .where(includeInactive ? eq(categories.userId, userId) : and(eq(categories.userId, userId), eq(categories.isActive, true)))
      .orderBy(asc(categories.createdAt), asc(categories.name));
    return rows.map(toView);
  }

  async create(userId: string, dto: CreateCategoryDto): Promise<CategoryView> {
    try {
      const [row] = await this.db.insert(categories).values({ userId, name: dto.name, color: dto.color.toUpperCase() }).returning();
      return toView(row);
    } catch (err) {
      if (isUniqueViolation(err, 'categories_user_name_uq')) throw this.duplicate(dto.name);
      throw err;
    }
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto): Promise<CategoryView> {
    try {
      const [row] = await this.db
        .update(categories)
        .set({ name: dto.name, color: dto.color?.toUpperCase(), isActive: dto.isActive })
        .where(and(eq(categories.id, id), eq(categories.userId, userId)))
        .returning();
      if (!row) throw notFound('Category');
      return toView(row);
    } catch (err) {
      if (isUniqueViolation(err, 'categories_user_name_uq')) throw this.duplicate(dto.name ?? '');
      throw err;
    }
  }

  /** Ensures the category belongs to the user and is active (for new assignments). */
  async assertUsable(userId: string, id: string): Promise<void> {
    const [row] = await this.db
      .select({ isActive: categories.isActive })
      .from(categories)
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .limit(1);
    if (!row) throw new BadRequestException('Choose a valid category.');
    if (!row.isActive) throw new BadRequestException('This category is inactive. Choose another or reactivate it.');
  }

  private duplicate(name: string): AppConflict {
    return new AppConflict('CATEGORY_EXISTS', `A category named "${name}" already exists.`);
  }
}
