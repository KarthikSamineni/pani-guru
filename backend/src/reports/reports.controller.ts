import { Controller, Get, Header, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SkipEnvelope, UserId } from '../common/decorators.js';
import { DailyReportQuery, ExportQuery, MonthlyReportQuery, RangeReportQuery } from './reports.dto.js';
import { ReportsService } from './reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('daily')
  daily(@UserId() userId: string, @Query() q: DailyReportQuery) {
    return this.service.daily(userId, q.date);
  }

  @Get('weekly')
  weekly(@UserId() userId: string, @Query() q: RangeReportQuery) {
    return this.service.range(userId, q.startDate, q.endDate);
  }

  /** Custom date range (same shape as weekly). */
  @Get('range')
  range(@UserId() userId: string, @Query() q: RangeReportQuery) {
    return this.service.range(userId, q.startDate, q.endDate);
  }

  @Get('monthly')
  monthly(@UserId() userId: string, @Query() q: MonthlyReportQuery) {
    return this.service.monthly(userId, q.month, q.year);
  }

  @Get('category')
  category(@UserId() userId: string, @Query() q: RangeReportQuery) {
    return this.service.category(userId, q.startDate, q.endDate);
  }

  @Get('activity/:id')
  activity(@UserId() userId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.activity(userId, id);
  }

  @Get('export')
  @SkipEnvelope()
  @Header('Cache-Control', 'no-store')
  async export(@UserId() userId: string, @Query() q: ExportQuery, @Res({ passthrough: true }) res: Response): Promise<string> {
    const { filename, csv } = await this.service.exportCsv(userId, q);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return csv;
  }
}
