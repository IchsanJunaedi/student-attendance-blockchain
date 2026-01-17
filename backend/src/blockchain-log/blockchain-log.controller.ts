import { Controller, Get, Param, Query } from '@nestjs/common';
import { BlockchainLogService } from './blockchain-log.service';

@Controller('blockchain-logs')
export class BlockchainLogController {
    constructor(private readonly blockchainLogService: BlockchainLogService) { }

    /**
     * Get all logs with optional filters
     */
    @Get()
    async getLogs(
        @Query('action') action?: string,
        @Query('status') status?: string,
        @Query('isValid') isValid?: string,
        @Query('sessionId') sessionId?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        return this.blockchainLogService.getLogs(
            {
                action,
                status,
                isValid: isValid !== undefined ? isValid === 'true' : undefined,
                sessionId,
            },
            limit ? parseInt(limit) : 100,
            offset ? parseInt(offset) : 0,
        );
    }

    /**
     * Get log by transaction hash
     */
    @Get('tx/:txHash')
    async getLogByTxHash(@Param('txHash') txHash: string) {
        return this.blockchainLogService.getLogByTxHash(txHash);
    }

    /**
     * Get logs by session
     */
    @Get('session/:sessionId')
    async getLogsBySession(@Param('sessionId') sessionId: string) {
        return this.blockchainLogService.getLogsBySession(sessionId);
    }

    /**
     * Get invalid attempts only
     */
    @Get('invalid')
    async getInvalidAttempts(@Query('limit') limit?: string) {
        return this.blockchainLogService.getInvalidAttempts(limit ? parseInt(limit) : 100);
    }

    /**
     * Get statistics
     */
    @Get('stats')
    async getStatistics() {
        return this.blockchainLogService.getStatistics();
    }
}
