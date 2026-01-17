import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateBlockchainLogDto {
    txHash: string;
    action: string;
    payload?: any;
    status?: string;
    blockNumber?: number;
    gasUsed?: string;
    isValid?: boolean;
    studentTokenId?: string;
    sessionId?: string;
}

export interface BlockchainLogFilter {
    action?: string;
    status?: string;
    isValid?: boolean;
    sessionId?: string;
    startDate?: Date;
    endDate?: Date;
}

@Injectable()
export class BlockchainLogService {
    private readonly logger = new Logger(BlockchainLogService.name);

    constructor(private prisma: PrismaService) { }

    /**
     * Create a blockchain log entry
     */
    async createLog(dto: CreateBlockchainLogDto) {
        const log = await this.prisma.blockchainLog.create({
            data: {
                txHash: dto.txHash,
                action: dto.action,
                payload: dto.payload,
                status: dto.status || 'PENDING',
                blockNumber: dto.blockNumber,
                gasUsed: dto.gasUsed,
                isValid: dto.isValid ?? true,
                studentTokenId: dto.studentTokenId,
                sessionId: dto.sessionId,
            },
        });

        this.logger.log(`Created blockchain log: ${dto.action} - ${dto.txHash}`);

        return log;
    }

    /**
     * Update log status (e.g., when transaction is confirmed)
     */
    async updateLogStatus(txHash: string, status: string, blockNumber?: number, gasUsed?: string) {
        return this.prisma.blockchainLog.update({
            where: { txHash },
            data: {
                status,
                blockNumber,
                gasUsed,
                confirmedAt: status === 'CONFIRMED' ? new Date() : undefined,
            },
        });
    }

    /**
     * Mark log as invalid
     */
    async markAsInvalid(txHash: string, reason?: string) {
        return this.prisma.blockchainLog.update({
            where: { txHash },
            data: {
                isValid: false,
                payload: reason ? { invalidReason: reason } : undefined,
            },
        });
    }

    /**
     * Get all logs with optional filters
     */
    async getLogs(filter: BlockchainLogFilter = {}, limit: number = 100, offset: number = 0) {
        const where: any = {};

        if (filter.action) where.action = filter.action;
        if (filter.status) where.status = filter.status;
        if (filter.isValid !== undefined) where.isValid = filter.isValid;
        if (filter.sessionId) where.sessionId = filter.sessionId;

        if (filter.startDate || filter.endDate) {
            where.createdAt = {};
            if (filter.startDate) where.createdAt.gte = filter.startDate;
            if (filter.endDate) where.createdAt.lte = filter.endDate;
        }

        const [logs, total] = await Promise.all([
            this.prisma.blockchainLog.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: limit,
                skip: offset,
            }),
            this.prisma.blockchainLog.count({ where }),
        ]);

        return { logs, total, limit, offset };
    }

    /**
     * Get logs by session ID
     */
    async getLogsBySession(sessionId: string) {
        return this.prisma.blockchainLog.findMany({
            where: { sessionId },
            orderBy: { createdAt: 'desc' },
        });
    }

    /**
     * Get invalid attendance attempts
     */
    async getInvalidAttempts(limit: number = 100) {
        return this.prisma.blockchainLog.findMany({
            where: {
                isValid: false,
                action: { in: ['ATTENDANCE_CLAIMED', 'INVALID_ATTEMPT'] },
            },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Get log by transaction hash
     */
    async getLogByTxHash(txHash: string) {
        return this.prisma.blockchainLog.findUnique({
            where: { txHash },
        });
    }

    /**
     * Get statistics
     */
    async getStatistics() {
        const [total, confirmed, failed, invalid] = await Promise.all([
            this.prisma.blockchainLog.count(),
            this.prisma.blockchainLog.count({ where: { status: 'CONFIRMED' } }),
            this.prisma.blockchainLog.count({ where: { status: 'FAILED' } }),
            this.prisma.blockchainLog.count({ where: { isValid: false } }),
        ]);

        const actionCounts = await this.prisma.blockchainLog.groupBy({
            by: ['action'],
            _count: { action: true },
        });

        return {
            total,
            confirmed,
            failed,
            invalid,
            pending: total - confirmed - failed,
            byAction: actionCounts.reduce((acc, item) => {
                acc[item.action] = item._count.action;
                return acc;
            }, {} as Record<string, number>),
        };
    }

    /**
     * Delete old logs (cleanup)
     */
    async deleteOldLogs(olderThanDays: number = 365) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

        const result = await this.prisma.blockchainLog.deleteMany({
            where: {
                createdAt: { lt: cutoffDate },
                status: 'CONFIRMED',
            },
        });

        this.logger.log(`Deleted ${result.count} old blockchain logs`);

        return result;
    }
}
