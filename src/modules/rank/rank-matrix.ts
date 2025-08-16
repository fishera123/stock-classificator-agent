import { RankGrade, WeightPercentage } from './rank.type';
import { RankingMetrics } from './rank-metric';

export class WeightingMatrix {
  volumeChange: WeightPercentage = 0.4;
  priceChange: WeightPercentage = 0.2;
  floatRatio: WeightPercentage = 0.05;
  insiderOwnership: WeightPercentage = 0.05;
  shortTermVolumeGrowth: WeightPercentage = 0.05;
  aiPreference: WeightPercentage = 0.1;
  averageVolume: WeightPercentage = 0.05;
  marketCap: WeightPercentage = 0.1;

  constructor() {
    if (!this.isValidWeightSum()) {
      throw new Error('Weights must sum to 1.0 (100%)');
    }
  }

  getWeightSum(): number {
    return (
      this.volumeChange +
      this.priceChange +
      this.floatRatio +
      this.insiderOwnership +
      this.shortTermVolumeGrowth +
      this.aiPreference +
      this.averageVolume +
      this.marketCap
    );
  }

  protected isValidWeightSum(): boolean {
    const sum = this.getWeightSum();

    return Math.abs(sum - 1.0) < 0.001; // Allow for floating point precision
  }
}

/**
 * Weighted score calculation result
 */
export class WeightedScore {
  constructor(
    public readonly score: number,
    public readonly hasNews: boolean,
    public readonly contributions: Map<
      string,
      {
        grade: RankGrade;
        weight: WeightPercentage;
        contribution: number;
        description: string;
      }
    >,
  ) {}

  /**
   * Get contributions as a readable string
   */
  public getContributionsString(): string {
    const contributions: string[] = [];
    this.contributions.forEach((contrib, metric) => {
      contributions.push(
        `${metric}: Grade ${contrib.grade} × ${(contrib.weight * 100).toFixed(
          0,
        )}% = ${contrib.contribution.toFixed(2)}`,
      );
    });
    return contributions.join('\n');
  }

  /**
   * Get the highest contributing metric
   */
  public getTopContributor(): { metric: string; contribution: number } | null {
    let topMetric: string | null = null;
    let topContribution = 0;

    this.contributions.forEach((contrib, metric) => {
      if (contrib.contribution > topContribution) {
        topContribution = contrib.contribution;
        topMetric = metric;
      }
    });

    return topMetric
      ? { metric: topMetric, contribution: topContribution }
      : null;
  }
}

/**
 * Complete ranking matrix for a ticker
 */
export class RankMatrix {
  readonly overallScore: number;
  readonly calculatedAt: Date;

  constructor(
    readonly ticker: string,
    readonly metrics: RankingMetrics,
  ) {
    this.calculatedAt = new Date();
    this.overallScore = this.calculateOverallScore();
  }

  /**
   * Calculate overall score as average of all grades
   */
  private calculateOverallScore(): number {
    const allMetrics = this.metrics.getAllMetrics();
    const sum = allMetrics.reduce(
      (total, metric) => total + metric.getGradeValue(),
      0,
    );
    return sum / allMetrics.length;
  }

  /**
   * Calculate weighted score based on news presence
   */
  public calculateWeightedScore(hasNews: boolean): WeightedScore {
    const contributions = new Map<
      string,
      {
        grade: RankGrade;
        weight: WeightPercentage;
        contribution: number;
        description: string;
      }
    >();
    const weights = new WeightingMatrix();

    // Helper function to calculate and store contribution
    const addContribution = (
      metricName: string,
      grade: RankGrade,
      weight: WeightPercentage,
      description: string,
    ): number => {
      const contribution = grade * weight;
      contributions.set(metricName, {
        grade,
        weight,
        contribution,
        description,
      });
      return contribution;
    };

    let totalScore = 0;

    // Volume and Price metrics - conditional based on news presence
    if (hasNews) {
      totalScore += addContribution(
        'volumeChangeWithNews',
        this.metrics.volumeChangeWithNews.grade,
        weights.volumeChange,
        this.metrics.volumeChangeWithNews.description,
      );
      totalScore += addContribution(
        'priceChangeWithNews',
        this.metrics.priceChangeWithNews.grade,
        weights.priceChange,
        this.metrics.priceChangeWithNews.description,
      );
    } else {
      totalScore += addContribution(
        'volumeChangeWithoutNews',
        this.metrics.volumeChangeWithoutNews.grade,
        weights.volumeChange,
        this.metrics.volumeChangeWithoutNews.description,
      );
      totalScore += addContribution(
        'priceChangeWithoutNews',
        this.metrics.priceChangeWithoutNews.grade,
        weights.priceChange,
        this.metrics.priceChangeWithoutNews.description,
      );
    }

    // Common metrics - same regardless of news presence
    totalScore += addContribution(
      'floatRatio',
      this.metrics.floatRatio.grade,
      weights.floatRatio,
      this.metrics.floatRatio.description,
    );
    totalScore += addContribution(
      'insiderOwnership',
      this.metrics.insiderOwnership.grade,
      weights.insiderOwnership,
      this.metrics.insiderOwnership.description,
    );
    totalScore += addContribution(
      'shortTermVolumeGrowth',
      this.metrics.shortTermVolumeGrowth.grade,
      weights.shortTermVolumeGrowth,
      this.metrics.shortTermVolumeGrowth.description,
    );
    totalScore += addContribution(
      'aiPreference',
      this.metrics.aiPreference.grade,
      weights.aiPreference,
      this.metrics.aiPreference.description,
    );
    totalScore += addContribution(
      'averageVolume',
      this.metrics.averageVolume.grade,
      weights.averageVolume,
      this.metrics.averageVolume.description,
    );
    totalScore += addContribution(
      'marketCap',
      this.metrics.marketCap.grade,
      weights.marketCap,
      this.metrics.marketCap.description,
    );

    return new WeightedScore(totalScore, hasNews, contributions);
  }

  /**
   * Validate the entire ranking matrix
   */
  isValid(): boolean {
    return this.metrics.validateAll();
  }

  /**
   * Get a summary string of the ranking
   */
  getSummary(): string {
    return `${this.ticker}: Overall Score ${this.overallScore.toFixed(
      2,
    )}/5.0 (${this.calculatedAt.toISOString()})`;
  }
}

/**
 * Enhanced ranking matrix with weighted scoring
 */
export class WeightedRankMatrix extends RankMatrix {
  readonly weightedScore: WeightedScore;

  constructor(
    ticker: string,
    metrics: RankingMetrics,
    readonly hasRecentNews: boolean,
  ) {
    super(ticker, metrics);
    this.weightedScore = this.calculateWeightedScore(hasRecentNews);
  }

  /**
   * Get a comprehensive summary including weighted score
   */
  getFullSummary(): string {
    const baseSummary = this.getSummary();
    const weightedInfo = `Weighted Score: ${this.weightedScore.score.toFixed(
      2,
    )}/5.0 (${this.weightedScore.hasNews ? 'with' : 'without'} news)`;

    return `${baseSummary}\n${weightedInfo}`;
  }
}

/**
 * Default weighting matrices as constants
 */
export const DEFAULT_WEIGHTS = new WeightingMatrix();
