import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Inject } from '@nestjs/common';
import { Logger } from 'winston';

@Injectable()
export class LoggerService implements NestLoggerService {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {}

  log(message: any, context?: string) {
    this.logger.info(message, { context });
  }

  error(message: any, trace?: string, context?: string) {
    this.logger.error(message, { context, stack: trace });
  }

  warn(message: any, context?: string) {
    this.logger.warn(message, { context });
  }

  debug(message: any, context?: string) {
    this.logger.debug(message, { context });
  }

  verbose(message: any, context?: string) {
    this.logger.verbose(message, { context });
  }

  // Additional helper methods for ticker analysis
  tickerInfo(ticker: string, message: string, data?: any) {
    this.logger.info(`[${ticker}] ${message}`, {
      context: 'TickerAnalysis',
      ticker,
      data,
    });
  }

  tickerError(ticker: string, message: string, error?: any) {
    this.logger.error(`[${ticker}] ${message}`, {
      context: 'TickerAnalysis',
      ticker,
      error: error?.message || error,
      stack: error?.stack,
    });
  }

  tickerDebug(ticker: string, message: string, data?: any) {
    this.logger.debug(`[${ticker}] ${message}`, {
      context: 'TickerAnalysis',
      ticker,
      data,
    });
  }

  // Performance logging
  performance(operation: string, duration: number, context?: string) {
    this.logger.info(`⏱️ ${operation} completed in ${duration}ms`, {
      context: context || 'Performance',
      operation,
      duration,
    });
  }

  // Data flow logging
  dataFlow(stage: string, count: number, context?: string) {
    this.logger.info(`📊 ${stage}: processed ${count} items`, {
      context: context || 'DataFlow',
      stage,
      count,
    });
  }
}
