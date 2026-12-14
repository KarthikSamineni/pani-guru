import { Body, Controller, Get, Param, ParseBoolPipe, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { UserId } from '../common/decorators.js';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto.js';
import { CategoriesService, type CategoryView } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  list(
    @UserId() userId: string,
    @Query('includeInactive', new ParseBoolPipe({ optional: true })) includeInactive?: boolean,
  ): Promise<CategoryView[]> {
    return this.service.list(userId, includeInactive ?? false);
  }

  @Post()
  create(@UserId() userId: string, @Body() dto: CreateCategoryDto): Promise<CategoryView> {
    return this.service.create(userId, dto);
  }

  @Patch(':id')
  update(
    @UserId() userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryView> {
    return this.service.update(userId, id, dto);
  }
}
