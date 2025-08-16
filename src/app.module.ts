import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import apiProvidersConfig from './config/api-providers.config';
import llmConfig from './config/llm.config';
import notionConfig from './config/notion.config';
import { TickerModule } from './modules/ticker/ticker.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [apiProvidersConfig, llmConfig, notionConfig],
    }),
    HttpModule.register({
      global: true,
      maxRedirects: 5,
    }),
    TickerModule,
  ],
})
export class AppModule {}
