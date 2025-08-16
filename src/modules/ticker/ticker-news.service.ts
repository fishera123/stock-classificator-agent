import { Injectable, Logger } from '@nestjs/common';
import { dayjs } from '../../common/utils/dayjs';
import {
  catchError,
  from,
  lastValueFrom,
  map,
  mergeMap,
  of,
  tap,
  toArray,
  forkJoin,
  Observable,
} from 'rxjs';
import { ErrorService } from '../../common/error.service';
import { PolygonAPIService } from '../data-provider/polygon.service';
import { FinnhubAPIService } from '../data-provider/finhub.service';
import {
  FinnhubCompanyNews,
  PolygonTickerNews,
} from '../data-provider/data-provider.types';
import { Ticker } from './models/ticker';

@Injectable()
export class TickerNewsService {
  private readonly logger = new Logger(TickerNewsService.name);
  constructor(
    private readonly polygonAPIService: PolygonAPIService,
    private readonly finhubAPIService: FinnhubAPIService,
    private readonly errorService: ErrorService,
  ) {}

  /**
   * Fetch news and insider transactions for tickers from the last 3 days
   * Updates ticker instances with both news data and insider transaction data
   */
  async setTickerNews(tickers: Ticker[]): Promise<void> {
    if (tickers.length === 0) {
      this.logger.log('No tickers provided for news and insider data lookup');
      return;
    }

    // Calculate dates for fetching data
    const threeBizDaysAgo = dayjs()
      .businessDaysSubtract(7)
      .format('YYYY-MM-DD');

    this.logger.debug(
      `🔍 Fetching news and insider data for ${tickers.length} tickers...`,
    );

    let processedCount = 0;
    let newsSuccessCount = 0;
    let insiderSuccessCount = 0;
    let errorCount = 0;

    await lastValueFrom(
      from(tickers).pipe(
        // Process each ticker individually - both services handle rate limiting
        mergeMap((ticker: Ticker) => {
          this.logger.debug(
            `📡 Processing ticker ${ticker.ticker} (${processedCount + 1}/${tickers.length})`,
          );

          // Fetch both news and insider transactions concurrently
          return forkJoin({
            news: from(
              this.polygonAPIService.getTickerNews(
                ticker.ticker,
                threeBizDaysAgo,
              ),
            ).pipe(
              catchError((error) => {
                this.logger.warn(
                  `❌ Failed to fetch news from Polygon for ${ticker.ticker}: ${this.errorService.getErrorMessage(error)}`,
                );
                return of(null);
              }),
              // If Polygon returns null or empty results, try Finnhub fallback
              mergeMap((polygonResponse) => {
                if (
                  polygonResponse?.results &&
                  polygonResponse.results.length > 0
                ) {
                  // Polygon has results, use them
                  return of(polygonResponse);
                }

                // Polygon failed or returned empty, try Finnhub fallback
                this.logger.debug(
                  `🔄 Trying Finnhub fallback for ${ticker.ticker}`,
                );
                return this.getFinnhubNewsFallback(
                  ticker.ticker,
                  threeBizDaysAgo,
                ).pipe(
                  map((finnhubResults) => {
                    if (finnhubResults && finnhubResults.length > 0) {
                      // Return in Polygon format for consistency
                      return { results: finnhubResults };
                    }
                    return null;
                  }),
                );
              }),
            ),
            insider: this.finhubAPIService
              .getInsiderTransactions(ticker.ticker, threeBizDaysAgo)
              .pipe(
                catchError((error) => {
                  this.logger.warn(
                    `❌ Failed to fetch insider transactions for ${ticker.ticker}: ${this.errorService.getErrorMessage(error)}`,
                  );
                  return of(null);
                }),
              ),
          }).pipe(
            tap(({ news, insider }) => {
              processedCount++;

              // Set news data on ticker instance
              if (news) {
                ticker.setTickerNews(news.results);
                newsSuccessCount++;

                // Check if this came from Finnhub fallback (no insights = Finnhub)
                const isFromFinnhub =
                  news.results.length > 0 && !news.results[0].insights;
                const source = isFromFinnhub ? '(Finnhub)' : '(Polygon)';

                this.logger.log(
                  `📰 News: ${ticker.ticker} (${processedCount}/${tickers.length}) - Found ${news.results?.length || 0} articles ${source}`,
                );
              }

              // Set insider transaction data on ticker instance
              if (insider) {
                ticker.setInsiderTransactions(insider.data);
                insiderSuccessCount++;
                this.logger.log(
                  `💼 Insider: ${ticker.ticker} (${processedCount}/${tickers.length}) - Found ${insider.data?.length || 0} transactions`,
                );
              }

              if (!news && !insider) {
                errorCount++;
              }
            }),
            map(() => ticker), // Return the ticker for further processing
            catchError((error) => {
              this.logger.warn(
                `❌ Failed to fetch data for ${ticker.ticker}: ${this.errorService.getErrorMessage(error)}`,
              );
              processedCount++;
              errorCount++;
              return of(ticker); // Continue with other tickers
            }),
          );
        }),
        // Collect all results
        toArray(),
      ),
    );

    this.logger.log(
      `✅ Completed data lookup for ${processedCount} tickers. News: ${newsSuccessCount}, Insider: ${insiderSuccessCount}, Errors: ${errorCount}`,
    );
  }

  /**
   * Convert Finnhub company news format to Polygon ticker news format
   */
  private convertFinnhubToPolygonNews(
    finnhubNews: FinnhubCompanyNews[],
  ): PolygonTickerNews[] {
    return finnhubNews.map((news) => ({
      amp_url: undefined,
      article_url: news.url,
      author: undefined,
      description: news.summary,
      id: news.id.toString(),
      image_url: news.image,
      keywords: news.category ? [news.category] : [],
      published_utc: new Date(news.datetime * 1000).toISOString(),
      publisher: {
        name: news.source,
        homepage_url: undefined,
        logo_url: undefined,
        favicon_url: undefined,
      },
      tickers: [news.related],
      title: news.headline,
      insights: undefined, // Finnhub doesn't provide sentiment analysis
    }));
  }

  /**
   * Try to get news from Finnhub as fallback when Polygon fails or returns empty
   */
  private getFinnhubNewsFallback(
    ticker: string,
    fromDate: string,
  ): Observable<PolygonTickerNews[] | null> {
    const toDate = dayjs().format('YYYY-MM-DD');

    return this.finhubAPIService.getCompanyNews(ticker, fromDate, toDate).pipe(
      map((finnhubNews) => {
        if (!finnhubNews || finnhubNews.length === 0) {
          return null;
        }
        return this.convertFinnhubToPolygonNews(finnhubNews);
      }),
      catchError((error) => {
        this.logger.warn(
          `❌ Finnhub fallback failed for ${ticker}: ${this.errorService.getErrorMessage(error)}`,
        );
        return of(null);
      }),
    );
  }
}
