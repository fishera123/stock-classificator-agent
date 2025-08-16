import { Injectable, Logger } from '@nestjs/common';
import {
  catchError,
  from,
  lastValueFrom,
  map,
  mergeMap,
  of,
  tap,
  toArray,
} from 'rxjs';
import { ErrorService } from '../../common/error.service';
import { PolygonAPIService } from '../data-provider/polygon.service';
import { Ticker } from './models/ticker';

@Injectable()
export class TickerFinanceService {
  private readonly logger = new Logger(TickerFinanceService.name);

  constructor(
    private readonly polygonAPIService: PolygonAPIService,
    private readonly errorService: ErrorService,
  ) {}

  /**
   * Fetch financial data for tickers using Polygon API and append to ticker instances
   * Uses RxJS streams with proper rate limiting for Polygon's API limits (100 req/sec)
   */
  async setTickerFinance(tickers: Ticker[]): Promise<void> {
    if (tickers.length === 0) {
      this.logger.log('No tickers provided for financial data lookup');
      return;
    }

    this.logger.log(
      `🔍 Fetching financial data for ${tickers.length} tickers...`,
    );

    let processedCount = 0;

    await lastValueFrom(
      from(tickers).pipe(
        // Process each ticker individually - PolygonAPIService handles rate limiting
        mergeMap((ticker: Ticker) =>
          this.polygonAPIService.getTickerFinancials(ticker.ticker).pipe(
            tap((financialResults) => {
              try {
                // Validate financial results structure before setting
                if (
                  !financialResults.results ||
                  financialResults.results.length === 0
                ) {
                  this.logger.warn(
                    `📊 No financial results for ${ticker.ticker}`,
                  );
                  return;
                }

                const firstResult = financialResults.results[0];
                if (!firstResult || !firstResult.financials) {
                  this.logger.warn(
                    `📊 No financials data for ${ticker.ticker}`,
                  );
                  return;
                }

                // Set financial data on ticker instance
                ticker.setTickerFinance(financialResults.results);

                processedCount++;
                this.logger.log(
                  `💰 Financial data: ${ticker.ticker} (${processedCount}/${
                    tickers.length
                  }) - Found ${
                    financialResults.results?.length || 0
                  } financial records`,
                );
              } catch (error) {
                this.logger.warn(
                  `📊 Failed to set financial data for ${ticker.ticker}: ${error.message}`,
                );
                processedCount++;
              }
            }),
            map(() => ticker), // Return the ticker for further processing
            catchError((error) => {
              this.logger.warn(
                `❌ Failed to fetch financial data for ${
                  ticker.ticker
                }: ${this.errorService.getErrorMessage(error)}`,
              );
              processedCount++;
              return of(ticker); // Continue with other tickers
            }),
          ),
        ),
        // Collect all results
        toArray(),
      ),
    );

    this.logger.log(
      `✅ Completed financial data lookup for ${processedCount} tickers`,
    );
  }
}
