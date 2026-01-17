import { Module } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { BlockchainLogModule } from '../blockchain-log/blockchain-log.module';

@Module({
    imports: [BlockchainLogModule],
    controllers: [AdminController],
    providers: [AdminService],
    exports: [AdminService],
})
export class AdminModule { }
