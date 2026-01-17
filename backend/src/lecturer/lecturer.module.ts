import { Module } from '@nestjs/common';
import { LecturerService } from './lecturer.service';
import { LecturerController } from './lecturer.controller';
import { AttendanceModule } from '../attendance/attendance.module';

@Module({
    imports: [AttendanceModule],
    controllers: [LecturerController],
    providers: [LecturerService],
    exports: [LecturerService],
})
export class LecturerModule { }
