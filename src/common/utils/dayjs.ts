import dayjs from 'dayjs';
/**
 * Importing like this so that the types would also be imported correctly
 */
import 'dayjs/plugin/utc';
import dayOfYear from 'dayjs/plugin/dayOfYear';
import duration from 'dayjs/plugin/duration';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import utc from 'dayjs/plugin/utc';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import timezone from 'dayjs/plugin/timezone';

import dayjsBusinessDays from 'dayjs-business-days2';
import { gerMarketHolidays } from './get-market-days';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);
dayjs.extend(weekOfYear);
dayjs.extend(dayOfYear);
dayjs.extend(duration);
dayjs.extend(dayjsBusinessDays, { holidays: gerMarketHolidays() });

// dayjs.tz.setDefault('America/New_York');

export { dayjs };
