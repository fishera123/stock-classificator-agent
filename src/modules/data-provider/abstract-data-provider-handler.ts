import { HttpService } from '@nestjs/axios';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RateLimit, Sema } from 'async-sema';
import { AxiosError, AxiosResponse, AxiosRequestConfig } from 'axios';
import * as http from 'http';
import * as https from 'https';
import {
  Observable,
  TimeoutError,
  catchError,
  defer,
  firstValueFrom,
  from,
  map,
  retry,
  tap,
  throwError,
  timeout,
  timer,
  expand,
  takeWhile,
  reduce,
} from 'rxjs';
import { ErrorService } from '../../common/error.service';
import { calculateRetryDelay } from './data-provider.helpers';
import { DataProviderConfig } from './data-provider.types';

/**
 * Base response interface for paginated APIs
 */
interface PaginatedResponse {
  next_url?: string;
  status?: string;
  request_id?: string;
  count?: number;
  results?: any[];
}

/**
 * Base interface that covers both paginated and non-paginated responses
 */
type APIResponse = PaginatedResponse | Record<string, any>;

/**
 * Execution options for API calls
 */
interface ExecuteOptions {
  maxRetries?: number;
  autoPaginate?: boolean;
}

/**
 * Abstract base class for HTTP-based data provider services
 * Handles rate limiting, concurrency control, error handling, retry logic, and pagination
 */
export abstract class AbstractDataProviderHandler {
  protected readonly logger: Logger;
  protected readonly config: DataProviderConfig;

  // Rate limiting and concurrency control using async-sema
  private readonly semaphore: Sema;
  private readonly rateLimit: ReturnType<typeof RateLimit>;

  constructor(
    protected readonly configService: ConfigService,
    protected readonly errorService: ErrorService,
    protected readonly httpService: HttpService,
    config: DataProviderConfig,
  ) {
    this.config = config;
    this.logger = new Logger(config.serviceName);

    // Initialize semaphore for concurrency control
    this.semaphore = new Sema(config.maxConcurrency, {
      capacity: config.maxConcurrency * 2, // Prealloc space for waiting tokens
    });

    // Initialize rate limiter: requests per minute (60 second interval)
    this.rateLimit = RateLimit(config.requestsPerMinute, {
      timeUnit: 60000, // 60 seconds (1 minute)
      uniformDistribution: true, // Enforce uniform distribution over time
    });

    // Configure HTTP client with proper defaults
    this.configureHttpService();

    this.logger.debug(
      `🚀 ${config.serviceName} initialized with HTTP integration`,
    );
    this.logger.debug(
      `📊 Rate limits: ${config.requestsPerMinute} req/min, ${config.maxConcurrency} max concurrency, ${config.timeoutMs}ms timeout`,
    );
  }

  /**
   * Configure HTTP service with proper defaults and optimizations
   */
  private configureHttpService(): void {
    // Set default request configuration
    this.httpService.axiosRef.defaults.timeout = this.config.timeoutMs;
    this.httpService.axiosRef.defaults.headers.common['User-Agent'] =
      `${this.config.serviceName}/1.0 (Node.js)`;
    this.httpService.axiosRef.defaults.headers.common['Accept'] =
      'application/json';
    this.httpService.axiosRef.defaults.headers.common['Connection'] =
      'keep-alive';

    // Configure HTTP keep-alive and connection pooling
    this.httpService.axiosRef.defaults.httpAgent = new http.Agent({
      keepAlive: true,
      keepAliveMsecs: 30000, // 30 seconds
      maxSockets: this.config.maxConcurrency * 2, // Allow more sockets than concurrent requests
      maxFreeSockets: this.config.maxConcurrency,
      timeout: 60000, // 60 seconds connection timeout
    });

    // Configure HTTPS agent similarly
    this.httpService.axiosRef.defaults.httpsAgent = new https.Agent({
      keepAlive: true,
      keepAliveMsecs: 30000, // 30 seconds
      maxSockets: this.config.maxConcurrency * 2, // Allow more sockets than concurrent requests
      maxFreeSockets: this.config.maxConcurrency,
      timeout: 60000, // 60 seconds connection timeout
    });

    this.logger.debug(
      `🔧 HTTP client configured with keep-alive, connection pooling, and optimized timeouts`,
    );
  }

