import { Exclude, Expose, Transform } from 'class-transformer';
import {
  FinHubInsiderTransaction,
  PolygonTickerNews,
  PolygonShortInterest,
  PolygonShortVolume,
} from '../../data-provider/data-provider.types';
import { LLMAnalysis } from '../../llm/llm-analysis';
import { WeightedRankMatrix } from '../../rank/rank-matrix';
import {
  InsiderTransaction,
  TickerFinance,
  TickerNews,
  TickerShortInterest,
  TickerShortVolume,
} from '../ticker.types';
import { PolygonTickerFinancials } from '../../data-provider/data-provider.types';

export const NOT_AVAILABLE = 'NA';

export class Ticker {
  @Expose()
  isPreMarket: boolean;

  @Expose()
  ticker: string;

  @Expose()
  exchange: string;

  @Expose()
  name: string;

  @Expose()
  volumeGrowth: number;

  @Expose()
  todayVol: number;

  @Expose()
  avg30: number;

  @Expose()
  avg7Days: number;

  @Expose()
  avg4Weeks: number;

  @Expose()
  shortTermVolumeGrowth: number;

  @Expose()
  priceGrowth: number;

  @Expose()
  prevClose: number;

  @Expose()
  todayHigh: number;

  @Expose()
  todayOpen: number;

  @Expose()
  todayLow: number;

  @Expose()
  todayClose: number;

  @Expose()
  industry: string;

  @Expose()
  groups: string[] = [];

  @Transform(({ value }) => {
    if (!value || value.length === 0)
      return 'No insider transactions available';
    return value
      .map(
        (transaction: InsiderTransaction) =>
          `${transaction.name}: ${transaction.description} - ${transaction.shareNumber} shares (${transaction.change > 0 ? '+' : ''}${transaction.change}) on ${transaction.date}`,
      )
      .join('; ');
  })
  @Expose()
  insiderTransactions: InsiderTransaction[] = [];

  @Transform(({ value }) => {
    if (!value || value.length === 0) return [];
    return value.map((newsItem: TickerNews) => ({
      title: newsItem.title,
      description: newsItem.description,
    }));
  })
  @Expose()
  news: TickerNews[] = [];

  @Exclude()
  finance: TickerFinance | null = null;

  @Exclude()
  llmAnalysis: LLMAnalysis;

  @Exclude()
  rank: WeightedRankMatrix;

  @Exclude()
  shortInterest: TickerShortInterest | null = null;

  @Exclude()
  shortVolume: TickerShortVolume[] = [];

  @Exclude()
  private _marketCap: string;
  @Exclude()
  private _sharesFloat: string; // float as % of current shares outstanding
  @Exclude()
  private _sharesOutstanding: string; // total shares
  @Exclude()
  private _insiderOwndership: string;

  constructor(data: Partial<Ticker>) {
    Object.assign(this, data);
  }

  set marketCap(value: number | undefined) {
    this.setValue(value, '_marketCap');
  }

  @Expose()
  get marketCap(): string {
    return this._marketCap;
  }

  set sharesFloat(value: number | undefined) {
    this.setValue(value, '_sharesFloat');
  }

  @Expose()
  get sharesFloat(): string {
    return this._sharesFloat;
  }

  set sharesOutstanding(value: number | undefined) {
    this.setValue(value, '_sharesOutstanding');
  }

  @Expose()
  get sharesOutstanding(): string {
    return this._sharesOutstanding;
  }

  set insiderOwndership(value: number | undefined) {
    this.setValue(value, '_insiderOwndership');
  }

  @Expose()
  get insiderOwndership(): string {
    return this._insiderOwndership;
  }

  private setValue(value: number | undefined, key: string) {
    this[key] = value ? value.toString() : NOT_AVAILABLE;
  }

  setInsiderTransactions(transactions: FinHubInsiderTransaction[]): this {
    this.insiderTransactions = transactions.map((transaction) => ({
      name: transaction.name,
      shareNumber: transaction.share,
      change: transaction.change,
      description: transaction.transactionCode,
      date: transaction.transactionDate,
    }));
    return this;
  }

  setTickerNews(newsResults: PolygonTickerNews[]): this {
    this.news = newsResults.map((news) => {
      const insights =
        news.insights?.find((insight) =>
          insight.ticker.includes(this.ticker),
        ) ?? null;

      return {
        url: news.article_url || news.amp_url,
        description: news.description,
        sentiment: insights?.sentiment ?? null,
        sentimentReasoning: insights?.sentiment_reasoning ?? null,
        keywords: news.keywords,
        title: news.title,
      };
    });
    return this;
  }

  setTickerFinance(results: PolygonTickerFinancials[]): this {
    if (!results || results.length === 0) {
      // Set all financial data to null when no results available
      this.finance = null;
      return this;
    }

    const firstResult = results[0];
    if (!firstResult || !firstResult.financials) {
      // Set all financial data to null when no financials data
      this.finance = null;
      return this;
    }

    const { financials } = firstResult;

    // Helper function to safely get financial data or return null
    const safeGet = (path: any) => {
      try {
        return path || null;
      } catch {
        return null;
      }
    };

    // Set financial data with safe access, using null for missing data
    this.finance = {
      revenues: safeGet(financials.income_statement?.revenues),
      netIncomeLoss: safeGet(financials.income_statement?.net_income_loss),
      dilutedEarningsPerShare: safeGet(
        financials.income_statement?.diluted_earnings_per_share,
      ),
      netCashFlowFromOperatingActivities: safeGet(
        financials.cash_flow_statement?.net_cash_flow_from_operating_activities,
      ),
      netCashFlowFromInvestingActivities: safeGet(
        financials.cash_flow_statement?.net_cash_flow_from_investing_activities,
      ),
      netCashFlowFromFinancingActivities: safeGet(
        financials.cash_flow_statement?.net_cash_flow_from_financing_activities,
      ),
      netCashFlow: safeGet(financials.cash_flow_statement?.net_cash_flow),
      assets: safeGet(financials.balance_sheet?.total_assets),
      liabilities: safeGet(financials.balance_sheet?.total_liabilities),
      equity: safeGet(financials.balance_sheet?.total_equity),
    };
    return this;
  }

  setShortInterest(
    shortInterestData: PolygonShortInterest | null,
    shortFloat: number | null,
  ): this {
    this.shortInterest = {
      avgDailyVolume: shortInterestData?.avg_daily_volume,
      daysToCover: shortInterestData?.days_to_cover,
      settlementDate: shortInterestData?.settlement_date,
      shortInterest: shortInterestData?.short_interest,
      shortFloat,
    };
    return this;
  }

  setShortVolume(shortVolumeData: PolygonShortVolume[]): this {
    this.shortVolume = shortVolumeData.map((shortVolume) => ({
      date: shortVolume.date,
      shortVolume: shortVolume.short_volume,
      shortRatio: shortVolume.short_volume_ratio,
      totalVolume: shortVolume.total_volume,
    }));
    return this;
  }

  hasNews(): boolean {
    return this.news.length > 0 || this.insiderTransactions.length > 0;
  }
}
