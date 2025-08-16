// Example optimized prompts for reducing token usage in ClaudeService

// RESEARCH PHASE - Optimized for conciseness
export const optimizedResearchPrompt = `You are a financial analyst researching micro-cap stocks.

CRITICAL: Keep responses EXTREMELY concise. Each ticker analysis must be under 100 words.

Research the provided tickers and for each provide ONLY:
- Price: current & 24h change %
- Volume: current & vs average
- Catalyst: ONE key news/event (15 words max)
- Technical: ONE pattern/indicator
- Score: 1-10 potential rating
- Risk: ONE main concern

Format:
TICKER_NAME
P: $X.XX (±Y%)
V: XM (±Y% avg)
C: [catalyst]
T: [technical signal]
S: X/10
R: [risk]
---

Only detail TOP 5 tickers. Others: just "TICKER: Score X/10 - [10 word reason]"`;

// STRUCTURING PHASE - Remove redundant instructions
export const optimizedStructuringPrompt = `Convert research to JSON using record_stock_analysis tool for TOP 3 stocks only.`;

// Example of research result compression function
export function compressResearchResults(research: string): string {
  // Remove excessive whitespace
  let compressed = research.replace(/\s+/g, ' ').trim();

  // Remove common filler phrases
  const fillerPhrases = [
    'according to sources',
    'it appears that',
    'research indicates',
    'data shows that',
    'analysis reveals',
    'it should be noted that',
  ];

  fillerPhrases.forEach((phrase) => {
    compressed = compressed.replace(new RegExp(phrase, 'gi'), '');
  });

  // Truncate overly long sections between tickers
  compressed = compressed
    .split('---')
    .map((section) => {
      if (section.length > 500) {
        // Keep first 400 chars and add truncation indicator
        return section.substring(0, 400) + '... [truncated]';
      }
      return section;
    })
    .join('---');

  return compressed;
}

// Example token estimation
export function shouldProceedWithRequest(
  researchResults: string,
  logger: any,
): { proceed: boolean; warning?: string } {
  const estimatedTokens = Math.ceil(researchResults.length / 4);

  if (estimatedTokens > 20000) {
    return {
      proceed: false,
      warning: `Token estimate too high: ${estimatedTokens}. Consider reducing ticker count.`,
    };
  }

  if (estimatedTokens > 10000) {
    logger.warn(`High token usage: ${estimatedTokens} estimated tokens`);
    return {
      proceed: true,
      warning: `High token usage detected. Consider optimization.`,
    };
  }

  return { proceed: true };
}