  /**
   * Execute API call with rate limiting, concurrency control, retry logic, and optional pagination
   * @param endpoint - The API endpoint path or full URL for pagination
   * @param params - Query parameters for the API call (ignored if endpoint is a full URL)
   * @param options - Execution options including maxRetries and autoPaginate
   * @returns Observable with API response (single page or all pages combined if autoPaginate=true)
   */
  protected execute<TReturn extends APIResponse, TParams = {}>(
    endpoint: string,
    params: TParams,
    options: ExecuteOptions = {},
  ): Observable<TReturn> {
    const { maxRetries, autoPaginate = false } = options;
    const retries = maxRetries ?? this.config.maxRetries ?? 3;

    const singleCall$ = defer(() => {
      const logPrefix = autoPaginate ? 'paginated' : 'single';
      this.logger.debug(
        `📤 Executing ${this.config.serviceName} ${logPrefix} API call: ${endpoint} with params: ${JSON.stringify(params)}. ${this.semaphore.nrWaiting()} requests waiting`,
      );

      return from(
        this.executeWithSemaphore<TReturn, TParams>(endpoint, params),
      ).pipe(
        tap((result) => {
          this.logger.debug(
            `✅ ${this.config.serviceName} API call ${endpoint} completed successfully. Result type: ${typeof result}, has data: ${!!result}`,
          );
        }),
        retry({
          count: retries,
          delay: (error, retryCount) => {
            const isRetriable = this.errorService.isRetriableError(error);

            if (!isRetriable) {
              this.logger.error(
                `❌ ${this.config.serviceName} API call ${endpoint} failed with non-retriable error: ${this.errorService.getErrorMessage(error)}`,
              );
              return throwError(() => error);
            }

            const retryDelay = calculateRetryDelay(retryCount - 1);
            const isRateLimit = this.errorService.isRateLimitError(error);
            const isDelayed = this.errorService.isApiDelayedError(error);

            const errorType = isRateLimit
              ? 'rate limit'
              : isDelayed
                ? 'API delayed'
                : 'retriable';

            this.logger.warn(
              `⏰ ${this.config.serviceName} ${errorType} error for ${endpoint} (attempt ${retryCount}/${
                retries + 1
              }). Retrying in ${retryDelay}ms...`,
            );

            return timer(retryDelay);
          },
          resetOnSuccess: true,
        }),
      );
    });

    if (!autoPaginate) {
      return singleCall$;
    }

    // Handle pagination with proper typing
    return singleCall$.pipe(
      expand((response: TReturn) => {
        // Check if response has pagination and there's a next page
        const paginatedResponse = response as PaginatedResponse;
        if (paginatedResponse.next_url) {
          this.logger.debug(
            `Fetching next page: ${paginatedResponse.next_url}`,
          );

          // Recursively call execute for next page (without autoPaginate to avoid infinite recursion)
          return this.execute(paginatedResponse.next_url, {} as TParams, {
            maxRetries: retries,
            autoPaginate: false,
          });
        }

        // No more pages - return empty observable to terminate
        return from([]);
      }),
      takeWhile((response: TReturn): response is TReturn => {
        return response && Object.keys(response).length > 0;
      }, true),
      reduce((acc: TReturn, current: TReturn) => {
        const accPaginated = acc as PaginatedResponse;
        const currentPaginated = current as PaginatedResponse;

        if (!accPaginated.results) {
          // First page
          return current;
        }

        // Combine results from all pages
        return {
          ...current,
          results: [
            ...(accPaginated.results || []),
            ...(currentPaginated.results || []),
          ],
          count: (accPaginated.count || 0) + (currentPaginated.count || 0),
        } as TReturn;
      }),
      tap((finalResponse: TReturn) => {
        const paginatedResponse = finalResponse as PaginatedResponse;
        this.logger.debug(
          `Paginated API call completed. Total results: ${paginatedResponse.results?.length || 0}`,
        );
      }),
      catchError((error) => {
        if (error instanceof TimeoutError) {
          this.logger.error(
            `${this.config.serviceName} paginated API call timed out after ${retries + 1} attempts.`,
          );
          return throwError(() => error);
        }
        return throwError(() => error);
      }),
    );
  }

