import { Injectable, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

/**
 * Challenge types for liveness verification
 */
export enum ChallengeType {
    BLINK = 'BLINK',
    HEAD_TURN_LEFT = 'HEAD_TURN_LEFT',
    HEAD_TURN_RIGHT = 'HEAD_TURN_RIGHT',
    HAND_RAISE = 'HAND_RAISE',
    SMILE = 'SMILE',
    NOD = 'NOD',
}

export interface LivenessChallenge {
    id: string;
    type: ChallengeType;
    instruction: string;
    createdAt: Date;
    expiresAt: Date;
    sessionId: string;
    studentId: string;
}

export interface LivenessVerificationResult {
    success: boolean;
    challengeId: string;
    verifiedAt?: Date;
    confidence?: number;
    error?: string;
}

/**
 * LivenessService handles liveness check challenges and verification
 * Used to prevent spoofing and ensure real-time attendance
 */
@Injectable()
export class LivenessService {
    private readonly logger = new Logger(LivenessService.name);

    // In-memory storage for active challenges (use Redis in production)
    private activeChallenges: Map<string, LivenessChallenge> = new Map();

    // Challenge expiration time in milliseconds (60 seconds)
    private readonly CHALLENGE_EXPIRY_MS = 60 * 1000;

    // Challenge instructions in Indonesian
    private readonly challengeInstructions: Record<ChallengeType, string> = {
        [ChallengeType.BLINK]: 'Kedipkan mata 3 kali',
        [ChallengeType.HEAD_TURN_LEFT]: 'Putar kepala ke kiri',
        [ChallengeType.HEAD_TURN_RIGHT]: 'Putar kepala ke kanan',
        [ChallengeType.HAND_RAISE]: 'Angkat tangan kanan',
        [ChallengeType.SMILE]: 'Tersenyum',
        [ChallengeType.NOD]: 'Anggukkan kepala',
    };

    /**
     * Generate a random challenge for a session
     */
    generateChallenge(sessionId: string, studentId: string): LivenessChallenge {
        // Get random challenge type
        const challengeTypes = Object.values(ChallengeType);
        const randomType = challengeTypes[Math.floor(Math.random() * challengeTypes.length)];

        const now = new Date();
        const challenge: LivenessChallenge = {
            id: uuidv4(),
            type: randomType,
            instruction: this.challengeInstructions[randomType],
            createdAt: now,
            expiresAt: new Date(now.getTime() + this.CHALLENGE_EXPIRY_MS),
            sessionId,
            studentId,
        };

        // Store challenge
        this.activeChallenges.set(challenge.id, challenge);

        // Set auto-cleanup
        setTimeout(() => {
            this.activeChallenges.delete(challenge.id);
        }, this.CHALLENGE_EXPIRY_MS);

        this.logger.log(`Generated challenge ${challenge.id}: ${challenge.type} for student ${studentId}`);

        return challenge;
    }

    /**
     * Get active challenge by ID
     */
    getChallenge(challengeId: string): LivenessChallenge | null {
        const challenge = this.activeChallenges.get(challengeId);

        if (!challenge) {
            return null;
        }

        // Check if expired
        if (new Date() > challenge.expiresAt) {
            this.activeChallenges.delete(challengeId);
            return null;
        }

        return challenge;
    }

    /**
     * Verify liveness challenge
     * In production, this would analyze video frames/images
     * For now, it validates the challenge token and simulates verification
     */
    async verifyChallenge(
        challengeId: string,
        studentId: string,
        verificationData: {
            // In production: video frames, face landmarks, etc.
            simulatedSuccess?: boolean; // For development testing
            confidence?: number;
        },
    ): Promise<LivenessVerificationResult> {
        const challenge = this.getChallenge(challengeId);

        if (!challenge) {
            return {
                success: false,
                challengeId,
                error: 'Challenge not found or expired',
            };
        }

        // Verify student ID matches
        if (challenge.studentId !== studentId) {
            this.logger.warn(`Student ID mismatch for challenge ${challengeId}`);
            return {
                success: false,
                challengeId,
                error: 'Student ID does not match challenge',
            };
        }

        // Check expiration
        if (new Date() > challenge.expiresAt) {
            this.activeChallenges.delete(challengeId);
            return {
                success: false,
                challengeId,
                error: 'Challenge has expired',
            };
        }

        // In development mode, use simulated verification
        // In production, integrate with face detection/ML model
        const isVerified = verificationData.simulatedSuccess ?? this.simulateVerification();
        const confidence = verificationData.confidence ?? (isVerified ? 0.85 + Math.random() * 0.15 : 0.3 + Math.random() * 0.3);

        // Remove challenge after verification attempt
        this.activeChallenges.delete(challengeId);

        if (isVerified) {
            this.logger.log(`Challenge ${challengeId} verified successfully with confidence ${confidence.toFixed(2)}`);
            return {
                success: true,
                challengeId,
                verifiedAt: new Date(),
                confidence,
            };
        } else {
            this.logger.warn(`Challenge ${challengeId} verification failed`);
            return {
                success: false,
                challengeId,
                confidence,
                error: 'Liveness verification failed',
            };
        }
    }

    /**
     * Simulate verification result (for development)
     * Returns true 80% of the time
     */
    private simulateVerification(): boolean {
        return Math.random() < 0.8;
    }

    /**
     * Validate liveness token (issued after successful verification)
     */
    validateLivenessToken(token: string): { valid: boolean; challengeId?: string; studentId?: string } {
        try {
            // Token format: base64(JSON{challengeId, studentId, timestamp, signature})
            const decoded = Buffer.from(token, 'base64').toString('utf-8');
            const data = JSON.parse(decoded);

            // Check if token is recent (within 5 minutes)
            const tokenTime = new Date(data.timestamp);
            const now = new Date();
            const timeDiff = now.getTime() - tokenTime.getTime();

            if (timeDiff > 5 * 60 * 1000) {
                return { valid: false };
            }

            // In production, verify signature
            return {
                valid: true,
                challengeId: data.challengeId,
                studentId: data.studentId,
            };
        } catch {
            return { valid: false };
        }
    }

    /**
     * Generate liveness token after successful verification
     */
    generateLivenessToken(challengeId: string, studentId: string): string {
        const tokenData = {
            challengeId,
            studentId,
            timestamp: new Date().toISOString(),
            // In production, add cryptographic signature
            signature: 'dev-signature',
        };

        return Buffer.from(JSON.stringify(tokenData)).toString('base64');
    }

    /**
     * Get challenge statistics (for admin)
     */
    getActiveChalllengeCount(): number {
        return this.activeChallenges.size;
    }
}
