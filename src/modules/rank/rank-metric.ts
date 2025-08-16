import { RankGrade } from './rank.type';

const MILLION = 1_000_000;
const HUNDRED_THOUSAND = 100_000;
/**
 * Abstract base class for all ranked metrics
 */
export abstract class RankedMetric<T = number> {
  readonly grade: RankGrade;
  readonly description: string;

  constructor(readonly value: T) {
    this.grade = this.calculateGrade();
    this.description = this.generateDescription();
  }

  /**
   * Calculate the grade based on the metric's specific rules
   */
  protected abstract calculateGrade(): RankGrade;

  /**
   * Generate a human-readable description of the metric
   */
  protected abstract generateDescription(): string;

  /**
   * Validate that the grade is within acceptable range
   */
  isValid(): boolean {
    return this.grade >= RankGrade.GRADE_1 && this.grade <= RankGrade.GRADE_5;
  }

  /**
   * Get the numeric grade value
   */
  getGradeValue(): number {
    return this.grade;
  }
}

/**
 * Volume change without news d / 30 day average
 * Current day's volume vs. 30-day average trading volume
 */
export class VolumeChangeWithoutNews extends RankedMetric {
  protected calculateGrade(): RankGrade {
    if (this.value <= 5) return RankGrade.GRADE_1;
    if (this.value <= 10) return RankGrade.GRADE_3;
    if (this.value <= 30) return RankGrade.GRADE_4;
    if (this.value <= 100) return RankGrade.GRADE_5;
    return RankGrade.GRADE_2; // Over 100X
  }

  protected generateDescription(): string {
    return `Volume increased ${this.value.toFixed(
      1,
    )}X vs 30-day average (no news)`;
  }
}

/**
 * Price change without news d/d
 */
export class PriceChangeWithoutNews extends RankedMetric {
  protected calculateGrade(): RankGrade {
    const percentage = this.value * 100; // Convert to percentage
    if (percentage <= 10) return RankGrade.GRADE_1;
    if (percentage <= 20) return RankGrade.GRADE_3;
    if (percentage <= 30) return RankGrade.GRADE_4;
    if (percentage <= 100) return RankGrade.GRADE_5;
    return RankGrade.GRADE_2; // Over 100%
  }

  protected generateDescription(): string {
    return `Price changed ${(this.value * 100).toFixed(1)}% (no news)`;
  }
}

/**
 * Volume change with news d / 30 day average
 * Current day's volume vs. 30-day average trading volume (when news present)
 */
export class VolumeChangeWithNews extends RankedMetric {
  protected calculateGrade(): RankGrade {
    if (this.value > 100) return RankGrade.GRADE_1;
    if (this.value > 30) return RankGrade.GRADE_2;
    if (this.value <= 5) return RankGrade.GRADE_3;
    if (this.value <= 10) return RankGrade.GRADE_4;
    return RankGrade.GRADE_5; // 10X-30X
  }

  protected generateDescription(): string {
    return `Volume increased ${this.value.toFixed(
      1,
    )}X vs 30-day average (with news)`;
  }
}

/**
 * Price change with news d/d
 */
export class PriceChangeWithNews extends RankedMetric {
  protected calculateGrade(): RankGrade {
    const percentage = this.value * 100; // Convert to percentage
    if (percentage > 100 || percentage < 0) return RankGrade.GRADE_1; // Big gains OR declines
    if (percentage > 30) return RankGrade.GRADE_2;
    if (percentage <= 10) return RankGrade.GRADE_3;
    if (percentage <= 20) return RankGrade.GRADE_4;
    return RankGrade.GRADE_5; // 20-30%
  }

  protected generateDescription(): string {
    return `Price changed ${(this.value * 100).toFixed(1)}% (with news)`;
  }
}

/**
 * Shares float ratio vs outstanding shares
 */
export class FloatRatio extends RankedMetric {
  protected calculateGrade(): RankGrade {
    const percentage = this.value * 100; // Convert to percentage
    if (percentage < 20) return RankGrade.GRADE_1;
    if (percentage <= 40) return RankGrade.GRADE_3;
    if (percentage <= 50) return RankGrade.GRADE_4;
    if (percentage <= 90) return RankGrade.GRADE_5;
    return RankGrade.GRADE_2; // >90%
  }

  protected generateDescription(): string {
    return `Float ratio: ${(this.value * 100).toFixed(
      1,
    )}% of outstanding shares`;
  }
}

/**
 * Insider ownership ratio
 */