  /**
   * Execute API call with semaphore-based concurrency control and rate limiting
   */
  private async executeWithSemaphore<TReturn, TParams = {}>(
    endpoint: string,
    params: TParams,
  ): Promise<TReturn> {
    this.logger.debug(`🚦 Acquiring rate limit for ${endpoint}...`);

    // Apply rate limiting first
    await this.rateLimit();

    this.logger.debug(`🔒 Acquiring semaphore token for ${endpoint}...`);

    // Acquire semaphore token for concurrency control
    const token = await this.semaphore.acquire();

    try {
      this.logger.debug(
        `🌐 Making HTTP request to ${endpoint} with params: ${JSON.stringify(params)}`,
      );

      // Execute the actual HTTP request using RxJS
      const result = await this.makeHttpRequest<TReturn, TParams>(
        endpoint,
        params,
      );

      this.logger.debug(
        `📥 Received HTTP response from ${endpoint}: ${result ? 'success' : 'no data'}`,
      );

      return result;
    } finally {
      // Always release the semaphore token
      this.semaphore.release(token);
      this.logger.debug(`🔓 Released semaphore token for ${endpoint}`);
    }
  }

  /**
   * Make HTTP request using NestJS HttpService with proper timeout and error handling
   */
  private async makeHttpRequest<TReturn, TParams = {}>(
    endpoint: string,
    params: TParams,
  ): Promise<TReturn> {
    // Check if endpoint is a full URL (for pagination) or needs base URL
    const isFullUrl = endpoint.startsWith('http');
    const fullUrl = isFullUrl ? endpoint : `${this.config.baseUrl}${endpoint}`;

    // For full URLs (pagination), we need to append the API key to the URL
    let finalUrl = fullUrl;
    if (isFullUrl) {
      // Parse the URL and add API key if not already present
      const url = new URL(fullUrl);
      if (!url.searchParams.has(this.config.apiKeyParam)) {
        url.searchParams.set(this.config.apiKeyParam, this.config.apiKey);
        finalUrl = url.toString();
      }
    }

    // Build query parameters with API key
    // For full URLs (pagination), we need to add the API key to the existing URL
    const queryParams = isFullUrl
      ? {} // Full URLs already have params, but we'll handle API key separately
      : {
          [this.config.apiKeyParam]: this.config.apiKey,
          ...params,
        };

    // Log URL with masked API key for security
    const maskedParams = isFullUrl
      ? {}
      : { ...queryParams, [this.config.apiKeyParam]: '***' };

    // Create masked URL for logging (hide API key)
    let maskedUrl = isFullUrl ? finalUrl : fullUrl;
    if (isFullUrl && maskedUrl.includes(this.config.apiKey)) {
      maskedUrl = maskedUrl.replace(this.config.apiKey, '***');
    }

    this.logger.debug(
      `🔗 Request URL: ${maskedUrl} with params: ${JSON.stringify(maskedParams)}`,
    );

    try {
      this.logger.debug(
        `⏱️ Making HTTP request with ${this.config.timeoutMs}ms timeout...`,
      );

      // Enhanced request configuration with multiple timeout types
      const requestConfig: AxiosRequestConfig = {
        ...(Object.keys(queryParams).length > 0 && { params: queryParams }),
        timeout: this.config.timeoutMs, // Total request timeout
        headers: {
          Accept: 'application/json',
          'User-Agent': `${this.config.serviceName}/1.0 (Node.js)`,
          Connection: 'keep-alive',
          // Note: Polygon API uses 'apikey' query parameter, not Bearer token
        },
        // Additional timeout configurations for better control
        maxRedirects: 5,
        validateStatus: (status) => status >= 200 && status < 300,
        // Enable compression
        decompress: true,
        // Set maximum response size (10MB)
        maxContentLength: 10 * 1024 * 1024,
        maxBodyLength: 10 * 1024 * 1024,
      };

      const response$ = this.httpService
        .get<TReturn>(finalUrl, requestConfig)
        .pipe(
          timeout(this.config.timeoutMs),
          map((response: AxiosResponse<TReturn>) => {
            return response.data;
          }),
        );

      return await firstValueFrom(response$);
    } catch (error: any) {
      this.logger.error(
        `💥 HTTP request failed for ${endpoint}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Get the number of requests currently waiting in the semaphore queue
   */
  protected getWaitingRequestsCount(): number {
    return this.semaphore.nrWaiting();
  }

  /**
   * Get service configuration for debugging
   */
  protected getConfig(): Readonly<DataProviderConfig> {
    return { ...this.config };
  }
}
