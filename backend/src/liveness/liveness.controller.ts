import { Controller, Post, Body, Get, Param, BadRequestException } from '@nestjs/common';
import { LivenessService } from './liveness.service';

@Controller('liveness')
export class LivenessController {
    constructor(private readonly livenessService: LivenessService) { }

    /**
     * Start a new liveness challenge for attendance
     */
    @Post('start')
    startChallenge(
        @Body() body: { sessionId: string; studentId: string },
    ) {
        if (!body.sessionId || !body.studentId) {
            throw new BadRequestException('sessionId and studentId are required');
        }

        const challenge = this.livenessService.generateChallenge(body.sessionId, body.studentId);

        return {
            challengeId: challenge.id,
            type: challenge.type,
            instruction: challenge.instruction,
            expiresAt: challenge.expiresAt,
        };
    }

    /**
     * Get challenge details
     */
    @Get('challenge/:id')
    getChallenge(@Param('id') id: string) {
        const challenge = this.livenessService.getChallenge(id);

        if (!challenge) {
            throw new BadRequestException('Challenge not found or expired');
        }

        return {
            id: challenge.id,
            type: challenge.type,
            instruction: challenge.instruction,
            expiresAt: challenge.expiresAt,
        };
    }

    /**
     * Verify liveness challenge
     * In production, this would receive video frames or face landmarks
     */
    @Post('verify')
    async verifyChallenge(
        @Body() body: {
            challengeId: string;
            studentId: string;
            // For development testing
            simulatedSuccess?: boolean;
        },
    ) {
        if (!body.challengeId || !body.studentId) {
            throw new BadRequestException('challengeId and studentId are required');
        }

        const result = await this.livenessService.verifyChallenge(
            body.challengeId,
            body.studentId,
            { simulatedSuccess: body.simulatedSuccess },
        );

        if (result.success) {
            // Generate liveness token for attendance marking
            const token = this.livenessService.generateLivenessToken(
                body.challengeId,
                body.studentId,
            );

            return {
                ...result,
                livenessToken: token,
            };
        }

        return result;
    }

    /**
     * Validate a liveness token
     */
    @Post('validate-token')
    validateToken(@Body() body: { token: string }) {
        if (!body.token) {
            throw new BadRequestException('token is required');
        }

        return this.livenessService.validateLivenessToken(body.token);
    }

    /**
     * Get active challenge count (admin)
     */
    @Get('stats')
    getStats() {
        return {
            activeChallenges: this.livenessService.getActiveChalllengeCount(),
        };
    }
}
