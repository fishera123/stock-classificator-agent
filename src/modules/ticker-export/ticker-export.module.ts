import { Module } from '@nestjs/common';
import { TickerExportService } from './ticker-export.service';
import { NotionReportService } from './notion.service';

@Module({
  providers: [TickerExportService, NotionReportService],
  exports: [TickerExportService],
})
export class TickerExportModule {}
