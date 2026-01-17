import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { WalletService } from '../wallet/wallet.service';
import { LivenessService } from '../liveness/liveness.service';
import { BlockchainLogService } from '../blockchain-log/blockchain-log.service';
import { v4 as uuidv4 } from 'uuid';

export interface MarkAttendanceDto {
    sessionId: string;
    studentId: string;
    livenessToken: string;
    location?: {
        latitude: number;
        longitude: number;
    };
    deviceInfo?: string;
}

export interface CreateSessionDto {
    courseId: string;
    title?: string;
    durationMinutes?: number;
}

// Time window for attendance in minutes
const ATTENDANCE_TIME_WINDOW_MINUTES = 5;

// Token reward for valid attendance
const ATTENDANCE_REWARD = 1;

// Token penalty for invalid attempt
const INVALID_ATTEMPT_PENALTY = 1;

@Injectable()
export class AttendanceService {
    private readonly logger = new Logger(AttendanceService.name);

    constructor(
        private prisma: PrismaService,
        private blockchainService: BlockchainService,
        private walletService: WalletService,
        private livenessService: LivenessService,
        private blockchainLogService: BlockchainLogService,
    ) { }

    /**
     * Mark attendance for a student
     * Validates: enrollment, session time window, liveness check, duplicate check
     */
    async markAttendance(dto: MarkAttendanceDto) {
        this.logger.log(`Marking attendance for student ${dto.studentId} in session ${dto.sessionId}`);

        // 1. Validate liveness token
        const livenessValidation = this.livenessService.validateLivenessToken(dto.livenessToken);
        if (!livenessValidation.valid) {
            await this.recordInvalidAttempt(dto.sessionId, dto.studentId, 'Invalid or expired liveness token');
            throw new BadRequestException('Invalid or expired liveness token');
        }

        if (livenessValidation.studentId !== dto.studentId) {
            await this.recordInvalidAttempt(dto.sessionId, dto.studentId, 'Liveness token student ID mismatch');
            throw new BadRequestException('Liveness token does not match student');
        }

        // 2. Get session and validate
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: dto.sessionId },
            include: {
                course: {
                    include: {
                        enrollments: {
                            where: { studentId: dto.studentId },
                        },
                    },
                },
            },
        });

        if (!session) {
            throw new NotFoundException('Session not found');
        }

        if (!session.isActive) {
            await this.recordInvalidAttempt(dto.sessionId, dto.studentId, 'Session is not active');
            throw new BadRequestException('Session is not active');
        }

        // 3. Validate time window
        const now = new Date();
        const sessionStart = new Date(session.startTime);
        const sessionEnd = session.endTime ? new Date(session.endTime) : null;

        const windowStart = new Date(sessionStart.getTime() - ATTENDANCE_TIME_WINDOW_MINUTES * 60 * 1000);
        const windowEnd = sessionEnd
            ? new Date(sessionEnd.getTime() + ATTENDANCE_TIME_WINDOW_MINUTES * 60 * 1000)
            : new Date(sessionStart.getTime() + 120 * 60 * 1000); // Default 2 hours after start

        if (now < windowStart || now > windowEnd) {
            await this.recordInvalidAttempt(dto.sessionId, dto.studentId, 'Outside attendance time window');
            throw new BadRequestException('Attendance can only be marked within the allowed time window');
        }

        // 4. Check enrollment
        if (session.course.enrollments.length === 0) {
            await this.recordInvalidAttempt(dto.sessionId, dto.studentId, 'Student not enrolled in course');
            throw new ForbiddenException('Student is not enrolled in this course');
        }

        // 5. Check for duplicate attendance
        const existingRecord = await this.prisma.attendanceRecord.findUnique({
            where: {
                sessionId_studentId: {
                    sessionId: dto.sessionId,
                    studentId: dto.studentId,
                },
            },
        });

        if (existingRecord) {
            throw new BadRequestException('Attendance already marked for this session');
        }

        // 6. Generate anonymous token ID
        const tokenId = `TKN-${uuidv4().slice(0, 8).toUpperCase()}`;

        // 7. Record on blockchain
        const blockchainResult = await this.blockchainService.claimAttendance(
            dto.sessionId,
            dto.studentId,
            tokenId,
            true, // isValid
        );

        // 8. Create attendance record in database
        const attendanceRecord = await this.prisma.attendanceRecord.create({
            data: {
                sessionId: dto.sessionId,
                studentId: dto.studentId,
                status: 'PRESENT',
                latitude: dto.location?.latitude,
                longitude: dto.location?.longitude,
                deviceInfo: dto.deviceInfo,
                livenessCheckPassed: true,
                livenessChallenge: livenessValidation.challengeId,
                isValid: true,
                tokenId,
                blockchainTxHash: blockchainResult.txHash,
            },
        });

        // 9. Add tokens to wallet
        await this.walletService.addTokens(
            dto.studentId,
            ATTENDANCE_REWARD,
            dto.sessionId,
            blockchainResult.txHash,
        );

        // 10. Log to blockchain logs
        if (blockchainResult.txHash) {
            await this.blockchainLogService.createLog({
                txHash: blockchainResult.txHash,
                action: 'ATTENDANCE_CLAIMED',
                payload: {
                    sessionId: dto.sessionId,
                    tokenId,
                    timestamp: new Date().toISOString(),
                },
                status: 'CONFIRMED',
                isValid: true,
                studentTokenId: tokenId,
                sessionId: dto.sessionId,
            });
        }

        this.logger.log(`Attendance marked successfully for student ${dto.studentId}`);

        return {
            success: true,
            record: attendanceRecord,
            tokenId,
            txHash: blockchainResult.txHash,
            reward: ATTENDANCE_REWARD,
        };
    }

    /**
     * Record invalid attendance attempt
     */
    private async recordInvalidAttempt(sessionId: string, studentId: string, reason: string) {
        this.logger.warn(`Invalid attendance attempt: ${reason}`);

        const tokenId = `INV-${uuidv4().slice(0, 8).toUpperCase()}`;
        const txHash = `0x${uuidv4().replace(/-/g, '')}`;

        // Log to blockchain logs
        await this.blockchainLogService.createLog({
            txHash,
            action: 'INVALID_ATTEMPT',
            payload: {
                sessionId,
                reason,
                timestamp: new Date().toISOString(),
            },
            status: 'CONFIRMED',
            isValid: false,
            studentTokenId: tokenId,
            sessionId,
        });

        // Optionally deduct tokens for invalid attempt
        try {
            await this.walletService.deductTokens(
                studentId,
                INVALID_ATTEMPT_PENALTY,
                `Invalid attendance attempt: ${reason}`,
                sessionId,
            );
        } catch (e) {
            // Ignore if wallet doesn't exist
        }
    }

    /**
     * Get session details
     */
    async getSession(sessionId: string) {
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: sessionId },
            include: {
                course: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
                attendanceRecords: {
                    include: {
                        student: {
                            select: {
                                id: true,
                                name: true,
                                nimNip: true,
                            },
                        },
                    },
                },
            },
        });

        if (!session) {
            throw new NotFoundException('Session not found');
        }

        return session;
    }

    /**
     * Get attendance records for a session
     */
    async getSessionRecords(sessionId: string) {
        const records = await this.prisma.attendanceRecord.findMany({
            where: { sessionId },
            include: {
                student: {
                    select: {
                        id: true,
                        name: true,
                        nimNip: true,
                    },
                },
            },
            orderBy: { timestamp: 'asc' },
        });

        return records;
    }

    /**
     * Create attendance session (lecturer)
     */
    async createSession(lecturerId: string, dto: CreateSessionDto) {
        // Verify lecturer owns the course
        const course = await this.prisma.course.findFirst({
            where: {
                id: dto.courseId,
                lecturerId,
            },
        });

        if (!course) {
            throw new ForbiddenException('You do not have permission to create sessions for this course');
        }

        const now = new Date();
        const endTime = dto.durationMinutes
            ? new Date(now.getTime() + dto.durationMinutes * 60 * 1000)
            : null;

        const qrCode = uuidv4();

        const session = await this.prisma.attendanceSession.create({
            data: {
                courseId: dto.courseId,
                title: dto.title || `Session ${now.toLocaleDateString()}`,
                startTime: now,
                endTime,
                qrCode,
                isActive: true,
            },
        });

        // Create session on blockchain
        const blockchainResult = await this.blockchainService.createSession(session.id);

        if (blockchainResult.txHash) {
            await this.prisma.attendanceSession.update({
                where: { id: session.id },
                data: { blockchainTxHash: blockchainResult.txHash },
            });
        }

        this.logger.log(`Created session ${session.id} for course ${dto.courseId}`);

        return {
            ...session,
            qrCode,
            blockchainTxHash: blockchainResult.txHash,
        };
    }

    /**
     * End attendance session
     */
    async endSession(sessionId: string, lecturerId: string) {
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: sessionId },
            include: { course: true },
        });

        if (!session) {
            throw new NotFoundException('Session not found');
        }

        if (session.course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have permission to end this session');
        }

        // End on blockchain
        await this.blockchainService.endSession(sessionId);

        // Update database
        const updatedSession = await this.prisma.attendanceSession.update({
            where: { id: sessionId },
            data: {
                isActive: false,
                endTime: new Date(),
            },
        });

        // Process absences for enrolled students who didn't attend
        await this.processAbsences(sessionId);

        return updatedSession;
    }

    /**
     * Process absences for students who didn't attend
     */
    private async processAbsences(sessionId: string) {
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: sessionId },
            include: {
                course: {
                    include: {
                        enrollments: {
                            include: { student: true },
                        },
                    },
                },
                attendanceRecords: true,
            },
        });

        if (!session) return;

        const attendedStudentIds = new Set(session.attendanceRecords.map(r => r.studentId));

        for (const enrollment of session.course.enrollments) {
            if (!attendedStudentIds.has(enrollment.studentId)) {
                // Mark as absent
                await this.prisma.attendanceRecord.create({
                    data: {
                        sessionId,
                        studentId: enrollment.studentId,
                        status: 'ABSENT',
                        isValid: true,
                        livenessCheckPassed: false,
                    },
                });

                // Deduct tokens
                try {
                    await this.walletService.deductTokens(
                        enrollment.studentId,
                        2, // ABSENCE_PENALTY
                        'Absence penalty',
                        sessionId,
                    );

                    // Record on blockchain
                    await this.blockchainService.recordAbsence(
                        sessionId,
                        enrollment.studentId,
                        'Unexcused absence',
                    );
                } catch (e) {
                    this.logger.warn(`Failed to process absence for ${enrollment.studentId}: ${e}`);
                }
            }
        }
    }

    /**
     * Verify attendance on blockchain
     */
    async verifyOnBlockchain(recordId: string) {
        const record = await this.prisma.attendanceRecord.findUnique({
            where: { id: recordId },
        });

        if (!record || !record.blockchainTxHash) {
            return { verified: false, message: 'No blockchain record found' };
        }

        const log = await this.blockchainLogService.getLogByTxHash(record.blockchainTxHash);

        return {
            verified: log?.status === 'CONFIRMED',
            txHash: record.blockchainTxHash,
            log,
        };
    }

    /**
     * Get student attendance history
     */
    async getStudentAttendanceHistory(studentId: string) {
        return this.prisma.attendanceRecord.findMany({
            where: { studentId },
            include: {
                session: {
                    include: {
                        course: {
                            select: {
                                id: true,
                                name: true,
                                code: true,
                            },
                        },
                    },
                },
            },
            orderBy: { timestamp: 'desc' },
        });
    }

    /**
     * Get attendance statistics for a course
     */
    async getCourseAttendanceStats(courseId: string) {
        const sessions = await this.prisma.attendanceSession.findMany({
            where: { courseId },
            include: {
                attendanceRecords: true,
            },
        });

        const enrollmentCount = await this.prisma.courseEnrollment.count({
            where: { courseId },
        });

        const stats = sessions.map(session => ({
            sessionId: session.id,
            title: session.title,
            date: session.startTime,
            totalEnrolled: enrollmentCount,
            present: session.attendanceRecords.filter(r => r.status === 'PRESENT').length,
            absent: session.attendanceRecords.filter(r => r.status === 'ABSENT').length,
            late: session.attendanceRecords.filter(r => r.status === 'LATE').length,
            invalid: session.attendanceRecords.filter(r => !r.isValid).length,
        }));

        return {
            courseId,
            totalSessions: sessions.length,
            enrollmentCount,
            sessions: stats,
        };
    }
}
