import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { WalletService } from './wallet.service';

@Controller('wallets')
export class WalletController {
    constructor(private readonly walletService: WalletService) { }

    /**
     * Create wallet for user
     */
    @Post()
    async createWallet(@Body() body: { userId: string; initialBalance?: number }) {
        return this.walletService.createWallet(body);
    }

    /**
     * Get wallet by user ID
     */
    @Get('user/:userId')
    async getWalletByUserId(@Param('userId') userId: string) {
        return this.walletService.getWalletByUserId(userId);
    }

    /**
     * Get wallet balance
     */
    @Get('user/:userId/balance')
    async getBalance(@Param('userId') userId: string) {
        const balance = await this.walletService.getBalance(userId);
        return { userId, balance };
    }

    /**
     * Mint initial tokens (admin endpoint)
     */
    @Post('mint')
    async mintTokens(@Body() body: { userId: string; amount?: number }) {
        return this.walletService.mintInitialTokens(body.userId, body.amount);
    }

    /**
     * Get transaction history
     */
    @Get('user/:userId/transactions')
    async getTransactionHistory(
        @Param('userId') userId: string,
        @Query('limit') limit?: string,
    ) {
        return this.walletService.getTransactionHistory(userId, limit ? parseInt(limit) : 50);
    }

    /**
     * Sync wallet with blockchain
     */
    @Post('user/:userId/sync')
    async syncWithBlockchain(@Param('userId') userId: string) {
        return this.walletService.syncWithBlockchain(userId);
    }
}
