import { Expose, Transform, Type } from 'class-transformer';
import { ConfidenceLevel } from './llm.types';

export class LLMAnalysis {
  @Expose()
  ticker: string;
  @Expose()
  preferred: boolean;
  @Expose()
  @Transform(({ obj }) => {
    const points = obj.key_data_points || [];
    return points.map((point: string) => point.trim());
  })
  keyDataPoints: string[];
  @Expose()
  @Transform(({ obj }) => {
    const factors = obj.factors_considered || [];
    return factors.map((factor: string) => factor.trim());
  })
  factorsConsidered: string[];
  @Expose()
  reasoning: string;
  @Expose()
  @Transform(({ obj }) => {
    const level = obj.confidence_level;
    if (level === 'High') return ConfidenceLevel.HIGH;
    if (level === 'Low') return ConfidenceLevel.LOW;
    return ConfidenceLevel.MEDIUM;
  })
  confidenceLevel: ConfidenceLevel;

  constructor(data?: Partial<LLMAnalysis>) {
    // If data is provided (manual construction), use Object.assign
    // If no data (class-transformer usage), let decorators handle the mapping
    if (data) {
      Object.assign(this, data);
    }
  }

  static handleFailure(ticker: string): LLMAnalysis {
    const defaultAnalysis = new LLMAnalysis();
    defaultAnalysis.ticker = ticker;
    defaultAnalysis.preferred = false;
    defaultAnalysis.keyDataPoints = [];
    defaultAnalysis.factorsConsidered = [];
    defaultAnalysis.reasoning = 'No AI analysis available';
    defaultAnalysis.confidenceLevel = ConfidenceLevel.LOW;

    return defaultAnalysis;
  }
}
