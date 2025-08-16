// import { Module } from '@nestjs/common';
// import { WinstonModule } from 'nest-winston';
// import { LoggerService } from './logger.service';
// import * as winston from 'winston';
// import * as DailyRotateFile from 'winston-daily-rotate-file';
// import { dayjs } from '../utils/dayjs';

// const logFormat = winston.format.combine(
//   winston.format.timestamp(),
//   winston.format.errors({ stack: true }),
//   winston.format.printf(({ level, message, timestamp, context, stack }) => {
//     const formattedTime = dayjs(timestamp).format('YYYY-MM-DD HH:mm:ss');
//     const contextStr = context ? `[${context}] ` : '';
//     const stackStr = stack ? `\n${stack}` : '';
//     return `${formattedTime} [${level.toUpperCase()}] ${contextStr}${message}${stackStr}`;
//   }),
// );

// const transports = [
//   // Console transport for development
//   new winston.transports.Console({
//     level: 'debug',
//     format: winston.format.combine(winston.format.colorize(), logFormat),
//   }),

//   // File transport for all logs
//   new DailyRotateFile({
//     filename: 'logs/application-%DATE%.log',
//     datePattern: 'YYYY-MM-DD',
//     zippedArchive: true,
//     maxSize: '20m',
//     maxFiles: '14d',
//     level: 'debug',
//     format: logFormat,
//   }),

//   // Separate file for errors
//   new DailyRotateFile({
//     filename: 'logs/error-%DATE%.log',
//     datePattern: 'YYYY-MM-DD',
//     zippedArchive: true,
//     maxSize: '20m',
//     maxFiles: '30d',
//     level: 'error',
//     format: logFormat,
//   }),

//   // Separate file for ticker analysis
//   new DailyRotateFile({
//     filename: 'logs/ticker-analysis-%DATE%.log',
//     datePattern: 'YYYY-MM-DD',
//     zippedArchive: true,
//     maxSize: '50m',
//     maxFiles: '7d',
//     level: 'debug',
//     format: logFormat,
//     filter: (info) => {
//       return (
//         info.context &&
//         (info.context.includes('TickerAnalyser') ||
//           info.context.includes('TickerMetrics') ||
//           info.context.includes('TickerService'))
//       );
//     },
//   }),
// ];

// @Module({
//   imports: [
//     WinstonModule.forRoot({
//       transports,
//       exitOnError: false,
//     }),
//   ],
//   providers: [LoggerService],
//   exports: [LoggerService],
// })
// export class LoggerModule {}
