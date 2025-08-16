import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ErrorService } from '../../common/error.service';
import { FinnhubAPIService } from './finhub.service';
import { PolygonAPIService } from './polygon.service';

@Module({
  imports: [HttpModule],
  providers: [ErrorService, PolygonAPIService, FinnhubAPIService],
  exports: [PolygonAPIService, FinnhubAPIService],
})
export class DataProviderModule {}
