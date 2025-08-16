import { Injectable, Logger } from '@nestjs/common';
import { filter, from, lastValueFrom, mergeMap, tap, toArray } from 'rxjs';
import { Ticker } from './models/ticker';
import { TickerAnalyserService } from './ticker-analyser.service';
import { dayjs } from '../../common/utils/dayjs';
import { meetsMarketCapCriteria } from 'src/modules/ticker/ticker.helpers';

const MAX_MARKET_CAP = 300_000_000; // 300 million

@Injectable()
export class TickerMetricsService {
  private readonly logger = new Logger(TickerMetricsService.name);
  constructor(private readonly tickerAnalyserService: TickerAnalyserService) {}

  async calculateTickerMetrics(
    tickers: Ticker[],
    isPreMarket: boolean,
  ): Promise<Ticker[]> {
    this.logger.log(
      `📊 Analyzing ${tickers.length} tickers for ${isPreMarket ? 'pre-market' : 'regular hours'} metrics...`,
    );

    const end = dayjs().format('YYYY-MM-DD');
    const start = dayjs().businessDaysSubtract(30).format('YYYY-MM-DD');

    let processedCount = 0;

    const analyzedTickers = await lastValueFrom(
      from(tickers).pipe(
        // Process each ticker with RxJS analyzeTicker - call appropriate method based on isPreMarket flag
        mergeMap((ticker) => {
          const analyzeMethod = isPreMarket
            ? this.tickerAnalyserService.analyzeTickerForPreMarket(
                ticker,
                start,
                end,
              )
            : this.tickerAnalyserService.analyzeTickerForRegularHours(
                ticker,
                start,
                end,
              );

          return analyzeMethod.pipe(
            tap(() => {
              processedCount++;
              if (
                processedCount % 50 === 0 ||
                processedCount === tickers.length
              ) {
                this.logger.log(
                  `🔍 Analyzed ${processedCount}/${tickers.length} tickers`,
                );
              }
            }),
          );
        }),
        // Filter out nulls and invalid data
        filter(
          (analysis): analysis is Ticker =>
            analysis !== null && analysis.avg30 > 0 && analysis.prevClose > 0,
        ),
        // Filter by market cap criteria
        filter((ticker) => {
          const meetsCriteria = meetsMarketCapCriteria(
            ticker,
            MAX_MARKET_CAP,
            this.logger,
          );
          return meetsCriteria;
        }),
        // Collect all valid results
        toArray(),
        tap((filteredTickers) => {
          this.logger.log(
            `✅ Filtered to ${filteredTickers.length} tickers with market cap < $300M`,
          );
          if (filteredTickers.length === 0) {
            throw new Error('No tickers meet the market cap criteria');
          }
        }),
      ),
    );

    // Now get top metrics and assign groups
    return this.getTopMetrics(analyzedTickers, isPreMarket);
  }

  getTopMetrics(tickers: Ticker[], isPreMarket: boolean): Ticker[] {
    // Use different top counts based on analysis type
    const topCount = isPreMarket ? 10 : 20;

    // Sort and get top performers by each metric
    const topByVolume = [...tickers]
      .sort((a, b) => b.volumeGrowth - a.volumeGrowth)
      .slice(0, topCount);

    const topByPrice = [...tickers]
      .sort((a, b) => b.priceGrowth - a.priceGrowth)
      .slice(0, topCount);

    // Create sets for faster lookup
    const volumeSet = new Set(topByVolume.map((t) => t.ticker));
    const priceSet = new Set(topByPrice.map((t) => t.ticker));

    // Process all tickers that made it to either top list
    const uniqueTickersArray = [...topByVolume, ...topByPrice].reduce(
      (acc, ticker) => {
        if (!acc.some((t) => t.ticker === ticker.ticker)) {
          // Reset groups array
          ticker.groups = [];

          // Add appropriate groups
          if (volumeSet.has(ticker.ticker)) {
            ticker.groups.push(`top${topCount}volume`);
          }
          if (priceSet.has(ticker.ticker)) {
            ticker.groups.push(`top${topCount}price`);
          }

          acc.push(ticker);
        }
        return acc;
      },
      [],
    );

    this.logger.log(
      `🏆 Top ${isPreMarket ? 'pre-market' : 'regular hours'} performers identified:`,
    );
    this.logger.log(
      `   • Volume leaders: ${topByVolume.length} (top ${topCount})`,
    );
    this.logger.log(
      `   • Price leaders: ${topByPrice.length} (top ${topCount})`,
    );
    this.logger.log(`   • Unique tickers: ${uniqueTickersArray.length}`);

    return uniqueTickersArray;
  }
}
