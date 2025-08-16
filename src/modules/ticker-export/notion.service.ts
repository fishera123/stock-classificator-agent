import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from '@notionhq/client';
import { CreatePageParameters } from '@notionhq/client/build/src/api-endpoints';
import { Ticker, NOT_AVAILABLE } from '../ticker/models/ticker';
import { TickerFinance, TickerShortVolume } from '../ticker/ticker.types';

@Injectable()
export class NotionReportService {
  private readonly logger = new Logger(NotionReportService.name);
  private readonly notion: Client;
  private readonly databaseId: string;
  private readonly preMarketDatabaseId: string;

  constructor(private readonly configService: ConfigService) {
    this.notion = new Client({
      auth: this.configService.get('notion.apiKey'),
    });
    this.databaseId = this.configService.get('notion.databaseId');
  }

  /**
   * Orchestrates the entire daily report generation by updating the title,
   * clearing the database, and creating new ticker pages.
   */
  public async createOrReplaceDailyReport(
    uniqueTickers: Ticker[],
    isPreMarket: boolean,
  ): Promise<void> {
    await this.updateDatabaseTitle(isPreMarket);
    await this.clearDatabase(isPreMarket);

    if (uniqueTickers.length === 0) {
      this.logger.warn('No tickers to report. Database remains empty.');
      return;
    }

    this.logger.log(
      `Publishing fresh ${isPreMarket ? 'pre-market' : 'regular market'} report for ${uniqueTickers.length} unique tickers...`,
    );
    for (const [index, ticker] of uniqueTickers.entries()) {
      const page = this.buildTickerPage(ticker, isPreMarket);
      try {
        await this.notion.pages.create(page);
        this.logger.log(
          `[${index + 1}/${uniqueTickers.length}] Published ${ticker.ticker} to Notion.`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to publish ${ticker.ticker}: ${error.message}`,
          error.response?.data || error.stack,
        );
        // Log additional details for debugging
        if (error.response?.data) {
          this.logger.error(
            `Notion API Error Details:`,
            JSON.stringify(error.response.data, null, 2),
          );
        }
        if (error.message?.includes('emoji')) {
          this.logger.error(
            `Emoji-related error detected for ${ticker.ticker}`,
          );
        }
      }
    }
    this.logger.log(
      `✅ Finished publishing ${isPreMarket ? 'pre-market' : 'regular market'} daily report to Notion.`,
    );
  }

  /**
   * Updates the title of the database to include today's date.
   */
  private async updateDatabaseTitle(isPreMarket: boolean): Promise<void> {
    const today = new Date().toLocaleDateString('en-CA'); // 'YYYY-MM-DD' format
    const title = isPreMarket
      ? `Pre-Market Stock Report - ${today}`
      : `Daily Stock Report - ${today}`;

    try {
      await this.notion.databases.update({
        database_id: this.databaseId,
        title: [{ type: 'text', text: { content: title } }],
      });
      this.logger.log(`Database title updated to: "${title}"`);
    } catch (error) {
      this.logger.error('Failed to update database title.', error);
    }
  }

  /**
   * **DESTRUCTIVE**: Fetches all pages in the database and archives them.
   */
  private async clearDatabase(isPreMarket: boolean): Promise<void> {
    this.logger.warn(
      `Initiating complete clearing of ${isPreMarket ? 'pre-market' : 'regular'} Notion database: ${this.databaseId}`,
    );
    const allPageIds: string[] = [];
    let hasMore = true;
    let startCursor: string | undefined = undefined;

    while (hasMore) {
      const response: any = await this.notion.databases.query({
        database_id: this.databaseId,
        start_cursor: startCursor,
      });
      response.results.forEach((page: { id: string }) =>
        allPageIds.push(page.id),
      );
      hasMore = response.has_more;
      startCursor = response.next_cursor;
    }

    if (allPageIds.length === 0) {
      this.logger.log('Database is already empty.');
      return;
    }

    this.logger.log(`Found ${allPageIds.length} pages to archive.`);
    const archivePromises = allPageIds.map((pageId) =>
      this.notion.pages.update({ page_id: pageId, archived: true }),
    );

    await Promise.allSettled(archivePromises);
    this.logger.log(`Successfully archived ${allPageIds.length} pages.`);
  }

  /**
   * Constructs the entire payload for a new Notion page, including properties and detailed children blocks.
   */
  private buildTickerPage(
    ticker: Ticker,
    isPreMarket: boolean,
  ): CreatePageParameters {
    const listTags = [];
    if (ticker.groups.includes('top20volume'))
      listTags.push({ name: 'Top Volume' });
    if (ticker.groups.includes('top20price'))
      listTags.push({ name: 'Top Price' });

    return {
      parent: { database_id: this.databaseId },
      icon: ticker.llmAnalysis?.preferred
        ? { type: 'emoji' as const, emoji: '⭐' as const }
        : { type: 'emoji' as const, emoji: '📊' as const },
      properties: {
        Ticker: { title: [{ text: { content: ticker.ticker } }] },
        'Weighted Score': {
          number: this.formatNumber(ticker.rank.weightedScore.score),
        },
        'Price Growth %': {
          number: this.formatNumber(ticker.priceGrowth * 100),
        },
        'Company Name': {
          rich_text: [{ text: { content: ticker.name || NOT_AVAILABLE } }],
        },
        'Volume Growth x': { number: this.formatNumber(ticker.volumeGrowth) },
        'Market Cap': {
          rich_text: [
            {
              text: {
                content: this.formatBigNumber(Number(ticker.marketCap) || 0),
              },
            },
          ],
        },
        Industry: {
          select: { name: this.sanitizeIndustryName(ticker.industry) },
        },
        'AI Preferred': {
          select: {
            name: ticker.llmAnalysis.preferred ? 'Preferred' : 'Not Preferred',
          },
        },
        'AI Confidence': {
          select: {
            name: ticker.llmAnalysis.confidenceLevel,
          },
        },
        List: { multi_select: listTags },
      },
      children: [
        this.createHeading_2('📈 General Information'),
        ...this.createGeneralInfoBlocks(ticker),
        this.createDivider(),
        this.createHeading_2('💰 Financials - Last quarter'),
        ...this.createFinancialsBlocks(ticker.finance),
        this.createDivider(),
        this.createHeading_2('🤖 LLM Analysis'),
        ...this.createLlmBlocks(ticker),
        this.createDivider(),
        this.createHeading_2('📊 Ranking Breakdown'),
        this.createRankTable(ticker),
        this.createDivider(),
        this.createHeading_2('📉 Short Interest & Volume Analysis'),
        ...this.createShortInterestBlocks(ticker),
        this.createDivider(),
        this.createHeading_2('📰 Recent News & Insider Activity'),
        ...this.createNewsBlocks(ticker),
        ...this.createInsiderTransactionBlocks(ticker),
      ],
    };
  }

  // --- Block Creation Helpers ---

  private createGeneralInfoBlocks(ticker: Ticker) {
    return [
      {
        type: 'column_list' as const,
        column_list: {
          children: [
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createRichText([
                    { text: 'Exchange: ', bold: true },
                    { text: ticker.exchange || NOT_AVAILABLE },
                  ]),
                  this.createRichText([
                    { text: "Yesterday's Close: ", bold: true },
                    {
                      text: `$${this.formatNumber(ticker.prevClose) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: "Today's Open: ", bold: true },
                    {
                      text: `$${this.formatNumber(ticker.todayOpen) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: "Today's High: ", bold: true },
                    {
                      text: `$${this.formatNumber(ticker.todayHigh) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: "Today's Low: ", bold: true },
                    {
                      text: `$${this.formatNumber(ticker.todayLow) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: "Today's Close: ", bold: true },
                    {
                      text: `$${this.formatNumber(ticker.todayClose) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: "Today's Volume: ", bold: true },
                    {
                      text:
                        this.formatNumber(ticker.todayVol)?.toLocaleString() ||
                        NOT_AVAILABLE,
                    },
                  ]),
                  this.createRichText([
                    { text: 'Shares Outstanding: ', bold: true },
                    {
                      text:
                        this.formatNumber(
                          ticker.sharesOutstanding,
                        )?.toLocaleString() || NOT_AVAILABLE,
                    },
                  ]),
                ],
              },
            },
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createRichText([
                    { text: 'Short Term Vol Growth: ', bold: true },
                    {
                      text: `${this.formatNumber(ticker.shortTermVolumeGrowth) ?? 'N/A'}X`,
                    },
                  ]),
                  this.createRichText([
                    { text: 'Previous Close: ', bold: true },
                    {
                      text: `$${this.formatNumber(ticker.prevClose) ?? 'N/A'}`,
                    },
                  ]),
                  this.createRichText([
                    { text: '30-Day Avg Volume: ', bold: true },
                    {
                      text:
                        this.formatNumber(ticker.avg30)?.toLocaleString() ||
                        NOT_AVAILABLE,
                    },
                  ]),
                  this.createRichText([
                    { text: 'Shares Float: ', bold: true },
                    {
                      text: `${this.formatNumber(ticker.sharesFloat) ?? 'N/A'}%`,
                    },
                  ]),
                  this.createRichText([
                    { text: 'Insider Ownership: ', bold: true },
                    {
                      text: `${this.formatNumber(ticker.insiderOwndership) ?? 'N/A'}%`,
                    },
                  ]),
                ],
              },
            },
          ],
        },
      },
    ];
  }

  private createFinancialsBlocks(finance: TickerFinance) {
    if (!finance) {
      return [this.createBulletedItem('No financial data available.')];
    }
    const format = (info: { value: number }) =>
      info ? this.formatBigNumber(info.value) : NOT_AVAILABLE;
    return [
      {
        type: 'column_list' as const,
        column_list: {
          children: [
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createHeading_3('Income Statement'),
                  this.createRichText([
                    { text: 'Revenues: ', bold: true },
                    { text: format(finance.revenues) },
                  ]),
                  this.createRichText([
                    { text: 'Net Income/Loss: ', bold: true },
                    { text: format(finance.netIncomeLoss) },
                  ]),
                  this.createRichText([
                    { text: 'Diluted EPS: ', bold: true },
                    {
                      text: `$${finance.dilutedEarningsPerShare?.value?.toFixed(2) || 'N/A'}`,
                    },
                  ]),
                ],
              },
            },
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createHeading_3('Balance Sheet'),
                  this.createRichText([
                    { text: 'Total Assets: ', bold: true },
                    { text: format(finance.assets) },
                  ]),
                  this.createRichText([
                    { text: 'Total Liabilities: ', bold: true },
                    { text: format(finance.liabilities) },
                  ]),
                  this.createRichText([
                    { text: 'Total Equity: ', bold: true },
                    { text: format(finance.equity) },
                  ]),
                ],
              },
            },
          ],
        },
      },
      this.createHeading_3('Cash Flow Statement'),
      {
        type: 'column_list' as const,
        column_list: {
          children: [
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createRichText([
                    { text: 'Operating Activities: ', bold: true },
                    {
                      text: format(finance.netCashFlowFromOperatingActivities),
                    },
                  ]),
                  this.createRichText([
                    { text: 'Investing Activities: ', bold: true },
                    {
                      text: format(finance.netCashFlowFromInvestingActivities),
                    },
                  ]),
                ],
              },
            },
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createRichText([
                    { text: 'Financing Activities: ', bold: true },
                    {
                      text: format(finance.netCashFlowFromFinancingActivities),
                    },
                  ]),
                  this.createRichText([
                    { text: 'Net Cash Flow: ', bold: true },
                    { text: format(finance.netCashFlow) },
                  ]),
                ],
              },
            },
          ],
        },
      },
    ];
  }

  private createLlmBlocks(ticker: Ticker) {
    const { reasoning, keyDataPoints, factorsConsidered } = ticker.llmAnalysis;
    return [
      {
        type: 'callout' as const,
        callout: {
          icon: {
            type: 'emoji' as const,
            emoji: '🧠' as const,
          },
          rich_text: [
            {
              text: {
                content:
                  reasoning?.substring(0, 2000) || 'No reasoning provided.',
              },
            },
          ],
        },
      },
      { type: 'divider' as const, divider: {} },
      {
        type: 'column_list' as const,
        column_list: {
          children: [
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createHeading_3('Key Data Points'),
                  ...keyDataPoints.map((p) => this.createBulletedItem(p)),
                ],
              },
            },
            {
              type: 'column' as const,
              column: {
                children: [
                  this.createHeading_3('Factors Considered'),
                  ...factorsConsidered.map((f) => this.createBulletedItem(f)),
                ],
              },
            },
          ],
        },
      },
    ];
  }

  private createRankTable(ticker: Ticker) {
    const contributions = ticker.rank.weightedScore.contributions;
    const header = {
      type: 'table_row' as const,
      table_row: {
        cells: [
          [{ text: { content: 'Metric' } }],
          [{ text: { content: 'Grade' } }],
          [{ text: { content: 'Weight' } }],
          [{ text: { content: 'Contribution' } }],
          [{ text: { content: 'Description' } }],
        ],
      },
    };
    const rows = Array.from(contributions.entries()).map(([metric, data]) => ({
      type: 'table_row' as const,
      table_row: {
        cells: [
          [{ text: { content: metric } }],
          [{ text: { content: data.grade.toString() } }],
          [{ text: { content: `${(data.weight * 100).toFixed(0)}%` } }],
          [{ text: { content: data.contribution.toFixed(3) } }],
          [{ text: { content: data.description } }],
        ],
      },
    }));
    return {
      type: 'table' as const,
      table: {
        table_width: 5,
        has_column_header: true,
        has_row_header: false,
        children: [header, ...rows],
      },
    };
  }

  private createShortVolumeTable(shortVolumeData: TickerShortVolume[]) {
    const header = {
      type: 'table_row' as const,
      table_row: {
        cells: [
          [{ text: { content: 'Date' } }],
          [{ text: { content: 'Short Volume' } }],
          [{ text: { content: 'Short Ratio' } }],
          [{ text: { content: 'Total Volume' } }],
        ],
      },
    };

    const rows = shortVolumeData.map((shortVol) => ({
      type: 'table_row' as const,
      table_row: {
        cells: [
          [{ text: { content: shortVol.date || 'N/A' } }],
          [
            {
              text: {
                content: shortVol.shortVolume
                  ? shortVol.shortVolume.toLocaleString()
                  : 'N/A',
              },
            },
          ],
          [
            {
              text: {
                content: shortVol.shortRatio
                  ? shortVol.shortRatio.toFixed(4)
                  : 'N/A',
              },
            },
          ],
          [
            {
              text: {
                content: shortVol.totalVolume
                  ? shortVol.totalVolume.toLocaleString()
                  : 'N/A',
              },
            },
          ],
        ],
      },
    }));

    return {
      type: 'table' as const,
      table: {
        table_width: 4,
        has_column_header: true,
        has_row_header: false,
        children: [header, ...rows],
      },
    };
  }

  private createShortInterestBlocks(ticker: Ticker) {
    const blocks = [];

    // Short Interest Section
    if (!ticker.shortInterest) {
      blocks.push(
        this.createBulletedItem('Short interest data not available.'),
      );
    } else {
      const shortInterest = ticker.shortInterest;

      blocks.push(
        this.createHeading_3('📊 Short Interest Data'),
        this.createRichText([
          { text: 'Short Interest: ', bold: true },
          {
            text: shortInterest.shortInterest
              ? shortInterest.shortInterest.toLocaleString() + ' shares'
              : 'N/A',
          },
        ]),
        this.createRichText([
          { text: 'Short Float: ', bold: true },
          {
            text:
              shortInterest.shortFloat !== null
                ? `${shortInterest.shortFloat.toFixed(2)}%`
                : 'N/A',
          },
        ]),
        this.createRichText([
          { text: 'Average Daily Volume: ', bold: true },
          {
            text: shortInterest.avgDailyVolume
              ? shortInterest.avgDailyVolume.toLocaleString() + ' shares'
              : 'N/A',
          },
        ]),
        this.createRichText([
          { text: 'Days to Cover: ', bold: true },
          {
            text: shortInterest.daysToCover
              ? shortInterest.daysToCover.toFixed(2) + ' days'
              : 'N/A',
          },
        ]),
        this.createRichText([
          { text: 'Settlement Date: ', bold: true },
          {
            text: shortInterest.settlementDate || 'N/A',
          },
        ]),
      );
    }

    // Short Volume Section
    if (!ticker.shortVolume || ticker.shortVolume.length === 0) {
      blocks.push(
        this.createHeading_3('📈 Short Volume Data'),
        this.createBulletedItem('Short volume data not available.'),
      );
    } else {
      blocks.push(
        this.createHeading_3('📈 Short Volume Data'),
        this.createShortVolumeTable(ticker.shortVolume.slice(0, 3)),
      );
    }

    return blocks;
  }

  private createNewsBlocks(ticker: Ticker) {
    if (ticker.news.length === 0)
      return [this.createBulletedItem('No recent news.')];
    return ticker.news.map((n) => this.createBulletedItem(n.title, n.url));
  }

  private createInsiderTransactionBlocks(ticker: Ticker) {
    if (ticker.insiderTransactions.length === 0)
      return [this.createBulletedItem('No recent insider activity.')];
    return ticker.insiderTransactions.map((t) =>
      this.createBulletedItem(
        `${t.name} (${t.description}): ${t.change} shares on ${t.date}`,
      ),
    );
  }

  private createHeading_2 = (content: string) => ({
    type: 'heading_2' as const,
    heading_2: { rich_text: [{ text: { content } }] },
  });
  private createHeading_3 = (content: string) => ({
    type: 'heading_3' as const,
    heading_3: { rich_text: [{ text: { content } }] },
  });
  private createDivider = () => ({ type: 'divider' as const, divider: {} });
  private createBulletedItem = (
    content: string,
    url: string | null = null,
  ) => ({
    type: 'bulleted_list_item' as const,
    bulleted_list_item: {
      rich_text: [{ text: { content, ...(url && { link: { url } }) } }],
    },
  });
  private createRichText = (parts: { text: string; bold?: boolean }[]) => ({
    type: 'paragraph' as const,
    paragraph: {
      rich_text: parts.map((p) => ({
        type: 'text' as const,
        text: { content: p.text },
        annotations: { bold: !!p.bold },
      })),
    },
  });

  // --- Utility Helpers ---
  private sanitizeIndustryName(industry: string | undefined): string {
    if (!industry) return 'N/A';
    // Replace commas with spaces and clean up multiple spaces
    return industry.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  }

  private formatNumber(value: number | string | undefined): number | null {
    if (value === undefined || value === null || value === NOT_AVAILABLE)
      return null;
    const num = Number(value);
    return isNaN(num) ? null : parseFloat(num.toFixed(2));
  }
  private formatBigNumber(num: number): string {
    if (num === null || num === undefined) return NOT_AVAILABLE;
    if (Math.abs(num) >= 1_000_000_000) {
      return `$${(num / 1_000_000_000).toFixed(2)}B`;
    }
    if (Math.abs(num) >= 1_000_000) {
      return `$${(num / 1_000_000).toFixed(2)}M`;
    }
    if (Math.abs(num) >= 1_000) {
      return `$${(num / 1_000).toFixed(2)}K`;
    }
    return `$${num.toLocaleString()}`;
  }
}
