import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { Observable } from 'rxjs';
import { ErrorService } from '../../common/error.service';
import {
  FinHubInsiderTransaction,
  FinnhubCompanyNews,
  DataProviderConfig,
} from './data-provider.types';
import { AbstractDataProviderHandler } from './abstract-data-provider-handler';

// Finnhub API Response interfaces
interface FinnhubInsiderTransactionResponse {
  data: FinHubInsiderTransaction[];
  symbol: string;
}

interface FinnhubInsiderTransactionParams {
  symbol: string;
  from: string;
}

interface FinnhubCompanyNewsParams {
  symbol: string;
  from: string;
  to: string;
}

@Injectable()
export class FinnhubAPIService extends AbstractDataProviderHandler {
  constructor(
    configService: ConfigService,
    errorService: ErrorService,
    httpService: HttpService,
  ) {
    // Create configuration specific to Finnhub
    const config: DataProviderConfig = {
      serviceName: 'FinnhubAPIService',
      baseUrl: 'https://finnhub.io/api/v1',
      apiKey: configService.get('apiProviders.finHub.apiKey'),
      apiKeyParam: 'token', // Finnhub uses 'token' parameter
      requestsPerMinute: configService.get<number>(
        'apiProviders.finHub.requestsPerMinute',
      ),
      maxConcurrency: configService.get<number>(
        'apiProviders.finHub.maxConcurrency',
      ),
      timeoutMs: 10000, // 10 seconds - better aligned with 5 req/min rate limit
      maxRetries: 3,
    };

    super(configService, errorService, httpService, config);
  }

  /**
   * Get insider transactions for a specific symbol using NestJS HTTP service
   * Supports filtering by date using Finnhub API's native 'from' parameter
   * @param ticker - Stock ticker symbol
   * @param fromDate - Get transactions from this date onwards (YYYY-MM-DD format)
   * @returns Observable with insider trading data from the specified date
   */
  public getInsiderTransactions(
    ticker: string,
    fromDate: string,
  ): Observable<{ data: FinHubInsiderTransaction[] }> {
    const params: FinnhubInsiderTransactionParams = {
      symbol: ticker,
      from: fromDate,
    };

    return this.execute<
      FinnhubInsiderTransactionResponse,
      FinnhubInsiderTransactionParams
    >('/stock/insider-transactions', params, {
      autoPaginate: false, // Finnhub typically doesn't paginate this endpoint
    });
  }

  /**
   * Get company news for a specific symbol using Finnhub API
   * Supports filtering by date range
   * @param ticker - Stock ticker symbol
   * @param fromDate - Get news from this date onwards (YYYY-MM-DD format)
   * @param toDate - Get news up to this date (YYYY-MM-DD format)
   * @returns Observable with company news data for the specified date range
   */
  public getCompanyNews(
    ticker: string,
    fromDate: string,
    toDate: string,
  ): Observable<FinnhubCompanyNews[]> {
    const params: FinnhubCompanyNewsParams = {
      symbol: ticker,
      from: fromDate,
      to: toDate,
    };

    return this.execute<FinnhubCompanyNews[], FinnhubCompanyNewsParams>(
      '/company-news',
      params,
      { autoPaginate: false }, // Finnhub returns all news in single response
    );
  }
}
