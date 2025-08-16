# Claude Service Prompts Analysis

This document outlines all the prompts and parameters sent to Claude API that contribute to high input token usage.

## Phase 1: Research Phase

### Model Configuration

- **Model**: `claude-sonnet-4-20250514`
- **Max Tokens**: 20,000
- **Temperature**: 0.5

### System Prompt

```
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
```

### User Message

The user prompt passed to `sendMessage()` (typically contains a list of stock tickers)

### Tools

```json
{
  "type": "web_search_20250305",
  "name": "web_search"
}
```

### Additional Features

- Streaming enabled
- Web search tool available (this significantly increases token usage as search results are included)

---

## Phase 2: Structuring Phase

### Model Configuration

- **Model**: `claude-sonnet-4-20250514`
- **Max Tokens**: 20,000
- **Temperature**: 0.1 (lower for consistent formatting)

### System Prompts

#### System Prompt 1

```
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
```

#### System Prompt 2 (Formatting Instructions)

````
The response MUST be provided as JSON lines (JSONL), where each line is a JSON object representing a single entity.
The JSON lines (JSONL) should be immediately parseable and NOT include ``` wrappers. It is very important that
each entity is represented as a single line/row of JSON. Do not prettify it. There should be no free-text content
after the JSON lines (JSONL) that you provide. IMPORTANT: never ever add ``` wrappers.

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
````

### Messages

1. **Assistant Message**: `"{"`
2. **User Message**:

   ```
   Here are the research findings for the stock tickers:

   ${researchResults}

   Please analyze these findings and select the top 3 stocks for potential short-term speculative gains. Use the record_stock_analysis tool to provide your structured analysis.
   ```

### Tool Definition

```json
{
  "name": "record_stock_analysis",
  "description": "Record stock analysis results using well-structured JSON format for the top 3 preferred stocks.",
  "input_schema": {
    "type": "object",
    "properties": {
      "analysis": {
        "type": "object",
        "patternProperties": {
          "^[A-Z]{2,5}$": {
            "type": "object",
            "properties": {
              "preferred": {
                "type": "boolean",
                "description": "Whether this stock is preferred for short-term speculative gains"
              },
              "key_data_points": {
                "type": "array",
                "items": { "type": "string" },
                "minItems": 3,
                "maxItems": 5,
                "description": "Key data points that influenced the analysis"
              },
              "factors_considered": {
                "type": "array",
                "items": { "type": "string" },
                "minItems": 3,
                "maxItems": 5,
                "description": "Factors considered in the analysis"
              },
              "reasoning": {
                "type": "string",
                "description": "Brief explanation for the decision"
              },
              "confidence_level": {
                "type": "string",
                "enum": ["High", "Medium", "Low"],
                "description": "Confidence level in the analysis"
              }
            },
            "required": [
              "preferred",
              "key_data_points",
              "factors_considered",
              "reasoning",
              "confidence_level"
            ]
          }
        },
        "description": "Analysis results with ticker symbols as keys and analysis data as values"
      }
    },
    "required": ["analysis"]
  }
}
```

### Tool Choice

```json
{
  "type": "tool",
  "name": "record_stock_analysis"
}
```

---

## Token Usage Analysis

### Why Input Tokens Are High:

1. **Research Phase**:

   - System prompt: ~200 tokens
   - User prompt: Varies (depends on number of tickers)
   - Web search tool definition: ~50 tokens
   - **Web search results**: This is the main contributor - each web search can return thousands of tokens of content

2. **Structuring Phase**:
   - Two system prompts: ~400 tokens combined
   - Previous assistant message: 1 token
   - User message includes ALL research results from Phase 1 (potentially thousands of tokens)
   - Tool definition: ~200 tokens
   - Tool choice directive: ~10 tokens

### Typical Token Breakdown:

- Phase 1 Input: 300-500 base tokens + web search results (can be 10,000-50,000+ tokens)
- Phase 2 Input: 600-800 base tokens + all research results from Phase 1

This two-phase approach means the research results are essentially processed twice - once when generated and again when structured, leading to very high cumulative token usage.

---

## Optimization Strategies (While Keeping Two Phases)

Since the two-phase approach is required (web search can't be used when tool_choice is enforced), here are optimization strategies:

### 1. Research Phase Optimizations

#### A. Limit Research Output

Modify the research phase prompt to be more concise:

```
After researching, provide a CONCISE summary for each ticker focusing ONLY on:
- Key metrics (1-2 sentences)
- Major catalysts (1-2 sentences)
- Volume/price anomalies (1 sentence)
- Overall potential rating (1-10)

Limit each ticker analysis to 100 words maximum.
```

#### B. Pre-filter in Research Phase

Add to the research prompt:

```
Only include detailed findings for the TOP 5 most promising tickers.
For others, provide just ticker symbol and reason for exclusion in one line.
```

### 2. Structuring Phase Optimizations

#### A. Compress Research Results

Before sending to Phase 2, implement text compression:

```typescript
private compressResearchResults(research: string): string {
  // Remove redundant whitespace
  // Truncate overly detailed sections
  // Extract only key sentences
  return compressed;
}
```

#### B. Use Smaller Model for Structuring

Consider using `claude-3-haiku` for Phase 2 since it's just formatting already researched data.

### 3. Architectural Optimizations

#### A. Implement Caching

Cache research results for frequently analyzed tickers to avoid repeated web searches.

#### B. Batch Processing

Process multiple ticker groups in parallel but limit web search scope per group.

#### C. Research Summary Extraction

Add an intermediate step to extract only essential data from research:

```typescript
private async extractKeyFindings(fullResearch: string): Promise<string> {
  // Use regex or simple parsing to extract only:
  // - Ticker symbols
  // - Key metrics
  // - Ratings
  // - Brief reasoning
  return condensedResearch;
}
```

### 4. Prompt Engineering Optimizations

#### A. Tighter Research Instructions

```
Focus on data density. Use abbreviations. Omit filler words.
Format: TICKER: metric1=X, metric2=Y, catalyst=Z, score=N
```

#### B. Structured Research Output

Guide Phase 1 to output semi-structured data:

```
For each ticker, use this format:
[TICKER_NAME]
- Volume: [number and change]
- Price: [current and % change]
- News: [one line summary]
- Score: [1-10]
---
```

### 5. Token Usage Monitoring

Add token estimation before API calls:

```typescript
private estimateTokens(text: string): number {
  // Rough estimation: ~4 characters per token
  return Math.ceil(text.length / 4);
}

private shouldProceed(estimatedTokens: number): boolean {
  const threshold = 10000; // Set your limit
  if (estimatedTokens > threshold) {
    this.logger.warn(`High token usage estimated: ${estimatedTokens}`);
    // Implement compression or filtering
  }
  return true;
}
```

### Recommended Implementation Priority:

1. **Immediate**: Modify research phase prompt to limit output (saves 50-70% tokens)
2. **Short-term**: Implement research compression before Phase 2
3. **Medium-term**: Add caching for repeated tickers
4. **Long-term**: Consider alternative architectures or models