export class InsiderOwnership extends RankedMetric {
  protected calculateGrade(): RankGrade {
    const percentage = this.value * 100; // Convert to percentage
    if (percentage > 70) return RankGrade.GRADE_1;
    if (percentage >= 50) return RankGrade.GRADE_3;
    if (percentage >= 40) return RankGrade.GRADE_4;
    if (percentage >= 10) return RankGrade.GRADE_5;
    return RankGrade.GRADE_2; // <10%
  }

  protected generateDescription(): string {
    return `Insider ownership: ${(this.value * 100).toFixed(1)}%`;
  }
}

/**
 * Average daily traded volume last 7 days vs weekly average 4 weeks
 * Average of last 7 trading days' volume vs. average of 4 weeks (20 trading days) immediately preceding those 7 days
 */
export class ShortTermVolumeGrowth extends RankedMetric {
  protected calculateGrade(): RankGrade {
    if (this.value <= 5) return RankGrade.GRADE_1;
    if (this.value <= 10) return RankGrade.GRADE_3;
    if (this.value <= 30) return RankGrade.GRADE_4;
    if (this.value <= 100) return RankGrade.GRADE_5;
    return RankGrade.GRADE_2; // Over 100X
  }

  protected generateDescription(): string {
    return `7-day avg volume ${this.value.toFixed(1)}X vs 4-week avg`;
  }
}

/**
 * AI preference from Anthropic Claude
 */
export class AIPreference extends RankedMetric {
  protected calculateGrade(): RankGrade {
    return Boolean(this.value) ? RankGrade.GRADE_5 : RankGrade.GRADE_1;
  }

  protected generateDescription(): string {
    return `AI preference: ${this.value ? 'Yes' : 'No'}`;
  }
}

/**
 * 30 days average traded volume
 * Average of last 30 trading days' volume
 */
export class AverageVolume extends RankedMetric {
  protected calculateGrade(): RankGrade {
    if (this.value < HUNDRED_THOUSAND) return RankGrade.GRADE_1;
    if (this.value <= 2 * HUNDRED_THOUSAND) return RankGrade.GRADE_2;
    if (this.value <= 5 * HUNDRED_THOUSAND) return RankGrade.GRADE_3;
    if (this.value <= MILLION) return RankGrade.GRADE_4;
    return RankGrade.GRADE_5; // > 1M
  }

  protected generateDescription(): string {
    return `30-day avg volume: ${this.value.toLocaleString()}`;
  }
}

/**
 * Current market cap
 */
export class MarketCap extends RankedMetric {
  protected calculateGrade(): RankGrade {
    if (this.value < MILLION) return RankGrade.GRADE_1;
    if (this.value <= 5 * MILLION) return RankGrade.GRADE_4;
    if (this.value <= 50 * MILLION) return RankGrade.GRADE_5;
    if (this.value <= 200 * MILLION) return RankGrade.GRADE_3;
    return RankGrade.GRADE_2; // >200M
  }

  protected generateDescription(): string {
    if (this.value >= MILLION) {
      return `Market cap: $${(this.value / MILLION).toFixed(1)}M`;
    }
    return `Market cap: $${this.value.toLocaleString()}`;
  }
}

/**
 * Collection of all ranking metrics for a ticker
 */
export class RankingMetrics {
  constructor(
    readonly volumeChangeWithoutNews: VolumeChangeWithoutNews,
    readonly priceChangeWithoutNews: PriceChangeWithoutNews,
    readonly volumeChangeWithNews: VolumeChangeWithNews,
    readonly priceChangeWithNews: PriceChangeWithNews,
    readonly floatRatio: FloatRatio,
    readonly insiderOwnership: InsiderOwnership,
    readonly shortTermVolumeGrowth: ShortTermVolumeGrowth,
    readonly aiPreference: AIPreference,
    readonly averageVolume: AverageVolume,
    readonly marketCap: MarketCap,
  ) {}

  /**
   * Validate all metrics
   */
  validateAll(): boolean {
    const metrics = [
      this.volumeChangeWithoutNews,
      this.priceChangeWithoutNews,
      this.volumeChangeWithNews,
      this.priceChangeWithNews,
      this.floatRatio,
      this.insiderOwnership,
      this.shortTermVolumeGrowth,
      this.aiPreference,
      this.averageVolume,
      this.marketCap,
    ];

    return metrics.every((metric) => metric.isValid());
  }

  /**
   * Get all metrics as an array
   */
  getAllMetrics(): RankedMetric[] {
    return [
      this.volumeChangeWithoutNews,
      this.priceChangeWithoutNews,
      this.volumeChangeWithNews,
      this.priceChangeWithNews,
      this.floatRatio,
      this.insiderOwnership,
      this.shortTermVolumeGrowth,
      this.aiPreference,
      this.averageVolume,
      this.marketCap,
    ];
  }
}
