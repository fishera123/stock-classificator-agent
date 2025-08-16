# Stock Classificator Agent 📈

An intelligent stock analysis and classification system that identifies high-potential trading opportunities by analyzing market data, news sentiment, and AI-driven insights.

## 🎯 What This Agent Does

The Stock Classificator Agent is an automated system that:

1. **Scans the Market**: Analyzes thousands of stocks to identify those with unusual trading patterns
2. **Filters by Market Cap**: Focuses on small-cap stocks (under $300M) with higher volatility potential
3. **Analyzes Multiple Metrics**: Evaluates stocks based on:
   - Volume growth (30-day average vs current)
   - Price momentum 
   - News sentiment and coverage
   - Short interest data
   - Insider ownership
   - Market float ratio
4. **AI-Powered Analysis**: Uses Claude AI to provide deeper insights and identify the top 3 picks
5. **Automated Reporting**: Exports findings to Notion databases for easy tracking

### Key Features

- **Pre-Market & Regular Hours Analysis**: Adapts analysis based on market timing
- **Multi-Source Data Integration**: Combines data from Polygon.io, Finnhub, and other providers
- **Intelligent Ranking System**: Uses a weighted scoring matrix that adjusts based on news presence
- **Batch Processing**: Efficiently processes large volumes of stocks with rate limiting
- **Error Resilience**: Robust error handling and retry mechanisms

## 🏗️ Architecture

The agent is built with NestJS and follows a modular architecture:

```
src/
├── modules/
│   ├── data-provider/      # External API integrations (Polygon, Finnhub)
│   ├── ticker/             # Core ticker analysis and processing
│   ├── rank/               # Ranking and scoring system
│   ├── llm/                # AI analysis with Claude
│   └── ticker-export/      # Export to Notion
├── config/                 # Configuration files
└── common/                 # Shared utilities and services
```

## 🚀 How It Works

1. **Market Status Check**: Determines if market is in pre-market or regular hours
2. **Data Collection**: Fetches ticker data from Excel/CSV files
3. **Metrics Calculation**: 
   - Retrieves 30-day historical data
   - Calculates volume and price growth percentages
   - Fetches outstanding shares for market cap calculation
4. **Enrichment**: Parallel processing to add:
   - Recent news articles
   - Financial metrics
   - Short interest data
5. **AI Analysis**: Claude analyzes top candidates for short-term potential
6. **Ranking**: Applies weighted scoring based on multiple factors
7. **Export**: Sends results to Notion database

## 📊 Ranking System

The agent uses a sophisticated ranking system with two weight matrices:

### Without News (Higher weights on technical metrics)
- Volume Change: 35%
- Price Change: 30%
- Short-term Volume Growth: 20%
- Other factors: 15%

### With News (Balanced approach)
- Volume Change: 25%
- Price Change: 20%
- AI Preference: 20%
- News-driven metrics: 35%

## 🛠️ Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd stock-classificator-agent
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

4. **Required API Keys**:
   - Polygon.io API key (market data)
   - Finnhub API key (financial data)
   - OpenAI API key (if using GPT models)
   - Claude API key (for AI analysis)
   - Notion API key & Database IDs (for export)

5. **Run the agent**
   ```bash
   npm run start         # Production mode
   npm run start:dev     # Development mode with watch
   npm run start:debug   # Debug mode
   ```

## 📋 Prerequisites

- Node.js >= 20.0.0
- npm >= 10.0.0
- Active API subscriptions for data providers
- Notion workspace with configured databases

## 🔧 Configuration

### Data Sources
- **Polygon.io**: Real-time and historical market data
- **Finnhub**: Additional financial metrics and news
- **Excel/CSV**: Initial ticker list input

### Rate Limiting
The agent respects API rate limits:
- Polygon: 100 requests/second (configurable)
- Finnhub: 5 requests/minute (configurable)

### Market Cap Filter
Default: $300M maximum (adjustable in `ticker-metrics.service.ts`)

## 📤 Output

Results are exported to Notion with the following information:
- Ticker symbol and company name
- Price and volume metrics
- Market cap and float data
- News summary
- AI analysis and confidence level
- Overall rank and score
- Timestamp and market session type

## 🧪 Testing

```bash
npm run test          # Unit tests
npm run test:watch    # Watch mode
npm run test:cov      # Coverage report
```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## ⚠️ Disclaimer

This tool is for educational and research purposes only. It does not provide financial advice. Always do your own research and consult with qualified financial advisors before making investment decisions.