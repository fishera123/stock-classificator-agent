import { Injectable, Logger } from '@nestjs/common';
import {
  catchError,
  EMPTY,
  filter,
  from,
  lastValueFrom,
  map,
  mergeMap,
  Observable,
  of,
  switchMap,
  tap,
  toArray,
} from 'rxjs';
import { ErrorService } from '../../common/error.service';
import { PolygonAPIService } from '../data-provider/polygon.service';
import { LLMAnalysis } from '../llm/llm-analysis';
import { LLMService } from '../llm/llm.service';
import { RankService } from '../rank/rank.service';
import { TickerExportService } from '../ticker-export/ticker-export.service';
import { Ticker } from './models/ticker';
import { TickerFinanceService } from './ticker-finance.service';
import { TickerMetricsService } from './ticker-metrics.service';
import { TickerNewsService } from './ticker-news.service';
import { TickerParserService } from './ticker-parser.service';
import { TickerShortAnalysisService } from './ticker-short-analysis.service';

@Injectable()
export class TickerService {
  private readonly logger = new Logger(TickerService.name);

  constructor(
    private readonly polygonAPIService: PolygonAPIService,
    private readonly tickerParserService: TickerParserService,
    private readonly tickerNewsService: TickerNewsService,
    private readonly tickerMetricsService: TickerMetricsService,
    private readonly tickerFinanceService: TickerFinanceService,
    private readonly tickerShortAnalysisService: TickerShortAnalysisService,
    private readonly rankService: RankService,
    private readonly errorService: ErrorService,
    private readonly llmService: LLMService,
    private readonly tickerExportService: TickerExportService,
  ) {}

  async getTopStocksByVolumeAndPriceGrowth(): Promise<void> {
    let isPreMarketMode = false;

    await lastValueFrom(
      // Start the pipeline
      of(undefined).pipe(
        // Step 1: Check market status
        switchMap(() => this.polygonAPIService.getMarketStatus()),
        tap((marketStatus) => {
          // For pre-market analysis, allow early hours
          if (marketStatus.earlyHours) {
            isPreMarketMode = true;

            this.logger.log(
              '🌅 Running pre-market analysis during early hours',
            );
          }
        }),

        // Step 2: Parse ticker data
        switchMap(() => from(this.tickerParserService.parseTickerData())),
        tap((tickerRawData) => {
          this.logger.log(`📊 Initial ticker count: ${tickerRawData.length}`);
        }),

        // Step 3: Fetch outstanding shares for market cap calculation
        switchMap((tickerRawData) => {
          this.logger.log(
            '🔍 Fetching outstanding shares data for market cap calculation...',
          );
          return from(this.fetchTickerOutstandingShares(tickerRawData));
        }),
        tap((tickersWithShares) => {
          this.logger.log(
            `✅ Fetched outstanding shares for ${tickersWithShares.length} tickers`,
          );
        }),

        // Step 4: Calculate metrics including market cap
        switchMap((tickersWithShares) => {
          this.logger.log('📊 Calculating ticker metrics and market cap...');

          return from(
            this.tickerMetricsService.calculateTickerMetrics(
              tickersWithShares,
              isPreMarketMode,
            ),
          );
        }),

        // Step 6: Parallel data enrichment (news, finance, short interest, AI)
        switchMap(
          (filteredTickers) =>
            from(
              Promise.all([
                this.tickerNewsService.setTickerNews(filteredTickers),
                this.tickerFinanceService.setTickerFinance(filteredTickers),
                this.tickerShortAnalysisService.setTickerShortData(
                  filteredTickers,
                ),
                this.setAIFavourites(filteredTickers),
              ]),
            ).pipe(map(() => filteredTickers)), // Return tickers after enrichment
        ),

        // Step 7: Set rankings (side effect that mutates ticker instances)
        tap((enrichedTickers) => {
          this.setRankings(enrichedTickers);
        }),

        // Step 8: Export results
        switchMap((enrichedTickers) =>
          from(
            this.tickerExportService.exportTickers(
              enrichedTickers,
              isPreMarketMode,
            ),
          ),
        ),

        // Map to void to match method signature
        map(() => undefined),

        // Error handling for the entire pipeline
        catchError((error) => {
          if (
            error.message.includes('Market is in pre-market') ||
            error.message.includes('No tickers meet')
          ) {
            this.logger.warn(error.message);
            return of(undefined); // Graceful exit for expected conditions
          }

          this.logger.error(
            `❌ Pipeline failed: ${error.message}`,
            error.stack,
          );
          throw error; // Re-throw unexpected errors
        }),
      ),
    );
  }

  private setRankings(tickers: Ticker[]): void {
    const tickerRankings = this.rankService.calculateBulkRankings(tickers);

    tickers.forEach((ticker) => {
      const ranking = tickerRankings.find((r) => r.ticker === ticker.ticker);
      if (ranking) {
        ticker.rank = ranking;
      }
    });
  }

  private async setAIFavourites(tickers: Ticker[]): Promise<void> {
    try {
      const analyses = await this.llmService.analyse(tickers);

      await lastValueFrom(
        from(tickers).pipe(
          mergeMap((ticker) => {
            const analysis = analyses.get(ticker.ticker);

            if (analysis) {
              ticker.llmAnalysis = analysis;
              return of(`✅ ${ticker.ticker}: Analysis assigned`);
            } else {
              // Create default analysis for tickers without LLM analysis
              ticker.llmAnalysis = LLMAnalysis.handleFailure(ticker.ticker);
              return of(`⚠️ ${ticker.ticker}: Default analysis assigned`);
            }
          }, 5), // Process 5 tickers concurrently
          tap((result) => this.logger.debug(result)),
          toArray(), // Collect all results
        ),
      );
    } catch (error) {
      this.logger.error(
        `❌ Failed to set AI favourites: ${error.message}`,
        error.stack,
      );

      tickers.forEach((ticker) => {
        ticker.llmAnalysis = LLMAnalysis.handleFailure(ticker.ticker);
      });
    }
  }

  private async fetchTickerOutstandingShares(
    tickers: Ticker[],
  ): Promise<Ticker[]> {
    let processedCount = 0;

    this.logger.log(
      `🔍 Fetching outstanding shares for ${tickers.length} tickers...`,
    );

    const filteredTickers = await lastValueFrom(
      from(tickers).pipe(
        mergeMap((ticker: Ticker) =>
          this.getTickerOverview(ticker).pipe(
            map(() => ticker),
            tap(() => {
              processedCount++;
              if (
                processedCount % 100 === 0 ||
                processedCount === tickers.length
              ) {
                this.logger.log(
                  `📊 Processed ${processedCount}/${tickers.length} tickers`,
                );
              }
            }),
            catchError((error) => {
              this.logger.warn(
                `❌ Failed to fetch outstanding shares for ${
                  ticker.ticker
                }: ${this.errorService.getErrorMessage(error)}`,
              );
              return EMPTY; // Skip failed tickers
            }),
          ),
        ),
        // Collect all results
        toArray(),
      ),
    );

    return filteredTickers;
  }

  private getTickerOverview(ticker: Ticker): Observable<void> {
    return this.polygonAPIService.getTickerOverview(ticker.ticker).pipe(
      map(({ results }) => {
        ticker.sharesOutstanding = results.weighted_shares_outstanding;
      }),
    );
  }
}
