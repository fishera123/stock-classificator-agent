import { z } from 'zod';

export enum ConfidenceLevel {
  LOW = 'Low',
  MEDIUM = 'Medium',
  HIGH = 'High',
}

export interface LLMAnalysisOutput {
  ticker: string;
  preferred: boolean;
  keyDataPoints: string[];
  factorsConsidered: string[];
  reasoning: string;
  confidenceLevel: ConfidenceLevel;
}

export interface ExecutionContext {
  metrics: {
    tokens: {
      input: number;
      output: number;
    };
  };
  output: {
    verbose?: boolean;
  };
}

export interface OpenAIConfig {
  modelName?: string;
  responseFormat?: string;
  prompts?: {
    system: string;
    user: string;
  };
  maxContinueTokens?: number;
  temperature?: number;
}
