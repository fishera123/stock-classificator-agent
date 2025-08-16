import Anthropic from '@anthropic-ai/sdk';
import {
  MessageCreateParamsNonStreaming,
  Message,
} from '@anthropic-ai/sdk/resources/messages';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import multiline from 'multiline-ts';
import { LLMAnalysis } from './llm-analysis';

@Injectable()
export class ClaudeService {
  private readonly client: Anthropic;
  private static readonly defaultConfig = {
    model: 'claude-sonnet-4-20250514',
    maxTokens: 20_000,
    temperature: 0.5,
  };

  private readonly logger = new Logger(ClaudeService.name);

  constructor(private readonly configService: ConfigService) {
    this.client = new Anthropic({
      apiKey: this.configService.get('llm.claude.apiKey'),
    });
  }

  async sendMessage(userPrompt: string): Promise<LLMAnalysis[]> {
    // Phase 1: Research with web search
    this.logger.log('🔍 Phase 1: Researching stocks with web search...');
    const researchResults = await this.researchPhase(userPrompt);

    // Phase 2: Structure the results
    this.logger.log(
      '📊 Phase 2: Converting research to structured analysis...',
    );
    const analyses = await this.structuringPhase(researchResults);

    return analyses;
  }

  private async researchPhase(userPrompt: string): Promise<string> {
    const params = this.getResearchParams(userPrompt);

    const tokenCount = await this.countTokens(params);
    this.logger.log(`Research phase token count: ${tokenCount}`);

    const stream = this.client.messages
      .stream({
        ...params,
        max_tokens: ClaudeService.defaultConfig.maxTokens,
        temperature: ClaudeService.defaultConfig.temperature,
      })
      .on('text', (text) => {
        process.stdout.write(text);
      })
      .on('streamEvent', (event) => {
        if (
          event.type === 'content_block_start' &&
          event.content_block.type === 'web_search_tool_result'
        ) {
          process.stdout.write('\n[Web search started...]');
        }
      });

    const message = await stream.finalMessage();

    this.logger.log('\n\nResearch phase usage:');
    this.logger.log(`Input tokens: ${message.usage.input_tokens}`);
    this.logger.log(`Output tokens: ${message.usage.output_tokens}`);

    if (message.usage.server_tool_use) {
      this.logger.log(
        `Web search requests: ${message.usage.server_tool_use.web_search_requests}`,
      );
    }

    // Extract the text content from the research
    const textContent = message.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    return textContent;
  }

  private async structuringPhase(
    researchResults: string,
  ): Promise<LLMAnalysis[]> {
    this.logger.log(
      `📝 Research results length: ${researchResults.length} chars`,
    );

    const params = this.getStructuringParams(researchResults);

    const message = await this.client.messages.create({
      ...params,
      max_tokens: ClaudeService.defaultConfig.maxTokens,
      temperature: 0.1, // Lower temperature for consistent formatting
    });

    this.logger.log('\nStructuring phase usage:');
    this.logger.log(`Input tokens: ${message.usage.input_tokens}`);
    this.logger.log(`Output tokens: ${message.usage.output_tokens}`);

    const analyses = this.parseMessageOutput(message);

    this.logger.log(
      `\n✅ Converted ${analyses.length} analysis objects to LLMAnalysis instances`,
    );

    return analyses;
  }

  private parseMessageOutput(message: Message): LLMAnalysis[] {
    if (message.usage.server_tool_use) {
      this.logger.log(
        `Web search requests: ${message.usage.server_tool_use.web_search_requests}`,
      );
    } else {
      this.logger.log('No web search requests recorded in usage');
    }

    // Parse the tool call response to extract stock analysis
    let stockAnalysis: Record<string, any> = null;

    for (const block of message.content) {
      if (block.type === 'tool_use' && block.name === 'record_stock_analysis') {
        stockAnalysis = block.input;
        this.logger.log('\n📊 Stock Analysis Results:');
        this.logger.log(JSON.stringify(stockAnalysis, null, 2));
        break;
      }
    }

    if (!stockAnalysis || !stockAnalysis.analysis) {
      this.logger.log('\n❌ No stock analysis tool call found in response');

      return [];
    }

    // Convert analysis data to LLMAnalysis instances using class-transformer
    const analyses: LLMAnalysis[] = [];
    const analysisData = stockAnalysis.analysis;

    for (const [ticker, data] of Object.entries(analysisData)) {
      if (typeof data === 'object' && data !== null) {
        // Add ticker to the data object before transformation
        const dataWithTicker = { ...data, ticker };

        this.logger.log(
          `Raw data for ${ticker}:`,
          JSON.stringify(dataWithTicker, null, 2),
        );

        const analysis = plainToInstance(LLMAnalysis, dataWithTicker);

        analyses.push(analysis);
      }
    }

    return analyses;
  }

  private async countTokens(
    messageParams: Pick<
      MessageCreateParamsNonStreaming,
      'model' | 'system' | 'messages' | 'tools'
    >,
  ): Promise<number> {
    const result = await this.client.messages.countTokens(messageParams);

    return result.input_tokens;
  }

