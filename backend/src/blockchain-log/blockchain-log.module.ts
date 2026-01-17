import { Module } from '@nestjs/common';
import { BlockchainLogService } from './blockchain-log.service';
import { BlockchainLogController } from './blockchain-log.controller';

@Module({
    controllers: [BlockchainLogController],
    providers: [BlockchainLogService],
    exports: [BlockchainLogService],
})
export class BlockchainLogModule { }
