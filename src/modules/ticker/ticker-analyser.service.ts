import { Injectable, Logger } from '@nestjs/common';
import { Observable, forkJoin, map, catchError, of } from 'rxjs';
import {
  PolygonAggregateBar,
  PolygonResponse,
} from '../data-provider/data-provider.types';
import { PolygonAPIService } from '../data-provider/polygon.service';
import { Ticker } from './models/ticker';
import { dayjs } from 'src/common/utils/dayjs';

@Injectable()
export class TickerAnalyserService {
  private readonly logger = new Logger(TickerAnalyserService.name);

  constructor(private readonly polygonAPIService: PolygonAPIService) {}

  analyzeTickerForRegularHours(
    ticker: Ticker,
    start: string,
    end: string,
  ): Observable<Ticker> {
    console.log('🔍 Analyzing ticker for regular hours');
    return this.getHistoricalData(ticker.ticker, start, end).pipe(
      map(({ results: aggregates30 }) => {
        // Return null for empty data
        if (aggregates30.length === 0) {
          this.logger.debug(`❌ No data for ${ticker.ticker}`);
          return null;
        }

        // Calculate volume metrics using helper
        const volumeMetrics = this.calculateVolumeMetrics(aggregates30);

        // Get current and previous day bars
        const todayBar = aggregates30[aggregates30.length - 1];
        const prevBar = aggregates30[aggregates30.length - 2];

        // Current day volume and volume growth
        const todayVol = todayBar.v;
        const volumeGrowth =
          volumeMetrics.avg30 > 0 ? todayVol / volumeMetrics.avg30 - 1 : 0;

        // Calculate price growth
        const priceGrowth = (todayBar.c - prevBar.c) / prevBar.c;

        // Set all ticker properties using helper
        this.setTickerProperties(ticker, {
          todayVolume: todayVol,
          volumeMetrics,
          volumeGrowth,
          todayClose: todayBar.c,
          prevClose: prevBar.c,
          todayOpen: todayBar.o,
          todayHigh: todayBar.h,
          todayLow: todayBar.l,
          priceGrowth,
          isPreMarket: false,
        });

        return ticker;
      }),
      catchError((error) => {
        this.logger.error(
          `❌ Failed to process regular hours data for ${ticker.ticker}: ${error.message}`,
        );
        return of(null);
      }),
    );
  }

  analyzeTickerForPreMarket(
    ticker: Ticker,
    thirtyDaysAgo: string,
    today: string,
  ): Observable<Ticker> {
    return forkJoin({
      currentDayData: this.getCurrentDayBars(ticker.ticker),
      previousDayData: this.getPreviousDayBars(ticker.ticker),
      historicalData: this.getHistoricalData(
        ticker.ticker,
        thirtyDaysAgo,
        today,
      ),
    }).pipe(
      map(({ historicalData, currentDayData, previousDayData }) => {
        console.log('currentDayData', currentDayData);

        if (!historicalData || !previousDayData) {
          this.logger.debug(
            `❌ No historical data or previous day data for ${ticker.ticker}`,
          );
          return null;
        }

        // Extract data arrays
        const currentDayBars = currentDayData?.results || [];
        const previousDayBars = previousDayData.results;

        if (!previousDayBars?.length) {
          this.logger.debug(
            `❌ Missing previous day bars for ${ticker.ticker}`,
          );
          return null;
        }

        // Get previous day close
        const previousDayBar = previousDayBars[previousDayBars.length - 1];
        const previousClosePrice = previousDayBar.c;

        let todayVolume: number;
        let todayOpen: number;
        let todayHigh: number;
        let todayLow: number;
        let todayClose: number;

        if (!currentDayBars.length) {
          return null;
        }

        todayVolume = currentDayBars.reduce((sum, bar) => sum + bar.v, 0);
        todayOpen = currentDayBars[0].o;
        todayHigh = Math.max(...currentDayBars.map((bar) => bar.h));
        todayLow = Math.min(...currentDayBars.map((bar) => bar.l));
        todayClose = currentDayBars[currentDayBars.length - 1].c;

        // Calculate volume metrics using helper
        const historicalBars = historicalData.results || [];
        const volumeMetrics = this.calculateVolumeMetrics(historicalBars);

        // Calculate volume growth
        const volumeGrowth =
          volumeMetrics.avg30 > 0 ? todayVolume / volumeMetrics.avg30 - 1 : 0;

        // Calculate price growth
        const priceGrowth =
          (todayClose - previousClosePrice) / previousClosePrice;

        this.logger.debug(
          `✅ Pre-market analysis for ${ticker.ticker}: volume=${todayVolume}, price=${todayClose}, growth=${(priceGrowth * 100).toFixed(2)}%`,
        );

        // Set all ticker properties using helper
        this.setTickerProperties(ticker, {
          todayVolume,
          volumeMetrics,
          volumeGrowth,
          todayClose,
          prevClose: previousClosePrice,
          todayOpen,
          todayHigh,
          todayLow,
          priceGrowth,
          isPreMarket: true,
        });

        return ticker;
      }),
      catchError((error) => {
        this.logger.error(
          `❌ Failed to process pre-market data for ${ticker.ticker}: ${error.message}`,
        );
        return of(null);
      }),
    );
  }

