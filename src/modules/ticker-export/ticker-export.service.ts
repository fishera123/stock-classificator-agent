import { Injectable, Logger } from '@nestjs/common';
import { NotionReportService } from './notion.service';
import { Ticker } from 'src/modules/ticker/models/ticker';

@Injectable()
export class TickerExportService {
  private readonly logger = new Logger(TickerExportService.name);

  constructor(private readonly notionService: NotionReportService) {}

  async exportTickers(tickers: Ticker[], isPreMarket: boolean): Promise<void> {
    try {
      await this.notionService.createOrReplaceDailyReport(tickers, isPreMarket);
    } catch (error) {
      this.logger.error(error);
    }
  }
}
