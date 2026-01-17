import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { StudentModule } from './student/student.module';
import { LecturerModule } from './lecturer/lecturer.module';
import { AdminModule } from './admin/admin.module';
import { AttendanceModule } from './attendance/attendance.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { WalletModule } from './wallet/wallet.module';
import { LivenessModule } from './liveness/liveness.module';
import { BlockchainLogModule } from './blockchain-log/blockchain-log.module';

@Module({
  imports: [
    // Config module for environment variables
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // Core modules
    PrismaModule,
    // Feature modules
    AuthModule,
    StudentModule,
    LecturerModule,
    AdminModule,
    AttendanceModule,
    BlockchainModule,
    WalletModule,
    LivenessModule,
    BlockchainLogModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
