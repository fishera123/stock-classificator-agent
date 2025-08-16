import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { TimeoutError } from 'rxjs';

@Injectable()
export class ErrorService {
  private readonly logger: Logger = new Logger(ErrorService.name);
  constructor() {}

  getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message.toLowerCase();
    }

    if (
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof (error as Record<string, unknown>).message === 'string'
    ) {
      return (error as Record<string, unknown>).message as string;
    }

    return String(error).toLowerCase();
  }

  isHttpError(error: unknown): error is { response: { status: number } } {
    return (
      typeof error === 'object' &&
      error !== null &&
      'response' in error &&
      typeof (error as Record<string, unknown>).response === 'object' &&
      (error as Record<string, unknown>).response !== null &&
      'status' in
        ((error as Record<string, unknown>).response as Record<
          string,
          unknown
        >) &&
      typeof (
        (error as Record<string, unknown>).response as Record<string, unknown>
      ).status === 'number'
    );
  }

  isRateLimitError(error: unknown): boolean {
    if (this.isHttpError(error) && error.response?.status === 429) {
      return true;
    }
    return false;
  }

  /**
   * Check if error is due to API delayed status (retriable)
   */
  isApiDelayedError(error: unknown): boolean {
    const message = this.getErrorMessage(error);
    return (
      message.includes('api_delayed') || message.includes('delayed status')
    );
  }

  /**
   * Check if error is retriable (rate limit or API delayed)
   */
  isRetriableError(error: unknown): boolean {
    return this.isRateLimitError(error) || this.isApiDelayedError(error);
  }

  /**
   * Handle HTTP errors with consistent error processing
   */
  handleHttpError(error: AxiosError | TimeoutError, endpoint: string): never {
    if (error instanceof TimeoutError) {
      throw new Error(`API timeout`);
    }

    if (error.response) {
      // The request was made and the server responded with a status code
      const status = error.response.status;
      const statusText = error.response.statusText;
      let errorMessage = `HTTP ${status}: ${statusText}`;

      try {
        const errorData = error.response.data as any;
        if (errorData?.error || errorData?.message) {
          errorMessage = errorData.error || errorData.message || errorMessage;
        }
      } catch {
        // If response data is not JSON, use the status text
      }

      this.logger.error(`❌ API error: ${errorMessage}`);
      throw new Error(errorMessage);
    } else if (error.request) {
      // The request was made but no response was received
      this.logger.error(`💥 No response received from ${endpoint}`);
      throw new Error(`No response received from API`);
    } else {
      // Something happened in setting up the request
      this.logger.error(
        `💥 HTTP request setup failed for ${endpoint}: ${error.message}`,
      );
      throw error;
    }
  }
}
