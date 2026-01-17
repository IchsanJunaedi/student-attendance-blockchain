import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * BlockchainService handles all interactions with the Attendance smart contract
 * Uses ethers.js to connect to the Hardhat network and call contract functions
 */
@Injectable()
export class BlockchainService implements OnModuleInit {
    private readonly logger = new Logger(BlockchainService.name);
    private provider: any;
    private contract: any;
    private signer: any;
    private isConnected = false;

    // Contract ABI - extracted from compiled Attendance.sol
    private readonly contractABI = [
        // Token Management
        'function mintAttendanceToken(string studentId, uint256 amount) returns (bool)',
        'function getStudentBalance(string studentId) view returns (uint256)',
        'function isStudentRegistered(string studentId) view returns (bool)',
        'function getStudentTokenInfo(string studentId) view returns (uint256 balance, uint256 totalEarned, uint256 totalSpent)',

        // Session Management
        'function createSession(string sessionId)',
        'function endSession(string sessionId)',
        'function isSessionActive(string sessionId) view returns (bool)',

        // Attendance
        'function claimAttendance(string sessionId, string studentId, string tokenId, bool isValid) returns (bytes32)',
        'function recordAbsence(string sessionId, string studentId, string reason)',
        'function verifyAttendance(bytes32 recordHash) view returns (bool exists, bool isValid)',
        'function isAttendanceMarked(string sessionId, string studentId) view returns (bool)',

        // Utility
        'function getRecordCount() view returns (uint256)',
        'function owner() view returns (address)',

        // Events
        'event TokenMinted(bytes32 indexed studentHash, string studentId, uint256 amount, uint256 newBalance, uint256 timestamp)',
        'event AttendanceClaimed(bytes32 indexed recordHash, bytes32 indexed studentHash, string sessionId, string tokenId, bool isValid, uint256 timestamp)',
        'event TokenDecremented(bytes32 indexed studentHash, string studentId, uint256 amount, uint256 newBalance, string reason, uint256 timestamp)',
        'event SessionCreated(bytes32 indexed sessionHash, string sessionId, uint256 timestamp)',
        'event SessionEnded(bytes32 indexed sessionHash, string sessionId, uint256 timestamp)',
        'event InvalidAttendanceAttempt(bytes32 indexed studentHash, string sessionId, string reason, uint256 timestamp)',
    ];

    constructor(private configService: ConfigService) { }

    async onModuleInit() {
        await this.connect();
    }

    /**
     * Connect to the blockchain network
     */
    async connect(): Promise<void> {
        try {
            // Dynamic import for ethers to avoid build issues
            const { ethers } = await import('ethers');

            const rpcUrl = this.configService.get<string>('BLOCKCHAIN_RPC_URL') || 'http://127.0.0.1:8545';
            const privateKey = this.configService.get<string>('BLOCKCHAIN_PRIVATE_KEY');
            const contractAddress = this.configService.get<string>('CONTRACT_ADDRESS');

            if (!contractAddress) {
                this.logger.warn('CONTRACT_ADDRESS not configured. Blockchain features disabled.');
                return;
            }

            this.provider = new ethers.JsonRpcProvider(rpcUrl);

            if (privateKey) {
                this.signer = new ethers.Wallet(privateKey, this.provider);
            } else {
                // For local development, use first account
                this.signer = await this.provider.getSigner(0);
            }

            this.contract = new ethers.Contract(contractAddress, this.contractABI, this.signer);
            this.isConnected = true;

            this.logger.log(`Connected to blockchain at ${rpcUrl}`);
            this.logger.log(`Contract address: ${contractAddress}`);

            // Start event listeners
            this.setupEventListeners();
        } catch (error) {
            this.logger.error('Failed to connect to blockchain:', error);
            this.isConnected = false;
        }
    }

    /**
     * Setup event listeners for contract events
     */
    private setupEventListeners(): void {
        if (!this.contract) return;

        this.contract.on('TokenMinted', (studentHash, studentId, amount, newBalance, timestamp) => {
            this.logger.log(`TokenMinted: ${studentId} received ${amount} tokens`);
            // Emit to event bus for BlockchainLogService to handle
        });

        this.contract.on('AttendanceClaimed', (recordHash, studentHash, sessionId, tokenId, isValid, timestamp) => {
            this.logger.log(`AttendanceClaimed: Session ${sessionId}, Valid: ${isValid}`);
        });

        this.contract.on('TokenDecremented', (studentHash, studentId, amount, newBalance, reason, timestamp) => {
            this.logger.log(`TokenDecremented: ${studentId} lost ${amount} tokens - ${reason}`);
        });

        this.contract.on('InvalidAttendanceAttempt', (studentHash, sessionId, reason, timestamp) => {
            this.logger.warn(`InvalidAttendanceAttempt: Session ${sessionId} - ${reason}`);
        });
    }

    /**
     * Check if blockchain is connected
     */
    isBlockchainConnected(): boolean {
        return this.isConnected;
    }

    // ============ Token Management ============