  /**
   * Calculate volume metrics from historical data
   */
  private calculateVolumeMetrics(historicalBars: PolygonAggregateBar[]) {
    const vols = historicalBars.map((d) => d.v);
    const avg30 = vols.reduce((sum, vol) => sum + vol, 0) / vols.length;

    // Calculate 7-day and 4-week averages
    const recentVols = vols.slice(-7);
    const avg7Days =
      recentVols.reduce((sum, v) => sum + v, 0) / recentVols.length;

    const fourWeekVols = vols.slice(-27, -7); // 20 trading days before the last 7
    const avg4Weeks =
      fourWeekVols.reduce((sum, v) => sum + v, 0) / fourWeekVols.length;

    // Calculate short-term volume growth (7-day avg vs 4-week avg)
    const shortTermVolumeGrowth = avg4Weeks > 0 ? avg7Days / avg4Weeks : 0;

    return {
      avg30,
      avg7Days,
      avg4Weeks,
      shortTermVolumeGrowth,
    };
  }

  /**
   * Set ticker properties with calculated metrics
   */
  private setTickerProperties(
    ticker: Ticker,
    params: {
      todayVolume: number;
      volumeMetrics: ReturnType<typeof this.calculateVolumeMetrics>;
      volumeGrowth: number;
      todayClose: number;
      prevClose: number;
      todayOpen: number;
      todayHigh: number;
      todayLow: number;
      priceGrowth: number;
      isPreMarket: boolean;
    },
  ): void {
    // Set volume metrics
    ticker.todayVol = params.todayVolume;
    ticker.avg30 = params.volumeMetrics.avg30;
    ticker.avg7Days = params.volumeMetrics.avg7Days;
    ticker.avg4Weeks = params.volumeMetrics.avg4Weeks;
    ticker.shortTermVolumeGrowth = params.volumeMetrics.shortTermVolumeGrowth;
    ticker.volumeGrowth = params.volumeGrowth;

    // Set price metrics
    ticker.todayClose = params.todayClose;
    ticker.prevClose = params.prevClose;
    ticker.todayOpen = params.todayOpen;
    ticker.todayHigh = params.todayHigh;
    ticker.todayLow = params.todayLow;
    ticker.priceGrowth = params.priceGrowth;

    // Set analysis type flag
    ticker.isPreMarket = params.isPreMarket;

    // Calculate market cap if shares outstanding is available
    if (ticker.sharesOutstanding) {
      ticker.marketCap = params.todayClose * Number(ticker.sharesOutstanding);
    }
  }

  private getHistoricalData(
    ticker: string,
    start: string,
    end: string,
  ): Observable<PolygonResponse<PolygonAggregateBar>> {
    return this.polygonAPIService.getAggregates(ticker, 1, 'day', start, end);
  }

  private getCurrentDayBars(
    ticker: string,
  ): Observable<PolygonResponse<PolygonAggregateBar>> {
    const et = 'America/New_York';
    const now = dayjs().tz(et);

    // Full pre-market window: 4:00 AM to 9:30 AM ET
    const start = now.hour(4).minute(0).second(0).millisecond(0);
    // End at 9:30 AM ET (market open)
    const end = now.hour(9).minute(30).second(0).millisecond(0);

    // Debug logging
    const startUTC = start.utc();
    const endUTC = end.utc();
    const startTimestampMs = start.valueOf();
    const endTimestampMs = end.valueOf();
    const startTimestampSec = Math.floor(startTimestampMs / 1000);
    const endTimestampSec = Math.floor(endTimestampMs / 1000);

    // Try with milliseconds first (current approach)
    return this.polygonAPIService.getAggregates(
      ticker,
      1,
      'minute',
      startTimestampSec.toString(),
      endTimestampSec.toString(),
    );
  }

  private getPreviousDayBars(
    ticker: string,
  ): Observable<PolygonResponse<PolygonAggregateBar>> {
    return this.polygonAPIService.getPreviousDayBar(ticker);
  }
}
