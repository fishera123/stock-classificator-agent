import { Module } from '@nestjs/common';
import { RankService } from './rank.service';
import { ErrorService } from '../../common/error.service';

@Module({
  imports: [],
  providers: [ErrorService, RankService],
  exports: [RankService],
})
export class RankModule {}
