import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { WalletModule } from '../wallet/wallet.module';
import { LivenessModule } from '../liveness/liveness.module';
import { BlockchainLogModule } from '../blockchain-log/blockchain-log.module';

@Module({
    imports: [BlockchainModule, WalletModule, LivenessModule, BlockchainLogModule],
    controllers: [AttendanceController],
    providers: [AttendanceService],
    exports: [AttendanceService],
})
export class AttendanceModule { }
