export interface InsiderTransaction {
  name: string;
  shareNumber: number;
  change: number;
  description: string;
  date: string;
}

export interface TickerNews {
  url: string;
  description: string;
  sentiment: string | null;
  sentimentReasoning: string | null;
  keywords: string[];
  title: string;
}

interface TableInfo {
  order: number;
  unit: string;
  value: number;
}

export interface TickerFinance {
  revenues: TableInfo;
  netIncomeLoss: TableInfo;
  dilutedEarningsPerShare: TableInfo;
  netCashFlowFromOperatingActivities: TableInfo;
  netCashFlowFromInvestingActivities: TableInfo;
  netCashFlowFromFinancingActivities: TableInfo;
  netCashFlow: TableInfo;
  assets: TableInfo;
  liabilities: TableInfo;
  equity: TableInfo;
}

export interface TickerShortInterest {
  avgDailyVolume?: number;
  daysToCover?: number;
  settlementDate?: string;
  shortInterest?: number;
  shortFloat?: number;
}

export interface TickerShortVolume {
  date: string;
  shortVolume: number;
  shortRatio: number;
  totalVolume: number;
}
