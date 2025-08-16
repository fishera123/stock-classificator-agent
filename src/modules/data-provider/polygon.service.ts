import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { Observable, firstValueFrom, map } from 'rxjs';
import { ErrorService } from '../../common/error.service';
import {
  PolygonMarketStatus,
  PolygonResponse,
  PolygonShortInterest,
  PolygonTickerNews,
  DataProviderConfig,
  PolygonTickerFinancialsParams,
  PolygonTickerFinancials,
  PolygonTickerOverview,
  PolygonMarketStatusResponse,
  PolygonAggregatesParams,
  PolygonTickerNewsParams,
  PolygonShortInterestParams,
  PolygonAggregateBar,
  PolygonShortVolume,
  PolygonShortVolumeParams,
  PolygonTickerSnapshot,
} from './data-provider.types';
import { AbstractDataProviderHandler } from './abstract-data-provider-handler';

@Injectable()
export class PolygonAPIService extends AbstractDataProviderHandler {
  constructor(
    configService: ConfigService,
    errorService: ErrorService,
    httpService: HttpService,
  ) {
    // Create configuration specific to Polygon
    const config: DataProviderConfig = {
      serviceName: 'PolygonAPIService',
      baseUrl: 'https://api.polygon.io',
      apiKey: configService.get('apiProviders.polygon.apiKey'),
      apiKeyParam: 'apikey', // Polygon uses 'apikey' parameter
      requestsPerMinute: configService.get<number>(
        'apiProviders.polygon.requestsPerMinute',
      ),
      maxConcurrency: configService.get<number>(
        'apiProviders.polygon.maxConcurrency',
      ),
      timeoutMs: 60000, // 60 seconds timeout (increased from 30s)
      maxRetries: 5, // Increased retries for timeout resilience
    };

    super(configService, errorService, httpService, config);
  }

  /**
   * Get market status from Polygon API
   */
  public getMarketStatus(): Observable<PolygonMarketStatus> {
    return this.execute<PolygonMarketStatus>(
      '/v1/marketstatus/now',
      {},
      { autoPaginate: false },
    ).pipe(
      map((response) => ({
        afterHours: response.afterHours,
        earlyHours: response.earlyHours,
        market: response.market,
      })),
    );
  }

  /**
   * Get historical aggregates (bars) for a ticker with auto-pagination
   */
  public getAggregates(
    ticker: string,
    multiplier: number,
    timespan: string,
    from: string,
    to: string,
    adjusted: boolean = true,
  ): Observable<PolygonResponse<PolygonAggregateBar>> {
    const endpoint = `/v2/aggs/ticker/${ticker}/range/${multiplier}/${timespan}/${from}/${to}`;
    const params: PolygonAggregatesParams = {
      ticker,
      adjusted,
      sort: 'asc',
      limit: 50000, // Max limit to get all data
    };

    return this.execute<
      PolygonResponse<PolygonAggregateBar>,
      PolygonAggregatesParams
    >(endpoint, params, {
      autoPaginate: true, // Enable pagination for large datasets
    });
  }

  /**
   * Get previous trading day's OHLC data for a ticker
   * Retrieves the previous trading day's open, high, low, and close (OHLC) data
   * for a specified stock ticker, including volume and other key metrics.
   */
  public getPreviousDayBar(
    ticker: string,
    adjusted: boolean = true,
  ): Observable<PolygonResponse<PolygonAggregateBar>> {
    const endpoint = `/v2/aggs/ticker/${ticker}/prev`;
    const params = {
      adjusted,
    };

    return this.execute<PolygonResponse<PolygonAggregateBar>>(
      endpoint,
      params,
      {
        autoPaginate: false, // Single day's data
      },
    );
  }

  /**
   * Get ticker news from Polygon API with auto-pagination
   */
  async getTickerNews(
    ticker: string,
    daysAgo: string,
  ): Promise<PolygonResponse<PolygonTickerNews>> {
    this.logger.debug(`Fetching news for ${ticker} from ${daysAgo} onwards`);

    const params: PolygonTickerNewsParams = {
      ticker,
      'published_utc.gte': daysAgo,
      limit: 1000,
      sort: 'published_utc',
    };

    const response = await firstValueFrom(
      this.execute<PolygonResponse<PolygonTickerNews>, PolygonTickerNewsParams>(
        '/v2/reference/news',
        params,
        { autoPaginate: true }, // Enable pagination for news articles
      ),
    );

    this.logger.debug(
      `News fetched for ${ticker}: ${response.results?.length || 0} articles`,
    );
    return response;
  }

  /**
   * Get ticker financials from Polygon API
   */
  public getTickerFinancials(
    ticker: string,
  ): Observable<PolygonResponse<PolygonTickerFinancials>> {
    const params: PolygonTickerFinancialsParams = {
      ticker,
      limit: 1,
      sort: 'filing_date',
      order: 'desc',
    };

    return this.execute<
      PolygonResponse<PolygonTickerFinancials>,
      PolygonTickerFinancialsParams
    >('/vX/reference/financials', params, {
      autoPaginate: false, // Single most recent financial record
    });
  }

  /**
   * Get ticker overview/details from Polygon API
   */
  public getTickerOverview(ticker: string): Observable<PolygonTickerOverview> {
    const endpoint = `/v3/reference/tickers/${ticker}`;
    return this.execute<PolygonTickerOverview>(
      endpoint,
      {},
      {
        autoPaginate: false, // Single ticker overview
      },
    );
  }

  /**
   * Get short interest data for a specific ticker
   */
  async getTickerShortInterest(
    ticker: string,
    settlementDate?: string,
  ): Promise<PolygonShortInterest | undefined> {
    this.logger.debug(
      `Fetching short interest for ${ticker}${settlementDate ? ` on ${settlementDate}` : ''}`,
    );

    const params: PolygonShortInterestParams = {
      ticker,
      ...(settlementDate && { settlement_date: settlementDate }),
      limit: 1,
      sort: 'settlement_date.desc',
    };

    const { results } = await firstValueFrom(
      this.execute<PolygonResponse<PolygonShortInterest>>(
        '/stocks/v1/short-interest',
        params,
        { autoPaginate: false }, // Single most recent record
      ),
    );

    return results?.[0];
  }

  getTickerShortVolume(
    ticker: string,
    date: string,
  ): Observable<PolygonResponse<PolygonShortVolume>> {
    const params: PolygonShortVolumeParams = {
      ticker,
      'date.gte': date,
      limit: 10,
      sort: 'date.desc',
    };

    return this.execute<
      PolygonResponse<PolygonShortVolume>,
      PolygonShortVolumeParams
    >(
      '/stocks/v1/short-volume',
      params,
      { autoPaginate: false }, // Single day's data
    );
  }

  getSnapshot(ticker: string): Observable<PolygonTickerSnapshot> {
    const endpoint = `/v2/snapshot/locale/us/markets/stocks/tickers/${ticker}`;

    return this.execute<PolygonTickerSnapshot>(
      endpoint,
      {},
      {
        autoPaginate: false,
      },
    );
  }
}
