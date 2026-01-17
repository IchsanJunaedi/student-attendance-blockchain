import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { Decimal } from '@prisma/client/runtime/library';

export interface CreateWalletDto {
    userId: string;
    initialBalance?: number;
}

export interface WalletTransactionDto {
    type: 'MINT' | 'REWARD' | 'PENALTY' | 'TRANSFER';
    amount: number;
    description?: string;
    sessionId?: string;
    txHash?: string;
}

@Injectable()
export class WalletService {
    private readonly logger = new Logger(WalletService.name);

    constructor(
        private prisma: PrismaService,
        private blockchainService: BlockchainService,
    ) { }

    /**
     * Create wallet for a user
     */
    async createWallet(dto: CreateWalletDto) {
        // Check if wallet already exists
        const existing = await this.prisma.wallet.findUnique({
            where: { userId: dto.userId },
        });

        if (existing) {
            throw new BadRequestException('Wallet already exists for this user');
        }

        const initialBalance = dto.initialBalance ?? 0;

        // Create wallet in database
        const wallet = await this.prisma.wallet.create({
            data: {
                userId: dto.userId,
                tokenBalance: initialBalance,
                totalEarned: initialBalance,
                totalSpent: 0,
            },
        });

        // If initial balance > 0, mint tokens on blockchain
        if (initialBalance > 0) {
            const user = await this.prisma.user.findUnique({ where: { id: dto.userId } });
            if (user) {
                await this.blockchainService.mintToken(user.id, initialBalance);
            }
        }

        // Record transaction
        if (initialBalance > 0) {
            await this.recordTransaction(wallet.id, {
                type: 'MINT',
                amount: initialBalance,
                description: 'Initial token allocation',
            });
        }

        this.logger.log(`Created wallet for user ${dto.userId} with balance ${initialBalance}`);

        return wallet;
    }

    /**
     * Get wallet by user ID
     */
    async getWalletByUserId(userId: string) {
        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        role: true,
                    },
                },
                transactions: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                },
            },
        });

        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }

        return wallet;
    }

    /**
     * Get wallet balance
     */
    async getBalance(userId: string): Promise<number> {
        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        if (!wallet) {
            return 0;
        }

        return Number(wallet.tokenBalance);
    }

    /**
     * Add tokens to wallet (reward for attendance)
     */
    async addTokens(userId: string, amount: number, sessionId?: string, txHash?: string) {
        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }

        const updatedWallet = await this.prisma.wallet.update({
            where: { userId },
            data: {
                tokenBalance: { increment: amount },
                totalEarned: { increment: amount },
            },
        });

        // Record transaction
        await this.recordTransaction(wallet.id, {
            type: 'REWARD',
            amount,
            description: 'Attendance reward',
            sessionId,
            txHash,
        });

        this.logger.log(`Added ${amount} tokens to user ${userId}. New balance: ${updatedWallet.tokenBalance}`);

        return updatedWallet;
    }

    /**
     * Deduct tokens from wallet (penalty for absence)
     */
    async deductTokens(userId: string, amount: number, reason: string, sessionId?: string, txHash?: string) {
        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }

        // Don't go below zero
        const currentBalance = Number(wallet.tokenBalance);
        const deductAmount = Math.min(amount, currentBalance);

        const updatedWallet = await this.prisma.wallet.update({
            where: { userId },
            data: {
                tokenBalance: { decrement: deductAmount },
                totalSpent: { increment: deductAmount },
            },
        });

        // Record transaction
        await this.recordTransaction(wallet.id, {
            type: 'PENALTY',
            amount: deductAmount,
            description: reason,
            sessionId,
            txHash,
        });

        this.logger.log(`Deducted ${deductAmount} tokens from user ${userId}. New balance: ${updatedWallet.tokenBalance}`);

        return updatedWallet;
    }

    /**
     * Mint initial tokens for enrolled student
     */
    async mintInitialTokens(userId: string, amount: number = 100) {
        let wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        // Create wallet if doesn't exist
        if (!wallet) {
            wallet = await this.prisma.wallet.create({
                data: {
                    userId,
                    tokenBalance: 0,
                    totalEarned: 0,
                    totalSpent: 0,
                },
            });
        }

        // Mint on blockchain
        const result = await this.blockchainService.mintToken(userId, amount);

        // Update database
        const updatedWallet = await this.prisma.wallet.update({
            where: { userId },
            data: {
                tokenBalance: { increment: amount },
                totalEarned: { increment: amount },
            },
        });

        // Record transaction
        await this.recordTransaction(wallet.id, {
            type: 'MINT',
            amount,
            description: 'Initial enrollment tokens',
            txHash: result.txHash,
        });

        return { wallet: updatedWallet, txHash: result.txHash };
    }

    /**
     * Record wallet transaction
     */
    private async recordTransaction(walletId: string, dto: WalletTransactionDto) {
        return this.prisma.walletTransaction.create({
            data: {
                walletId,
                type: dto.type,
                amount: dto.amount,
                description: dto.description,
                sessionId: dto.sessionId,
                txHash: dto.txHash,
            },
        });
    }

    /**
     * Get transaction history
     */
    async getTransactionHistory(userId: string, limit: number = 50) {
        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }

        return this.prisma.walletTransaction.findMany({
            where: { walletId: wallet.id },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Sync wallet with blockchain
     */
    async syncWithBlockchain(userId: string) {
        const blockchainInfo = await this.blockchainService.getStudentTokenInfo(userId);

        const wallet = await this.prisma.wallet.findUnique({
            where: { userId },
        });

        if (!wallet) {
            throw new NotFoundException('Wallet not found');
        }

        // Update database with blockchain values
        return this.prisma.wallet.update({
            where: { userId },
            data: {
                tokenBalance: blockchainInfo.balance,
                totalEarned: blockchainInfo.totalEarned,
                totalSpent: blockchainInfo.totalSpent,
            },
        });
    }
}
