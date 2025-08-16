import { Module } from '@nestjs/common';
import { ErrorService } from '../../common/error.service';
import { DataProviderModule } from '../data-provider/data-provider.module';
import { LLMModule } from '../llm/llm.module';
import { RankModule } from '../rank/rank.module';
import { TickerExportModule } from '../ticker-export/ticker-export.module';
import { TickerFinanceService } from './ticker-finance.service';
import { TickerMetricsService } from './ticker-metrics.service';
import { TickerNewsService } from './ticker-news.service';
import { TickerParserService } from './ticker-parser.service';
import { TickerService } from './ticker.service';
import { TickerAnalyserService } from './ticker-analyser.service';
import { TickerShortAnalysisService } from './ticker-short-analysis.service';

@Module({
  imports: [DataProviderModule, RankModule, LLMModule, TickerExportModule],
  providers: [
    ErrorService,
    TickerService,
    TickerParserService,
    TickerNewsService,
    TickerMetricsService,
    TickerFinanceService,
    TickerAnalyserService,
    TickerShortAnalysisService,
  ],
  exports: [TickerService],
})
export class TickerModule {}
