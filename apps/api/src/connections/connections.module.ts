import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import {
  ConnectionsController,
  InvestorConnectionsController,
} from './connections.controller';
import { ConnectionsService } from './connections.service';

@Module({
  imports: [BusinessesModule],
  controllers: [ConnectionsController, InvestorConnectionsController],
  providers: [ConnectionsService],
  exports: [ConnectionsService],
})
export class ConnectionsModule {}
