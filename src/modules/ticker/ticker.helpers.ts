import { NOT_AVAILABLE, Ticker } from './models/ticker';
import { IMarketStatus } from '@polygon.io/client-js';
import { Logger } from '@nestjs/common';

/**
 * Check if ticker meets market cap criteria (must be under the maximum threshold)
 */
export function meetsMarketCapCriteria(
  ticker: Ticker,
  maxMarketCap: number,
  logger: Logger,
): boolean {
  if (ticker.marketCap === NOT_AVAILABLE) {
    logger.log(
      `❌ Filtering out ${ticker.ticker}: Invalid market cap (${ticker.marketCap})`,
    );
    return false;
  }

  const currentMarketCap = Number(ticker.marketCap);

  if (currentMarketCap >= maxMarketCap) {
    logger.log(
      `❌ Filtering out ${ticker.ticker}: Market cap $${(
        currentMarketCap / 1_000_000
      ).toFixed(2)}M >= $300M (too large)`,
    );
    return false;
  }

  logger.log(
    `✅ Keeping ${ticker.ticker}: Market cap $${(
      currentMarketCap / 1_000_000
    ).toFixed(2)}M < $300M`,
  );

  return true;
}

/*
  * Check if the market is open
  * @param marketStatus - {
        "nasdaq": "open",
        "nyse": "open",
        "otc": "open"
    }
  * @returns True if the market is open, false otherwise
  */
export function isMarketOpen(marketStatus: IMarketStatus): boolean {
  const exchanges = marketStatus.exchanges;

  return !Object.values(exchanges).some((status) => status === 'closed');
}
