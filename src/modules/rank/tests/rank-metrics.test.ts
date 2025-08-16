import {
  RankedMetric,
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
} from '../rank-metric';
import { RankGrade } from '../rank.type';

describe('RankMetrics', () => {
  describe('VolumeChangeWithoutNews', () => {
    it('should assign correct grades based on volume multiplier', () => {
      expect(new VolumeChangeWithoutNews(3).grade).toBe(RankGrade.GRADE_1);
      expect(new VolumeChangeWithoutNews(5).grade).toBe(RankGrade.GRADE_1);
      expect(new VolumeChangeWithoutNews(7).grade).toBe(RankGrade.GRADE_3);
      expect(new VolumeChangeWithoutNews(10).grade).toBe(RankGrade.GRADE_3);
      expect(new VolumeChangeWithoutNews(20).grade).toBe(RankGrade.GRADE_4);
      expect(new VolumeChangeWithoutNews(30).grade).toBe(RankGrade.GRADE_4);
      expect(new VolumeChangeWithoutNews(50).grade).toBe(RankGrade.GRADE_5);
      expect(new VolumeChangeWithoutNews(100).grade).toBe(RankGrade.GRADE_5);
      expect(new VolumeChangeWithoutNews(150).grade).toBe(RankGrade.GRADE_2);
    });

    it('should generate correct descriptions', () => {
      const metric = new VolumeChangeWithoutNews(12.34);
      expect(metric.description).toBe(
        'Volume increased 12.3X vs 30-day average (no news)',
      );
    });

    it('should be valid for all grade ranges', () => {
      expect(new VolumeChangeWithoutNews(5).isValid()).toBe(true);
      expect(new VolumeChangeWithoutNews(150).isValid()).toBe(true);
    });
  });

  describe('PriceChangeWithoutNews', () => {
    it('should assign correct grades based on percentage change', () => {
      expect(new PriceChangeWithoutNews(0.05).grade).toBe(RankGrade.GRADE_1); // 5%
      expect(new PriceChangeWithoutNews(0.1).grade).toBe(RankGrade.GRADE_1); // 10%
      expect(new PriceChangeWithoutNews(0.15).grade).toBe(RankGrade.GRADE_3); // 15%
      expect(new PriceChangeWithoutNews(0.2).grade).toBe(RankGrade.GRADE_3); // 20%
      expect(new PriceChangeWithoutNews(0.25).grade).toBe(RankGrade.GRADE_4); // 25%
      expect(new PriceChangeWithoutNews(0.3).grade).toBe(RankGrade.GRADE_4); // 30%
      expect(new PriceChangeWithoutNews(0.5).grade).toBe(RankGrade.GRADE_5); // 50%
      expect(new PriceChangeWithoutNews(1.0).grade).toBe(RankGrade.GRADE_5); // 100%
      expect(new PriceChangeWithoutNews(1.5).grade).toBe(RankGrade.GRADE_2); // 150%
    });

    it('should generate correct descriptions', () => {
      const metric = new PriceChangeWithoutNews(0.1234);
      expect(metric.description).toBe('Price changed 12.3% (no news)');
    });

    it('should handle negative values correctly', () => {
      const metric = new PriceChangeWithoutNews(-0.05);
      expect(metric.description).toBe('Price changed -5.0% (no news)');
    });
  });

  describe('VolumeChangeWithNews', () => {
    it('should assign correct grades based on volume multiplier with news', () => {
      expect(new VolumeChangeWithNews(3).grade).toBe(RankGrade.GRADE_3);
      expect(new VolumeChangeWithNews(5).grade).toBe(RankGrade.GRADE_3);
      expect(new VolumeChangeWithNews(7).grade).toBe(RankGrade.GRADE_4);
      expect(new VolumeChangeWithNews(10).grade).toBe(RankGrade.GRADE_4);
      expect(new VolumeChangeWithNews(20).grade).toBe(RankGrade.GRADE_5);
      expect(new VolumeChangeWithNews(30).grade).toBe(RankGrade.GRADE_5);
      expect(new VolumeChangeWithNews(50).grade).toBe(RankGrade.GRADE_2);
      expect(new VolumeChangeWithNews(100).grade).toBe(RankGrade.GRADE_2);
      expect(new VolumeChangeWithNews(150).grade).toBe(RankGrade.GRADE_1);
    });

    it('should generate correct descriptions', () => {
      const metric = new VolumeChangeWithNews(25.67);
      expect(metric.description).toBe(
        'Volume increased 25.7X vs 30-day average (with news)',
      );
    });
  });

  describe('PriceChangeWithNews', () => {
    it('should assign correct grades based on percentage change with news', () => {
      expect(new PriceChangeWithNews(0.05).grade).toBe(RankGrade.GRADE_3); // 5%
      expect(new PriceChangeWithNews(0.1).grade).toBe(RankGrade.GRADE_3); // 10%
      expect(new PriceChangeWithNews(0.15).grade).toBe(RankGrade.GRADE_4); // 15%
      expect(new PriceChangeWithNews(0.2).grade).toBe(RankGrade.GRADE_4); // 20%
      expect(new PriceChangeWithNews(0.25).grade).toBe(RankGrade.GRADE_5); // 25%
      expect(new PriceChangeWithNews(0.3).grade).toBe(RankGrade.GRADE_5); // 30%
      expect(new PriceChangeWithNews(0.5).grade).toBe(RankGrade.GRADE_2); // 50%
      expect(new PriceChangeWithNews(1.0).grade).toBe(RankGrade.GRADE_2); // 100%
      expect(new PriceChangeWithNews(1.5).grade).toBe(RankGrade.GRADE_1); // 150%
    });

    it('should handle negative values (declines) correctly', () => {
      expect(new PriceChangeWithNews(-0.2).grade).toBe(RankGrade.GRADE_1); // -20% decline
      expect(new PriceChangeWithNews(-0.5).grade).toBe(RankGrade.GRADE_1); // -50% decline
    });

    it('should generate correct descriptions', () => {
      const metric = new PriceChangeWithNews(0.456);
      expect(metric.description).toBe('Price changed 45.6% (with news)');
    });
  });

  describe('FloatRatio', () => {
    it('should assign correct grades based on float percentage', () => {
      expect(new FloatRatio(0.1).grade).toBe(RankGrade.GRADE_1); // 10%
      expect(new FloatRatio(0.19).grade).toBe(RankGrade.GRADE_1); // 19%
      expect(new FloatRatio(0.3).grade).toBe(RankGrade.GRADE_3); // 30%
      expect(new FloatRatio(0.4).grade).toBe(RankGrade.GRADE_3); // 40%
      expect(new FloatRatio(0.45).grade).toBe(RankGrade.GRADE_4); // 45%
      expect(new FloatRatio(0.5).grade).toBe(RankGrade.GRADE_4); // 50%
      expect(new FloatRatio(0.7).grade).toBe(RankGrade.GRADE_5); // 70%
      expect(new FloatRatio(0.9).grade).toBe(RankGrade.GRADE_5); // 90%
      expect(new FloatRatio(0.95).grade).toBe(RankGrade.GRADE_2); // 95%
    });

    it('should generate correct descriptions', () => {
      const metric = new FloatRatio(0.3456);
      expect(metric.description).toBe(
        'Float ratio: 34.6% of outstanding shares',
      );
    });
  });

  describe('InsiderOwnership', () => {
    it('should assign correct grades based on insider ownership percentage', () => {
      expect(new InsiderOwnership(0.05).grade).toBe(RankGrade.GRADE_2); // 5%
      expect(new InsiderOwnership(0.1).grade).toBe(RankGrade.GRADE_5); // 10%
      expect(new InsiderOwnership(0.3).grade).toBe(RankGrade.GRADE_5); // 30%
      expect(new InsiderOwnership(0.4).grade).toBe(RankGrade.GRADE_4); // 40%
      expect(new InsiderOwnership(0.49).grade).toBe(RankGrade.GRADE_4); // 49%
      expect(new InsiderOwnership(0.5).grade).toBe(RankGrade.GRADE_3); // 50%
      expect(new InsiderOwnership(0.6).grade).toBe(RankGrade.GRADE_3); // 60%
      expect(new InsiderOwnership(0.7).grade).toBe(RankGrade.GRADE_3); // 70%
      expect(new InsiderOwnership(0.8).grade).toBe(RankGrade.GRADE_1); // 80%
    });

    it('should generate correct descriptions', () => {
      const metric = new InsiderOwnership(0.2345);
      expect(metric.description).toBe('Insider ownership: 23.5%');
    });
  });

  describe('ShortTermVolumeGrowth', () => {
    it('should assign correct grades based on short-term volume growth', () => {
      expect(new ShortTermVolumeGrowth(3).grade).toBe(RankGrade.GRADE_1);
      expect(new ShortTermVolumeGrowth(5).grade).toBe(RankGrade.GRADE_1);
      expect(new ShortTermVolumeGrowth(7).grade).toBe(RankGrade.GRADE_3);
      expect(new ShortTermVolumeGrowth(10).grade).toBe(RankGrade.GRADE_3);
      expect(new ShortTermVolumeGrowth(20).grade).toBe(RankGrade.GRADE_4);
      expect(new ShortTermVolumeGrowth(30).grade).toBe(RankGrade.GRADE_4);
      expect(new ShortTermVolumeGrowth(50).grade).toBe(RankGrade.GRADE_5);
      expect(new ShortTermVolumeGrowth(100).grade).toBe(RankGrade.GRADE_5);
      expect(new ShortTermVolumeGrowth(150).grade).toBe(RankGrade.GRADE_2);
    });

    it('should generate correct descriptions', () => {
      const metric = new ShortTermVolumeGrowth(15.67);
      expect(metric.description).toBe('7-day avg volume 15.7X vs 4-week avg');
    });
  });

  describe('AIPreference', () => {
    it('should assign correct grades based on AI preference', () => {
      expect(new AIPreference(1).grade).toBe(RankGrade.GRADE_5); // Truthy value
      expect(new AIPreference(0).grade).toBe(RankGrade.GRADE_1); // Falsy value
    });

    it('should generate correct descriptions', () => {
      expect(new AIPreference(1).description).toBe('AI preference: Yes');
      expect(new AIPreference(0).description).toBe('AI preference: No');
    });
  });

  describe('AverageVolume', () => {
    it('should assign correct grades based on average volume', () => {
      expect(new AverageVolume(50_000).grade).toBe(RankGrade.GRADE_1);
      expect(new AverageVolume(100_000).grade).toBe(RankGrade.GRADE_2);
      expect(new AverageVolume(200_000).grade).toBe(RankGrade.GRADE_2);
      expect(new AverageVolume(300_000).grade).toBe(RankGrade.GRADE_3);
      expect(new AverageVolume(500_000).grade).toBe(RankGrade.GRADE_3);
      expect(new AverageVolume(750_000).grade).toBe(RankGrade.GRADE_4);
      expect(new AverageVolume(1_000_000).grade).toBe(RankGrade.GRADE_4);
      expect(new AverageVolume(2_000_000).grade).toBe(RankGrade.GRADE_5);
    });

    it('should generate correct descriptions', () => {
      const metric = new AverageVolume(1_234_567);
      expect(metric.description).toBe('30-day avg volume: 1,234,567');
    });
  });

  describe('MarketCap', () => {
    it('should assign correct grades based on market cap', () => {
      expect(new MarketCap(500_000).grade).toBe(RankGrade.GRADE_1); // $500K
      expect(new MarketCap(1_000_000).grade).toBe(RankGrade.GRADE_4); // $1M
      expect(new MarketCap(5_000_000).grade).toBe(RankGrade.GRADE_4); // $5M
      expect(new MarketCap(25_000_000).grade).toBe(RankGrade.GRADE_5); // $25M
      expect(new MarketCap(50_000_000).grade).toBe(RankGrade.GRADE_5); // $50M
      expect(new MarketCap(100_000_000).grade).toBe(RankGrade.GRADE_3); // $100M
      expect(new MarketCap(200_000_000).grade).toBe(RankGrade.GRADE_3); // $200M
      expect(new MarketCap(300_000_000).grade).toBe(RankGrade.GRADE_2); // $300M
    });

    it('should generate correct descriptions for large values', () => {
      const metric = new MarketCap(150_000_000);
      expect(metric.description).toBe('Market cap: $150.0M');
    });

    it('should generate correct descriptions for small values', () => {
      const metric = new MarketCap(750_000);
      expect(metric.description).toBe('Market cap: $750,000');
    });
  });

  describe('RankingMetrics', () => {
    let rankingMetrics: RankingMetrics;

    beforeEach(() => {
      rankingMetrics = new RankingMetrics(
        new VolumeChangeWithoutNews(10),
        new PriceChangeWithoutNews(0.15),
        new VolumeChangeWithNews(25),
        new PriceChangeWithNews(0.3),
        new FloatRatio(0.35),
        new InsiderOwnership(0.45),
        new ShortTermVolumeGrowth(15),
        new AIPreference(1),
        new AverageVolume(500_000),
        new MarketCap(25_000_000),
      );
    });

    it('should validate all metrics correctly', () => {
      expect(rankingMetrics.validateAll()).toBe(true);
    });

    it('should return all metrics as an array', () => {
      const metrics = rankingMetrics.getAllMetrics();
      expect(metrics).toHaveLength(10);
      expect(metrics[0]).toBeInstanceOf(VolumeChangeWithoutNews);
      expect(metrics[1]).toBeInstanceOf(PriceChangeWithoutNews);
      expect(metrics[2]).toBeInstanceOf(VolumeChangeWithNews);
      expect(metrics[3]).toBeInstanceOf(PriceChangeWithNews);
      expect(metrics[4]).toBeInstanceOf(FloatRatio);
      expect(metrics[5]).toBeInstanceOf(InsiderOwnership);
      expect(metrics[6]).toBeInstanceOf(ShortTermVolumeGrowth);
      expect(metrics[7]).toBeInstanceOf(AIPreference);
      expect(metrics[8]).toBeInstanceOf(AverageVolume);
      expect(metrics[9]).toBeInstanceOf(MarketCap);
    });

    it('should provide access to individual metrics', () => {
      expect(rankingMetrics.volumeChangeWithoutNews.value).toBe(10);
      expect(rankingMetrics.priceChangeWithoutNews.value).toBe(0.15);
      expect(rankingMetrics.volumeChangeWithNews.value).toBe(25);
      expect(rankingMetrics.priceChangeWithNews.value).toBe(0.3);
      expect(rankingMetrics.floatRatio.value).toBe(0.35);
      expect(rankingMetrics.insiderOwnership.value).toBe(0.45);
      expect(rankingMetrics.shortTermVolumeGrowth.value).toBe(15);
      expect(rankingMetrics.aiPreference.value).toBe(true);
      expect(rankingMetrics.averageVolume.value).toBe(500_000);
      expect(rankingMetrics.marketCap.value).toBe(25_000_000);
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero values correctly', () => {
      expect(new VolumeChangeWithoutNews(0).grade).toBe(RankGrade.GRADE_1);
      expect(new PriceChangeWithoutNews(0).grade).toBe(RankGrade.GRADE_1);
      expect(new FloatRatio(0).grade).toBe(RankGrade.GRADE_1);
      expect(new InsiderOwnership(0).grade).toBe(RankGrade.GRADE_2);
      expect(new AverageVolume(0).grade).toBe(RankGrade.GRADE_1);
      expect(new MarketCap(0).grade).toBe(RankGrade.GRADE_1);
    });

    it('should handle boundary values correctly', () => {
      // Test exact boundary values
      expect(new VolumeChangeWithoutNews(5).grade).toBe(RankGrade.GRADE_1);
      expect(new VolumeChangeWithoutNews(5.1).grade).toBe(RankGrade.GRADE_3);
      expect(new PriceChangeWithoutNews(0.1).grade).toBe(RankGrade.GRADE_1);
      expect(new PriceChangeWithoutNews(0.11).grade).toBe(RankGrade.GRADE_3);
    });

    it('should handle very large values', () => {
      expect(new VolumeChangeWithoutNews(1000).grade).toBe(RankGrade.GRADE_2);
      expect(new PriceChangeWithoutNews(10).grade).toBe(RankGrade.GRADE_2);
      expect(new MarketCap(1_000_000_000).grade).toBe(RankGrade.GRADE_2);
    });
  });

  describe('RankedMetric Base Class', () => {
    // Create a concrete implementation for testing
    class TestMetric extends RankedMetric<number> {
      protected calculateGrade(): RankGrade {
        return this.value > 50 ? RankGrade.GRADE_5 : RankGrade.GRADE_1;
      }

      protected generateDescription(): string {
        return `Test metric: ${this.value}`;
      }
    }

    it('should provide correct grade value', () => {
      const metric = new TestMetric(75);
      expect(metric.getGradeValue()).toBe(RankGrade.GRADE_5);
    });

    it('should validate grades correctly', () => {
      expect(new TestMetric(25).isValid()).toBe(true);
      expect(new TestMetric(75).isValid()).toBe(true);
    });

    it('should generate correct description and grade', () => {
      const metric = new TestMetric(42);
      expect(metric.description).toBe('Test metric: 42');
      expect(metric.grade).toBe(RankGrade.GRADE_1);
    });
  });
});
