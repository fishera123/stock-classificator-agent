import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { TickerService } from './modules/ticker/ticker.service';

async function bootstrap() {
  try {
    // Create the NestJS application context (standalone, no HTTP server)
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error', 'warn', 'log'],
    });

    const tickerService = app.get(TickerService);

    await tickerService.getTopStocksByVolumeAndPriceGrowth();

    console.log('🚀 NestJS Application Started');

    await app.close();
    console.log('✅ Application finished successfully');
  } catch (error) {
    console.error('❌ Application failed:', error.message);
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

bootstrap();
