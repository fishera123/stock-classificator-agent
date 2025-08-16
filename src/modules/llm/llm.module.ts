import { Module } from '@nestjs/common';
import { ErrorService } from '../../common/error.service';
import { ClaudeService } from './claude.service';
import { LLMService } from './llm.service';

@Module({
  imports: [],
  providers: [ErrorService, ClaudeService, LLMService],
  exports: [LLMService],
})
export class LLMModule {}
