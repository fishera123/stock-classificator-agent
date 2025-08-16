import { Injectable, Logger } from '@nestjs/common';
import { ErrorService } from '../../common/error.service';
import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import { Ticker } from './models/ticker';

const WORKSHEET_NAME = 'Sheet1';
const TICKER_COLUMN_NAME = 'Ticker';
const EXCHANGE_COLUMN_NAME = 'Exchange';
const INDUSTRY_COLUMN_NAME = 'Industry';
const COMPANY_NAME_COLUMN_NAME = 'Name';
const FLOAT_PERCENTAGE_COLUMN_NAME = 'Float as % of current shares outstanding';
const INSIDER_OWNERSHIP_COLUMN_NAME = '% owned by insiders';

@Injectable()
export class TickerParserService {
  private readonly logger: Logger = new Logger(TickerParserService.name);
  constructor(private readonly errorService: ErrorService) {}

  async parseTickerData(excelPath: string = 'tickers.xlsx'): Promise<Ticker[]> {
    try {
      const fullPath = path.resolve(excelPath);

      // Check if file exists
      if (!fs.existsSync(fullPath)) {
        throw new Error(`Excel file not found at path: ${fullPath}`);
      }

      // Read the Excel file
      const workbook = XLSX.readFile(fullPath);

      const worksheet = workbook.Sheets[WORKSHEET_NAME];

      // Convert to JSON
      const rawData = XLSX.utils.sheet_to_json(worksheet);

      if (rawData.length === 0) {
        throw new Error('Excel file contains no data');
      }

      // Map to TickerData structure
      const tickersData: Ticker[] = rawData
        .map((row, index) => {
          const rowNumber = index + 2; // +2 because Excel is 1-indexed and we skip header

          // Handle various possible column name variations
          const name = this.getColumnValue(row, COMPANY_NAME_COLUMN_NAME);
          const exchange = this.getColumnValue(row, EXCHANGE_COLUMN_NAME);
          const ticker = this.getColumnValue(row, TICKER_COLUMN_NAME);
          const industry = this.getColumnValue(row, INDUSTRY_COLUMN_NAME);
          const floatPercentage = this.getNumericValue(
            row,
            FLOAT_PERCENTAGE_COLUMN_NAME,
          );
          const insiderOwnership = this.getNumericValue(
            row,
            INSIDER_OWNERSHIP_COLUMN_NAME,
          );

          // Validate required fields
          if (!ticker || typeof ticker !== 'string') {
            throw new Error(
              `Invalid or missing ticker in row ${rowNumber}: ${JSON.stringify(
                row,
              )}`,
            );
          }

          const cleanTicker = this.sanitizeTicker(ticker, rowNumber);

          if (!cleanTicker) {
            this.logger.warn(
              `Skipping invalid ticker symbol in row ${rowNumber}: ${ticker}`,
            );
            return null;
          }
          // if (cleanTicker === 'OFAL') {
          //   return new Ticker({
          //     name,
          //     exchange,
          //     ticker: cleanTicker,
          //     industry,
          //     sharesFloat: floatPercentage,
          //     insiderOwndership: insiderOwnership,
          //   });
          // }

          return new Ticker({
            name,
            exchange,
            ticker: cleanTicker,
            industry,
            sharesFloat: floatPercentage,
            insiderOwndership: insiderOwnership,
          });
        })
        .filter((item) => item !== null);
      // .slice(0, 100); // Remove invalid entries

      this.logger.log(
        `📊 Successfully loaded ${tickersData.length} tickers from Excel file`,
      );

      // Log a sample of the data for verification
      if (tickersData.length > 0) {
        this.logger.debug(
          `Sample ticker data: ${JSON.stringify(tickersData[0], null, 2)}`,
        );
      }

      return tickersData;
    } catch (error) {
      throw new Error(
        `Failed to read tickers Excel file: ${this.errorService.getErrorMessage(
          error,
        )}`,
      );
    }
  }

  /**
   * Helper method to get column value by trying multiple possible column names
   */
  private getColumnValue(row: any, possibleName: string): string | null {
    if (
      row[possibleName] !== undefined &&
      row[possibleName] !== null &&
      row[possibleName] !== ''
    ) {
      return row[possibleName];
    }
    return null;
  }

  /**
   * Helper method to get numeric value from column
   */
  private getNumericValue(row: any, possibleName: string): string | null {
    const value = this.getColumnValue(row, possibleName);
    if (value === null || value === undefined) {
      return null;
    }

    // Convert to number, handling percentage strings
    let numValue: number;
    if (typeof value === 'string') {
      // Remove % sign and other non-numeric characters except decimal point
      const cleanValue = value.replace(/[^\d.-]/g, '');
      numValue = parseFloat(cleanValue);
    } else {
      numValue = Number(value);
    }

    return isNaN(numValue) ? null : numValue.toString();
  }

  private sanitizeTicker(ticker: string, rowNumber: number): string | null {
    // Clean and validate ticker symbol
    let cleanTicker = ticker.toString().trim().toUpperCase();

    // Sanitize ticker: strip everything after the first dot (e.g., "ATII.U" becomes "ATII")
    cleanTicker = cleanTicker.split('.')[0];

    if (!cleanTicker.match(/^[A-Z]+$/)) {
      this.logger.warn(
        `Skipping invalid ticker symbol in row ${rowNumber}: ${cleanTicker}`,
      );
      return null;
    }

    return cleanTicker;
  }
}
