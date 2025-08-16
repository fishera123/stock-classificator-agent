# Web Search Token Optimization Strategies

## Current Problem

- 6 web searches = ~277,000 input tokens
- Average: ~46,000 tokens per search
- Cost: ~$8.30 per analysis at current rates

## Solution 1: Limit Web Search Scope

### Update Research Prompt to Guide Web Searches:

```typescript
const optimizedResearchPrompt = `You are a financial analyst researching micro-cap stocks.

CRITICAL WEB SEARCH GUIDELINES:
1. Perform MAX 3 web searches total
2. Search for multiple tickers at once: "TICKER1 TICKER2 TICKER3 stock price volume news"
3. Prioritize recent data sources (last 24-48 hours)
4. Skip detailed company descriptions or historical data

For each web search, focus on:
- Current price and volume data for ALL tickers in one search
- Recent news/catalysts for top movers only
- Technical indicators from financial sites

IMPORTANT: Each ticker summary must be under 50 words.`;
```

## Solution 2: Pre-filter Tickers Before Research

```typescript
// Add this before research phase
private async preFilterTickers(tickers: string[]): Promise<string[]> {
  // Option A: Limit to first N tickers
  const MAX_TICKERS_TO_RESEARCH = 10;
  return tickers.slice(0, MAX_TICKERS_TO_RESEARCH);

  // Option B: Use a cheaper API to pre-screen
  // const basicData = await this.polygonService.getBasicQuotes(tickers);
  // return tickers.filter(t => basicData[t].volume > threshold);
}
```

## Solution 3: Batch Ticker Research

Instead of researching all tickers at once, batch them:

```typescript
private async batchResearch(tickers: string[], batchSize = 5): Promise<string> {
  const results = [];

  for (let i = 0; i < tickers.length; i += batchSize) {
    const batch = tickers.slice(i, i + batchSize);
    const batchPrompt = `Research these ${batch.length} tickers only: ${batch.join(', ')}.
                         Perform exactly 1 web search for all of them together.`;

    const batchResult = await this.researchPhase(batchPrompt);
    results.push(batchResult);

    // Optional: Stop if we have enough good candidates
    if (this.hasEnoughCandidates(results)) break;
  }

  return results.join('\n---\n');
}
```

## Solution 4: Implement Search Result Truncation

Modify the research phase to limit search results:

```typescript
system: [
  {
    type: 'text',
    text: `You are a financial analyst researching micro-cap stocks.
    
    WEB SEARCH RESULT LIMITS:
    - If a search returns more than 1000 words, summarize key points only
    - Focus on numerical data and skip lengthy descriptions
    - Ignore historical data beyond 1 week
    - Extract only: price, volume, % change, and one-line catalyst
    
    Your goal: Extract actionable data, not comprehensive research.`,
  },
];
```

## Solution 5: Use Targeted Search Queries

Guide Claude to use more specific searches:

```typescript
messages: [
  {
    role: 'user',
    content: `Research these tickers: ${tickerList}
    
    SEARCH STRATEGY:
    1. First search: "${tickerList} stock price volume today site:finance.yahoo.com"
    2. Second search: "${topMovers} news catalyst today"
    3. Skip individual company searches
    
    Focus on aggregate data sources that show multiple tickers at once.`,
  },
];
```

## Recommended Implementation

### Phase 1: Quick Win (Implement Today)

```typescript
// In getResearchParams method, update the system prompt:
text: multiline`
  You are an AI financial analyst specializing in micro-cap stocks.
  
  CRITICAL: Minimize web searches to reduce costs.
  - Maximum 3 web searches total
  - Search for multiple tickers together
  - Each search should cover 5+ tickers
  - Summarize findings in under 50 words per ticker
  
  Example search: "AAPL MSFT GOOGL TSLA NVDA stock price volume news today"
  
  Focus only on:
  1. Current price and 24h change
  2. Volume vs average
  3. Any major catalyst (one line)
  4. Simple BUY/HOLD/AVOID rating`;
```

### Phase 2: Structural Change

1. Implement ticker batching
2. Add pre-filtering based on basic criteria
3. Cache web search results for 1-2 hours

### Expected Results

- Reduce web searches from 6 to 2-3
- Cut input tokens by 70-80% (~55,000 tokens)
- Maintain output quality for top picks
- Cost reduction: $8.30 → $2.50 per analysis
