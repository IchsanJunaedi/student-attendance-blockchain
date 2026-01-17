import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { BlockchainService } from './blockchain.service';

/**
 * BlockchainController - Debug/Admin endpoints for blockchain interaction
 * These should be protected in production
 */
@Controller('blockchain')
export class BlockchainController {
    constructor(private readonly blockchainService: BlockchainService) { }

    @Get('status')
    getStatus() {
        return {
            connected: this.blockchainService.isBlockchainConnected(),
            message: this.blockchainService.isBlockchainConnected()
                ? 'Connected to blockchain'
                : 'Blockchain not connected',
        };
    }

    @Get('records/count')
    async getRecordCount() {
        const count = await this.blockchainService.getRecordCount();
        return { count };
    }

    @Get('student/:studentId/balance')
    async getStudentBalance(@Param('studentId') studentId: string) {
        const balance = await this.blockchainService.getStudentBalance(studentId);
        return { studentId, balance };
    }

    @Get('student/:studentId/info')
    async getStudentInfo(@Param('studentId') studentId: string) {
        const info = await this.blockchainService.getStudentTokenInfo(studentId);
        const registered = await this.blockchainService.isStudentRegistered(studentId);
        return { studentId, registered, ...info };
    }

    @Post('student/:studentId/mint')
    async mintTokens(
        @Param('studentId') studentId: string,
        @Body() body: { amount?: number },
    ) {
        const result = await this.blockchainService.mintToken(studentId, body.amount || 0);
        return result;
    }

    @Get('session/:sessionId/active')
    async isSessionActive(@Param('sessionId') sessionId: string) {
        const active = await this.blockchainService.isSessionActive(sessionId);
        return { sessionId, active };
    }

    @Get('attendance/:sessionId/:studentId/marked')
    async isAttendanceMarked(
        @Param('sessionId') sessionId: string,
        @Param('studentId') studentId: string,
    ) {
        const marked = await this.blockchainService.isAttendanceMarked(sessionId, studentId);
        return { sessionId, studentId, marked };
    }

    @Post('verify/:recordHash')
    async verifyAttendance(@Param('recordHash') recordHash: string) {
        const result = await this.blockchainService.verifyAttendance(recordHash);
        return { recordHash, ...result };
    }
}
