import { Injectable, Logger } from '@nestjs/common';
import { Ticker, NOT_AVAILABLE } from '../ticker/models/ticker';
import { WeightedRankMatrix } from './rank-matrix';
import {
  VolumeChangeWithoutNews,
  PriceChangeWithoutNews,
  VolumeChangeWithNews,
  PriceChangeWithNews,
  FloatRatio,
  InsiderOwnership,
  ShortTermVolumeGrowth,
  AIPreference,
  AverageVolume,
  MarketCap,
  RankingMetrics,
} from './rank-metric';

@Injectable()
export class RankService {
  private readonly logger = new Logger(RankService.name);

  constructor() {}

  /**
   * Calculate comprehensive ranking for a ticker using weighted scoring
   * Formula: Final Score = Σ (Grade_i * Weight_i)
   *
   * @param ticker - Ticker object containing all necessary data for ranking
   * @returns WeightedRankMatrix with calculated scores and detailed breakdown
   */
  calculateRank(ticker: Ticker): WeightedRankMatrix {
    try {
      // Extract and validate data from ticker
      const marketCapValue = this.parseNumericValue(ticker.marketCap);
      const sharesFloatValue = this.parseNumericValue(ticker.sharesFloat) / 100; // Convert percentage to decimal
      const insiderOwnershipValue =
        this.parseNumericValue(ticker.insiderOwndership) / 100; // Convert percentage to decimal

      // Determine if there's recent news (affects weighting matrix selection)
      const hasRecentNews = ticker.hasNews();

      this.logger.debug(
        `Calculating rank for ${ticker.ticker} (${
          hasRecentNews ? 'with' : 'without'
        } news)`,
      );

      // Create metrics based on news presence - different metrics for different weighting systems
      let volumeChangeWithoutNews: VolumeChangeWithoutNews;
      let priceChangeWithoutNews: PriceChangeWithoutNews;
      let volumeChangeWithNews: VolumeChangeWithNews;
      let priceChangeWithNews: PriceChangeWithNews;

      if (hasRecentNews) {
        // With news: Use "with news" variants (different grading scale)
        volumeChangeWithNews = new VolumeChangeWithNews(
          ticker.volumeGrowth || 0,
        );
        priceChangeWithNews = new PriceChangeWithNews(ticker.priceGrowth || 0);

        // Create dummy "without news" metrics (won't be used in weighting)
        volumeChangeWithoutNews = new VolumeChangeWithoutNews(0);
        priceChangeWithoutNews = new PriceChangeWithoutNews(0);

        this.logger.debug(
          `Using "with news" metrics for ${ticker.ticker}: ` +
            `Volume grade ${volumeChangeWithNews.grade}, Price grade ${priceChangeWithNews.grade}`,
        );
      } else {
        // Without news: Use "without news" variants (different grading scale)
        volumeChangeWithoutNews = new VolumeChangeWithoutNews(
          ticker.volumeGrowth || 0,
        );
        priceChangeWithoutNews = new PriceChangeWithoutNews(
          ticker.priceGrowth || 0,
        );

        // Create dummy "with news" metrics (won't be used in weighting)
        volumeChangeWithNews = new VolumeChangeWithNews(0);
        priceChangeWithNews = new PriceChangeWithNews(0);

        this.logger.debug(
          `Using "without news" metrics for ${ticker.ticker}: ` +
            `Volume grade ${volumeChangeWithoutNews.grade}, Price grade ${priceChangeWithoutNews.grade}`,
        );
      }

      // Common metrics (used regardless of news presence)
      const floatRatio = new FloatRatio(sharesFloatValue);
      const insiderOwnership = new InsiderOwnership(insiderOwnershipValue);
      const shortTermVolumeGrowth = new ShortTermVolumeGrowth(
        ticker.shortTermVolumeGrowth || 0,
      );
      const marketCap = new MarketCap(marketCapValue);
      const aiPreference = new AIPreference(
        ticker.llmAnalysis.preferred ? 1 : 0,
      );

      const averageVolume = new AverageVolume(ticker.avg30 || 0);

      // Compose all metrics into collection
      const metrics = new RankingMetrics(
        volumeChangeWithoutNews,
        priceChangeWithoutNews,
        volumeChangeWithNews,
        priceChangeWithNews,
        floatRatio,
        insiderOwnership,
        shortTermVolumeGrowth,
        aiPreference,
        averageVolume,
        marketCap,
      );

      // Validate all metrics before creating matrix
      if (!metrics.validateAll()) {
        this.logger.warn(`Some metrics for ${ticker.ticker} failed validation`);
      }

      // Create weighted ranking matrix with automatic score calculation
      const weightedMatrix = new WeightedRankMatrix(
        ticker.ticker,
        metrics,
        hasRecentNews,
      );

      this.logger.debug(
        `Rank calculated for ${ticker.ticker}: ` +
          `Overall=${weightedMatrix.overallScore.toFixed(2)}, ` +
          `Weighted=${weightedMatrix.weightedScore.score.toFixed(2)}, ` +
          `News=${hasRecentNews}, ` +
          `Price=$${ticker.todayClose?.toFixed(2) || '0.00'}`,
      );

      return weightedMatrix;
    } catch (error) {
      this.logger.error(
        `Failed to calculate rank for ${ticker.ticker}: ${error.message}`,
      );
      throw new Error(
        `Ranking calculation failed for ${ticker.ticker}: ${error.message}`,
      );
    }
  }

