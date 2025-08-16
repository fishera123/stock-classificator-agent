import * as fs from 'fs';
import * as path from 'path';

export function gerMarketHolidays(): string[] {
  const marketHolidaysJson = fs.readFileSync(
    path.resolve('market-holidays.json'),
    'utf8',
  );
  const marketHolidays = JSON.parse(marketHolidaysJson);
  return marketHolidays.map((holiday) => holiday.date);
}
