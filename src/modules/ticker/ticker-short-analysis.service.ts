import { Injectable, Logger } from '@nestjs/common';
import {
  catchError,
  from,
  lastValueFrom,
  map,
  mergeMap,
  of,
  toArray,
  forkJoin,
} from 'rxjs';
import { ErrorService } from '../../common/error.service';
import { dayjs } from '../../common/utils/dayjs';
import { PolygonAPIService } from '../data-provider/polygon.service';
import { Ticker } from './models/ticker';

@Injectable()
export class TickerShortAnalysisService {
  private readonly logger = new Logger(TickerShortAnalysisService.name);

  constructor(
    private readonly polygonAPIService: PolygonAPIService,
    private readonly errorService: ErrorService,
  ) {}

  /**
   * Fetch short interest data for tickers and append to ticker instances
   * Uses RxJS streams with proper rate limiting for Polygon's API limits
   */
  async setTickerShortInterest(tickers: Ticker[]): Promise<void> {
    if (tickers.length === 0) {
      this.logger.log('No tickers provided for short interest lookup');
      return;
    }

    this.logger.log(
      `🔍 Fetching short interest data for ${tickers.length} tickers...`,
    );

    let processedCount = 0;
    let successCount = 0;
    let errorCount = 0;

    await lastValueFrom(
      from(tickers).pipe(
        // Process each ticker individually - PolygonAPIService handles rate limiting
        mergeMap((ticker: Ticker) =>
          from(
            this.polygonAPIService.getTickerShortInterest(
              ticker.ticker,
              //   settlementDate,
            ),
          ).pipe(
            map((shortInterestData) => {
              // Handle the new return type - single object or undefined
              if (!shortInterestData) {
                this.logger.debug(
                  `No short interest data available for ${ticker.ticker}`,
                );

                errorCount++; // Count as error since no data available
                processedCount++;

                // Log progress
                if (
                  processedCount % 20 === 0 ||
                  processedCount === tickers.length
                ) {
                  this.logger.log(
                    `🔍 Processed short interest ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                  );
                }

                return ticker;
              }

              // Calculate shortFloat = short interest / shares float
              let shortFloat: number | null = null;

              if (
                shortInterestData.short_interest &&
                ticker.sharesOutstanding &&
                ticker.sharesFloat &&
                ticker.sharesOutstanding !== 'NA' &&
                ticker.sharesFloat !== 'NA'
              ) {
                const sharesOutstanding = Number(ticker.sharesOutstanding);
                const sharesFloatPercent = Number(ticker.sharesFloat) / 100; // Convert percentage to decimal
                const actualSharesFloat =
                  sharesOutstanding * sharesFloatPercent;

                if (actualSharesFloat > 0) {
                  shortFloat =
                    (shortInterestData.short_interest / actualSharesFloat) *
                    100; // Convert to percentage

                  this.logger.debug(
                    `📊 ${ticker.ticker} shortFloat calculation: ${shortInterestData.short_interest.toLocaleString()} / ${actualSharesFloat.toLocaleString()} = ${shortFloat.toFixed(2)}%`,
                  );
                }
              }

              this.logger.debug(
                `✅ Short interest data for ${ticker.ticker}: ${shortInterestData.short_interest?.toLocaleString() || 'N/A'} shares, shortFloat: ${shortFloat?.toFixed(2) || 'N/A'}%`,
              );

              // Set short interest data on ticker instance
              ticker.setShortInterest(shortInterestData, shortFloat);

              // Store shortFloat calculation on ticker if available
              if (shortFloat !== null) {
                (ticker as any).shortFloat = shortFloat;
              }

              successCount++;
              processedCount++;

              // Log progress
              if (
                processedCount % 20 === 0 ||
                processedCount === tickers.length
              ) {
                this.logger.log(
                  `🔍 Processed short interest ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                );
              }

              return ticker;
            }),
            catchError((error) => {
              this.logger.warn(
                `❌ Failed to fetch short interest for ${
                  ticker.ticker
                }: ${this.errorService.getErrorMessage(error)}`,
              );

              errorCount++;
              processedCount++;

              // Log progress
              if (
                processedCount % 20 === 0 ||
                processedCount === tickers.length
              ) {
                this.logger.log(
                  `🔍 Processed short interest ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                );
              }

              return of(ticker);
            }),
          ),
        ),
        // Collect all results
        toArray(),
      ),
    );

    this.logger.log(
      `✅ Short interest analysis completed: ${successCount} successful, ${errorCount} errors out of ${tickers.length} tickers`,
    );
  }

  /**
   * Fetch short volume data for tickers and append to ticker instances
   */
  async setTickerShortVolume(tickers: Ticker[]): Promise<void> {
    if (tickers.length === 0) {
      this.logger.log('No tickers provided for short volume lookup');
      return;
    }

    this.logger.log(
      `📊 Fetching short volume data for ${tickers.length} tickers...`,
    );

    const shortVolumeDate = dayjs()
      .businessDaysSubtract(2) // Previous business day
      .format('YYYY-MM-DD');

    let processedCount = 0;
    let successCount = 0;
    let errorCount = 0;

    await lastValueFrom(
      from(tickers).pipe(
        // Process each ticker individually
        mergeMap((ticker: Ticker) =>
          this.polygonAPIService
            .getTickerShortVolume(ticker.ticker, shortVolumeDate)
            .pipe(
              map((response) => {
                if (!response.results || response.results.length === 0) {
                  this.logger.debug(
                    `No short volume data available for ${ticker.ticker}`,
                  );

                  errorCount++;
                  processedCount++;

                  // Log progress
                  if (
                    processedCount % 20 === 0 ||
                    processedCount === tickers.length
                  ) {
                    this.logger.log(
                      `📊 Processed short volume ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                    );
                  }

                  return ticker;
                }

                // Set short volume data on ticker instance
                ticker.setShortVolume(response.results);

                this.logger.debug(
                  `✅ Short volume data for ${ticker.ticker}: ${response.results.length} records`,
                );

                successCount++;
                processedCount++;

                // Log progress
                if (
                  processedCount % 20 === 0 ||
                  processedCount === tickers.length
                ) {
                  this.logger.log(
                    `📊 Processed short volume ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                  );
                }

                return ticker;
              }),
              catchError((error) => {
                this.logger.warn(
                  `❌ Failed to fetch short volume for ${
                    ticker.ticker
                  }: ${this.errorService.getErrorMessage(error)}`,
                );

                errorCount++;
                processedCount++;

                // Log progress
                if (
                  processedCount % 20 === 0 ||
                  processedCount === tickers.length
                ) {
                  this.logger.log(
                    `📊 Processed short volume ${processedCount}/${tickers.length} tickers (${successCount} successful, ${errorCount} errors)`,
                  );
                }

                return of(ticker);
              }),
            ),
        ),
        // Collect all results
        toArray(),
      ),
    );

    this.logger.log(
      `✅ Short volume analysis completed: ${successCount} successful, ${errorCount} errors out of ${tickers.length} tickers`,
    );
  }

  /**
   * Fetch both short interest and short volume data for tickers
   */
  async setTickerShortData(tickers: Ticker[]): Promise<void> {
    if (tickers.length === 0) {
      this.logger.log('No tickers provided for short data lookup');
      return;
    }

    this.logger.log(
      `🔍📊 Fetching short interest and short volume data for ${tickers.length} tickers...`,
    );

    // Fetch both short interest and short volume data concurrently
    await Promise.all([
      this.setTickerShortInterest(tickers),
      this.setTickerShortVolume(tickers),
    ]);

    this.logger.log(
      `✅ Complete short data analysis finished for ${tickers.length} tickers`,
    );
  }
}