    /**
     * Mint tokens for a student
     */
    async mintToken(studentId: string, amount: number = 0): Promise<{ success: boolean; txHash?: string; error?: string }> {
        if (!this.isConnected) {
            return { success: false, error: 'Blockchain not connected' };
        }

        try {
            const tx = await this.contract.mintAttendanceToken(studentId, amount);
            const receipt = await tx.wait();

            this.logger.log(`Minted tokens for ${studentId}. TX: ${receipt.hash}`);
            return { success: true, txHash: receipt.hash };
        } catch (error: any) {
            this.logger.error(`Failed to mint tokens: ${error.message}`);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get student token balance
     */
    async getStudentBalance(studentId: string): Promise<number> {
        if (!this.isConnected) return 0;

        try {
            const balance = await this.contract.getStudentBalance(studentId);
            return Number(balance);
        } catch (error) {
            this.logger.error(`Failed to get balance: ${error}`);
            return 0;
        }
    }

    /**
     * Get full student token info
     */
    async getStudentTokenInfo(studentId: string): Promise<{ balance: number; totalEarned: number; totalSpent: number }> {
        if (!this.isConnected) {
            return { balance: 0, totalEarned: 0, totalSpent: 0 };
        }

        try {
            const [balance, totalEarned, totalSpent] = await this.contract.getStudentTokenInfo(studentId);
            return {
                balance: Number(balance),
                totalEarned: Number(totalEarned),
                totalSpent: Number(totalSpent),
            };
        } catch (error) {
            this.logger.error(`Failed to get token info: ${error}`);
            return { balance: 0, totalEarned: 0, totalSpent: 0 };
        }
    }

    /**
     * Check if student is registered on blockchain
     */
    async isStudentRegistered(studentId: string): Promise<boolean> {
        if (!this.isConnected) return false;

        try {
            return await this.contract.isStudentRegistered(studentId);
        } catch (error) {
            return false;
        }
    }

    // ============ Session Management ============

    /**
     * Create attendance session on blockchain
     */
    async createSession(sessionId: string): Promise<{ success: boolean; txHash?: string; error?: string }> {
        if (!this.isConnected) {
            return { success: false, error: 'Blockchain not connected' };
        }

        try {
            const tx = await this.contract.createSession(sessionId);
            const receipt = await tx.wait();

            return { success: true, txHash: receipt.hash };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * End attendance session on blockchain
     */
    async endSession(sessionId: string): Promise<{ success: boolean; txHash?: string; error?: string }> {
        if (!this.isConnected) {
            return { success: false, error: 'Blockchain not connected' };
        }

        try {
            const tx = await this.contract.endSession(sessionId);
            const receipt = await tx.wait();

            return { success: true, txHash: receipt.hash };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if session is active on blockchain
     */
    async isSessionActive(sessionId: string): Promise<boolean> {
        if (!this.isConnected) return false;

        try {
            return await this.contract.isSessionActive(sessionId);
        } catch (error) {
            return false;
        }
    }

    // ============ Attendance ============

    /**
     * Claim attendance on blockchain
     */
    async claimAttendance(
        sessionId: string,
        studentId: string,
        tokenId: string,
        isValid: boolean,
    ): Promise<{ success: boolean; txHash?: string; recordHash?: string; error?: string }> {
        if (!this.isConnected) {
            return { success: false, error: 'Blockchain not connected' };
        }

        try {
            const tx = await this.contract.claimAttendance(sessionId, studentId, tokenId, isValid);
            const receipt = await tx.wait();

            // Extract recordHash from event
            const event = receipt.logs.find((log: any) => log.fragment?.name === 'AttendanceClaimed');
            const recordHash = event?.args?.[0];

            return { success: true, txHash: receipt.hash, recordHash };
        } catch (error: any) {
            this.logger.error(`Failed to claim attendance: ${error.message}`);
            return { success: false, error: error.message };
        }
    }

    /**
     * Record absence on blockchain
     */
    async recordAbsence(
        sessionId: string,
        studentId: string,
        reason: string,
    ): Promise<{ success: boolean; txHash?: string; error?: string }> {
        if (!this.isConnected) {
            return { success: false, error: 'Blockchain not connected' };
        }

        try {
            const tx = await this.contract.recordAbsence(sessionId, studentId, reason);
            const receipt = await tx.wait();

            return { success: true, txHash: receipt.hash };
        } catch (error: any) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Check if attendance is already marked
     */
    async isAttendanceMarked(sessionId: string, studentId: string): Promise<boolean> {
        if (!this.isConnected) return false;

        try {
            return await this.contract.isAttendanceMarked(sessionId, studentId);
        } catch (error) {
            return false;
        }
    }

    /**
     * Verify attendance record on blockchain
     */
    async verifyAttendance(recordHash: string): Promise<{ exists: boolean; isValid: boolean }> {
        if (!this.isConnected) {
            return { exists: false, isValid: false };
        }

        try {
            const [exists, isValid] = await this.contract.verifyAttendance(recordHash);
            return { exists, isValid };
        } catch (error) {
            return { exists: false, isValid: false };
        }
    }

    /**
     * Get total record count
     */
    async getRecordCount(): Promise<number> {
        if (!this.isConnected) return 0;

        try {
            const count = await this.contract.getRecordCount();
            return Number(count);
        } catch (error) {
            return 0;
        }
    }
}
