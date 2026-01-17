import { Module } from '@nestjs/common';
import { LivenessService } from './liveness.service';
import { LivenessController } from './liveness.controller';

@Module({
    controllers: [LivenessController],
    providers: [LivenessService],
    exports: [LivenessService],
})
export class LivenessModule { }
