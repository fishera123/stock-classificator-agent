import { Injectable, Logger } from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';
import multiline from 'multiline-ts';
import { Ticker } from '../ticker/models/ticker';
import { ClaudeService } from './claude.service';
import { LLMAnalysis } from './llm-analysis';

@Injectable()
export class LLMService {
  private readonly logger = new Logger(LLMService.name);
  constructor(private readonly claudeService: ClaudeService) {}

  async analyse(tickers: Ticker[]): Promise<Map<string, LLMAnalysis>> {
    // Convert tickers to plain objects with only the exposed fields
    const tickerData = tickers.map((ticker) => instanceToPlain(ticker));

    const userPrompt = multiline`
        Here is the list of tickers to analyze:

        <ticker_list>
        ${JSON.stringify(tickerData, null, '  ')}
        </ticker_list>

        Instructions:

        1. In your thinking block, analyze each ticker in the list within <analysis_breakdown> tags. For each ticker:
            a. Quickly review available online data (company news, analyst reports, technical analysis, financial statements, market trends, industry outlook).
            b. Note 3-5 key data points.
            c. Categorize the stock based on its market cap and recent trading activity.
            d. Briefly analyze these factors: technical patterns, growth potential, market sentiment, competitive position, risk factors, financial health, valuation.
            e. Make a preliminary preference decision (Preferred/Not preferred).
            f. Provide a 1-2 sentence reasoning for your decision.
            g. State your confidence level in your analysis (Low/Medium/High).
            h. Summarize key findings in 1-2 sentences.

        2. Rank all preferred stocks based on their potential for short-term gains.

        3. Select the top 3 preferred stocks based on your analysis and ranking.

        4. Present your final answer as a JSON object containing only the top 3 preferred stocks.


        You will NOT provide any additional free-text information other than the JSON lines in the response.
        You will NOT include any questions with the produced result (only JSON lines).
 
    `;

    const analyses = await this.claudeService.sendMessage(userPrompt);

    return new Map(analyses.map((analysis) => [analysis.ticker, analysis]));
  }
}