  private getResearchParams(
    userPrompt: string,
  ): Pick<
    MessageCreateParamsNonStreaming,
    'model' | 'system' | 'messages' | 'tools' | 'tool_choice'
  > {
    return {
      model: ClaudeService.defaultConfig.model,
      system: [
        {
          type: 'text',
          text: multiline`
            You are an AI financial analyst specializing in micro-cap stocks. 
            Your task is to research the provided list of stock tickers to gather relevant information about their recent trading activity.
            
            Use web search to find:
            - Recent trading volume patterns
            - Daily price changes and volatility  
            - Company news and developments
            - Any unusual market activity or catalysts
            - Market cap and basic company information
            
            Focus on finding signals that could indicate potential short-term speculative opportunities.
            Provide your findings in a clear, readable format with key insights for each ticker.

            IMPORTANT: Identify the top 3 stocks with the best potential for short-term speculative gains

            Focus on stocks with:
            - Unusual volume activity
            - Significant price movements
            - Positive catalysts or news
            - Technical breakout patterns
            - Strong momentum indicators
          `,
        },
      ],
      messages: [
        {
          role: 'user',
          content: userPrompt,
        },
      ],
      tools: [
        {
          type: 'web_search_20250305',
          name: 'web_search',
        },
      ],
    };
  }

  private getStructuringParams(
    researchResults: string,
  ): Pick<
    MessageCreateParamsNonStreaming,
    'model' | 'system' | 'messages' | 'tools' | 'tool_choice'
  > {
    return {
      model: ClaudeService.defaultConfig.model,
      system: [
        {
          type: 'text',
          text: multiline`
            You are an AI financial analyst specializing in micro-cap stocks. 
            
            You will receive research findings about multiple stock tickers. Your task is to:
            1. Analyze the research data provided
            2. Use the record_stock_analysis tool to provide structured analysis for these top 3 picks
            
            Focus on stocks with:
            - Unusual volume activity
            - Significant price movements
            - Positive catalysts or news
            - Technical breakout patterns
            - Strong momentum indicators
          `,
        },
        {
          type: 'text',
          text: multiline`
            The response MUST be provided as JSON lines (JSONL), where each line is a JSON object representing a single entity.
            The JSON lines (JSONL) should be immediately parseable and NOT include \`\`\` wrappers. It is very important that
            each entity is represented as a single line/row of JSON. Do not prettify it. There should be no free-text content
            after the JSON lines (JSONL) that you provide. IMPORTANT: never ever add \`\`\` wrappers.
    
            EXAMPLE OUTPUT (as formatting guideline):
            {
                "TICKER1": {
                    "preferred": true,
                    "key_data_points": ["Point 1", "Point 2", "Point 3"],
                    "factors_considered": ["Factor 1", "Factor 2", "Factor 3"],
                    "reasoning": "Brief explanation",
                    "confidence_level": "high/medium/low"
                },
                "TICKER2": {
                    // Same structure as TICKER1
                }
            }
    
            When JSONL property valzue includes new-line, it should be properly escaped for the JSONL to still just remain a
            single line output.
    
            You will NOT provide any additional free-text information other than the JSON lines in the response.
            You will NOT include any questions with the produced result (only JSON lines).
          `,
        },
      ],
      messages: [
        {
          role: 'assistant',
          content: '{',
        },
        {
          role: 'user',
          content: `Here are the research findings for the stock tickers:\n\n${researchResults}\n\nPlease analyze these findings and select the top 3 stocks for potential short-term speculative gains. Use the record_stock_analysis tool to provide your structured analysis.`,
        },
      ],
      tools: [
        {
          name: 'record_stock_analysis',
          description:
            'Record stock analysis results using well-structured JSON format for the top 3 preferred stocks.',
          input_schema: {
            type: 'object',
            properties: {
              analysis: {
                type: 'object',
                patternProperties: {
                  '^[A-Z]{2,5}$': {
                    type: 'object',
                    properties: {
                      preferred: {
                        type: 'boolean',
                        description:
                          'Whether this stock is preferred for short-term speculative gains',
                      },
                      key_data_points: {
                        type: 'array',
                        items: { type: 'string' },
                        minItems: 3,
                        maxItems: 5,
                        description:
                          'Key data points that influenced the analysis',
                      },
                      factors_considered: {
                        type: 'array',
                        items: { type: 'string' },
                        minItems: 3,
                        maxItems: 5,
                        description: 'Factors considered in the analysis',
                      },
                      reasoning: {
                        type: 'string',
                        description: 'Brief explanation for the decision',
                      },
                      confidence_level: {
                        type: 'string',
                        enum: ['High', 'Medium', 'Low'],
                        description: 'Confidence level in the analysis',
                      },
                    },
                    required: [
                      'preferred',
                      'key_data_points',
                      'factors_considered',
                      'reasoning',
                      'confidence_level',
                    ],
                  },
                },
                description:
                  'Analysis results with ticker symbols as keys and analysis data as values',
              },
            },
            required: ['analysis'],
          },
        },
      ],
      tool_choice: {
        type: 'tool',
        name: 'record_stock_analysis',
      },
    };
  }
}
