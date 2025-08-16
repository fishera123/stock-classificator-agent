import { Ticker } from '../ticker/models/ticker';
import { IMarketStatus } from '@polygon.io/client-js';

export interface TickerMetrics {
  topByVolume: Ticker[];
  topByPrice: Ticker[];
  uniqueTickers: Map<string, Ticker>;
}

export interface FinHubInsiderTransaction {
  name: string;
  share: number;
  change: number;
  filingDate: string;
  transactionDate: string;
  transactionCode: string;
  transactionPrice: number;
}

export interface FinnhubCompanyNews {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
}

type Publisher = {
  favicon_url?: string;
  homepage_url?: string;
  logo_url?: string;
  name?: string;
};

export type Insights = {
  sentiment: string;
  sentiment_reasoning: string;
  ticker: string[];
};

export interface PolygonTickerNews {
  amp_url?: string;
  article_url?: string;
  author?: string;
  description?: string;
  id: string;
  image_url?: string;
  keywords?: string[];
  published_utc: string;
  publisher: Publisher;
  tickers: string[];
  title: string;
  insights?: Insights[];
}

export interface PolygonMarketStatus {
  afterHours?: boolean;
  currencies?: {
    fx?: string;
    crypto?: string;
  };
  earlyHours?: boolean;
  exchanges?: {
    nyse?: string;
    nasdaq?: string;
    otc?: string;
  };
  market?: string;
  serverTime?: string;
}

export interface PolygonShortInterest {
  avg_daily_volume?: number;
  days_to_cover?: number;
  settlement_date?: string;
  short_interest?: number;
  ticker?: string;
}

export interface PolygonResponse<T> {
  next_url?: string;
  request_id?: string;
  results?: T[];
  status?: string;
  count?: number;
}

/**
 * Configuration interface for data provider services
 */
export interface DataProviderConfig {
  serviceName: string;
  baseUrl: string;
  apiKey: string;
  apiKeyParam: string; // 'token' for Finnhub, 'apikey' for Polygon
  requestsPerMinute: number;
  maxConcurrency: number;
  timeoutMs: number;
  maxRetries?: number;
}

export interface PolygonTickerFinancialsParams {
  ticker: string;
  limit: number;
  sort: string;
  order: string;
}

export interface PolygonTableInfo {
  formula?: string;
  label: string;
  order: number;
  unit: string;
  value: number;
  xpath?: string;
}

export interface PolygonFinancials {
  balance_sheet?: { [key: string]: PolygonTableInfo };
  cash_flow_statement?: { [key: string]: PolygonTableInfo };
  comprehensive_income?: { [key: string]: PolygonTableInfo };
  income_statement?: { [key: string]: PolygonTableInfo };
}

export interface PolygonTickerFinancials {
  cik: string;
  company_name: string;
  end_date: string;
  filing_date: string;
  financials: PolygonFinancials;
  fiscal_period: string;
  fiscal_year: string;
  source_filing_file_url: string;
  source_filing_url: string;
  start_date: string;
}

export interface PolygonTickerOverview {
  request_id?: string;
  results?: {
    active?: boolean;
    address?: {
      address1?: string;
      city?: string;
      state?: string;
      postal_code?: string;
    };
    branding?: {
      icon_url?: string;
      logo_url?: string;
    };
    cik?: number;
    composite_figi?: string;
    currency_name?: string;
    description?: string;
    homepage_url?: string;
    list_date?: string;
    locale?: string;
    market?: string;
    market_cap?: number;
    name?: string;
    phone_number?: string;
    primary_exchange?: string;
    round_lot?: number;
    share_class_figi?: string;
    share_class_shares_outstanding?: number;
    sic_code?: number;
    sic_description?: string;
    ticker?: string;
    ticker_root?: string;
    total_employees?: number;
    type?: string;
    weighted_shares_outstanding?: number;
    source_feed?: string;
  };
  status?: string;
}

// Polygon API Response interfaces
export interface PolygonMarketStatusResponse {
  afterHours: boolean;
  market: string;
}

export interface PolygonAggregatesParams {
  ticker: string;

  adjusted?: boolean;
  sort?: string;
  limit?: number;
}

export interface PolygonTickerNewsParams {
  ticker: string;
  'published_utc.gte'?: string;
  limit?: number;
  sort?: string;
}

export interface PolygonShortInterestParams {
  ticker: string;
  settlement_date?: string;
  limit?: number;
  sort?: string;
}

export interface PolygonAggregateBar {
  c: number; // close
  h: number; // high
  l: number; // low
  n: number; // number of transactions
  o: number; // open
  t: number; // timestamp
  v: number; // volume
  vw: number; // volume weighted average price
}

export interface PolygonShortVolume {
  adf_short_volume: number;
  adf_short_volume_exempt: number;
  date: string;
  exempt_volume: number;
  nasdaq_carteret_short_volume: number;
  nasdaq_carteret_short_volume_exempt: number;
  nasdaq_chicago_short_volume: number;
  nasdaq_chicago_short_volume_exempt: number;
  non_exempt_volume: number;
  nyse_short_volume: number;
  nyse_short_volume_exempt: number;
  short_volume: number;
  short_volume_ratio: number;
  ticker: string;
  total_volume: number;
}

export interface PolygonShortVolumeParams {
  ticker: string;
  'date.gte'?: string;
  limit?: number;
  sort?: string;
}

export interface PolygonTickerSnapshot {
  request_id: string;
  status: string;
  ticker: {
    day: {
      c: number;
      h: number;
      l: number;
      o: number;
      v: number;
      vw: number;
    };
    lastQuote: {
      P: number;
      S: number;
      p: number;
      s: number;
      t: number;
    };
    lastTrade: {
      c: [number, number];
      i: string;
      p: number;
      s: number;
      t: number;
      x: number;
    };
    min: {
      av: number;
      c: number;
      h: number;
      l: number;
      n: number;
      o: number;
      t: number;
      v: number;
      vw: number;
    };
    prevDay: {
      c: number;
      h: number;
      l: number;
      o: number;
      v: number;
      vw: number;
    };
    ticker: string;
    todaysChange: number;
    todaysChangePerc: number;
    updated: number;
  };
}