  /**
   * Parse numeric value from string, handling "NA" and empty values
   * @param value - String value that may contain "NA" or be undefined
   * @returns Parsed number or 0 for invalid values
   */
  private parseNumericValue(value: string | undefined): number {
    if (!value || value === NOT_AVAILABLE) {
      return 0;
    }

    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }

  /**
   * Calculate AI preference for a ticker
   * TODO: Replace with actual AI analysis integration
   *
   * @param ticker - Ticker to analyze
   * @returns AI preference result
   */
  private calculateAIPreference(ticker: Ticker): number {
    // Placeholder logic - replace with actual AI integration
    // For now, use simple heuristics based on available data

    const hasPositiveGrowth =
      (ticker.volumeGrowth || 0) > 1 && (ticker.priceGrowth || 0) > 0;
    const hasRecentNews = ticker.news && ticker.news.length > 0;
    const hasPositiveNewssentiment = ticker.news?.some(
      (news) => news.sentiment === 'positive' || news.sentiment === 'bullish',
    );

    // Simple scoring: prefer stocks with growth, news, and positive sentiment
    const preferenceScore = [
      hasPositiveGrowth,
      hasRecentNews,
      hasPositiveNewssentiment,
    ].filter(Boolean).length;

    // Prefer if 2 or more positive indicators
    return preferenceScore >= 2 ? 1 : 0;
  }

  /**
   * Calculate rankings for multiple tickers
   * @param tickers - Array of tickers to rank
   * @returns Array of weighted rank matrices sorted by weighted score (descending)
   */
  calculateBulkRankings(tickers: Ticker[]): WeightedRankMatrix[] {
    this.logger.log(`Calculating rankings for ${tickers.length} tickers...`);

    const rankings = tickers
      .map((ticker) => {
        try {
          return this.calculateRank(ticker);
        } catch (error) {
          this.logger.warn(
            `Skipping ${ticker.ticker} due to ranking error: ${error.message}`,
          );
          return null;
        }
      })
      .filter((ranking): ranking is WeightedRankMatrix => ranking !== null)
      .sort((a, b) => b.weightedScore.score - a.weightedScore.score); // Sort by weighted score descending

    this.logger.log(
      `Successfully calculated rankings for ${rankings.length} tickers`,
    );

    return rankings;
  }
}
