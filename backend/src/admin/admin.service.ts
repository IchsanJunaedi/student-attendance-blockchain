import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainLogService } from '../blockchain-log/blockchain-log.service';

export interface OverrideAttendanceDto {
    attendanceId: string;
    newStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
    reason: string;
    adminId: string;
}

@Injectable()
export class AdminService {
    private readonly logger = new Logger(AdminService.name);

    constructor(
        private prisma: PrismaService,
        private blockchainLogService: BlockchainLogService,
    ) { }

    /**
     * Get all users with filters
     */
    async getAllUsers(role?: string, isActive?: boolean, limit: number = 100, offset: number = 0) {
        const where: any = {};
        if (role) where.role = role;
        if (isActive !== undefined) where.isActive = isActive;

        const [users, total] = await Promise.all([
            this.prisma.user.findMany({
                where,
                select: {
                    id: true,
                    email: true,
                    name: true,
                    role: true,
                    nimNip: true,
                    isActive: true,
                    createdAt: true,
                    _count: {
                        select: {
                            attendanceRecords: true,
                            coursesAsLecturer: true,
                            enrolledCourses: true,
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
                take: limit,
                skip: offset,
            }),
            this.prisma.user.count({ where }),
        ]);

        return { users, total, limit, offset };
    }

    /**
     * Get all courses with statistics
     */
    async getAllCourses(isActive?: boolean, limit: number = 100, offset: number = 0) {
        const where: any = {};
        if (isActive !== undefined) where.isActive = isActive;

        const [courses, total] = await Promise.all([
            this.prisma.course.findMany({
                where,
                include: {
                    lecturer: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                        },
                    },
                    _count: {
                        select: {
                            enrollments: true,
                            attendanceSessions: true,
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
                take: limit,
                skip: offset,
            }),
            this.prisma.course.count({ where }),
        ]);

        return { courses, total, limit, offset };
    }

    /**
     * Get all sessions with statistics
     */
    async getAllSessions(isActive?: boolean, limit: number = 100, offset: number = 0) {
        const where: any = {};
        if (isActive !== undefined) where.isActive = isActive;

        const [sessions, total] = await Promise.all([
            this.prisma.attendanceSession.findMany({
                where,
                include: {
                    course: {
                        select: {
                            id: true,
                            name: true,
                            code: true,
                            lecturer: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                        },
                    },
                    _count: {
                        select: {
                            attendanceRecords: true,
                        },
                    },
                },
                orderBy: { startTime: 'desc' },
                take: limit,
                skip: offset,
            }),
            this.prisma.attendanceSession.count({ where }),
        ]);

        return { sessions, total, limit, offset };
    }

    /**
     * Get master blockchain log dashboard
     */
    async getBlockchainDashboard() {
        const stats = await this.blockchainLogService.getStatistics();
        const recentLogs = await this.blockchainLogService.getLogs({}, 20, 0);
        const invalidAttempts = await this.blockchainLogService.getInvalidAttempts(10);

        return {
            statistics: stats,
            recentLogs: recentLogs.logs,
            invalidAttempts,
        };
    }

    /**
     * Get all invalid attendance attempts
     */
    async getInvalidAttempts(limit: number = 100) {
        const invalidRecords = await this.prisma.attendanceRecord.findMany({
            where: { isValid: false },
            include: {
                student: {
                    select: {
                        id: true,
                        name: true,
                        nimNip: true,
                    },
                },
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
            orderBy: { createdAt: 'desc' },
            take: limit,
        });

        const blockchainInvalid = await this.blockchainLogService.getInvalidAttempts(limit);

        return {
            attendanceRecords: invalidRecords,
            blockchainLogs: blockchainInvalid,
        };
    }

    /**
     * Override attendance status
     */
    async overrideAttendance(dto: OverrideAttendanceDto) {
        const attendance = await this.prisma.attendanceRecord.findUnique({
            where: { id: dto.attendanceId },
            include: {
                student: true,
                session: true,
            },
        });

        if (!attendance) {
            throw new NotFoundException('Attendance record not found');
        }

        // Update attendance record
        const updated = await this.prisma.attendanceRecord.update({
            where: { id: dto.attendanceId },
            data: {
                status: dto.newStatus,
                isValid: true,
                invalidReason: `Overridden by admin: ${dto.reason}`,
            },
        });

        // Log the override
        await this.blockchainLogService.createLog({
            txHash: `OVERRIDE-${Date.now()}-${dto.attendanceId}`,
            action: 'ADMIN_OVERRIDE',
            payload: {
                attendanceId: dto.attendanceId,
                previousStatus: attendance.status,
                newStatus: dto.newStatus,
                reason: dto.reason,
                adminId: dto.adminId,
                timestamp: new Date().toISOString(),
            },
            status: 'CONFIRMED',
            isValid: true,
            sessionId: attendance.sessionId,
        });

        this.logger.log(`Admin ${dto.adminId} overrode attendance ${dto.attendanceId} to ${dto.newStatus}`);

        return updated;
    }

    /**
     * Mark attendance as valid/invalid
     */
    async validateAttendance(attendanceId: string, isValid: boolean, reason?: string) {
        const attendance = await this.prisma.attendanceRecord.findUnique({
            where: { id: attendanceId },
        });

        if (!attendance) {
            throw new NotFoundException('Attendance record not found');
        }

        return this.prisma.attendanceRecord.update({
            where: { id: attendanceId },
            data: {
                isValid,
                invalidReason: !isValid ? reason : null,
            },
        });
    }

    /**
     * Get system statistics
     */
    async getStatistics() {
        const [
            totalUsers,
            totalStudents,
            totalLecturers,
            totalCourses,
            totalSessions,
            totalAttendance,
            validAttendance,
            invalidAttendance,
        ] = await Promise.all([
            this.prisma.user.count(),
            this.prisma.user.count({ where: { role: 'STUDENT' } }),
            this.prisma.user.count({ where: { role: 'LECTURER' } }),
            this.prisma.course.count(),
            this.prisma.attendanceSession.count(),
            this.prisma.attendanceRecord.count(),
            this.prisma.attendanceRecord.count({ where: { isValid: true, status: 'PRESENT' } }),
            this.prisma.attendanceRecord.count({ where: { isValid: false } }),
        ]);

        const blockchainStats = await this.blockchainLogService.getStatistics();

        return {
            users: {
                total: totalUsers,
                students: totalStudents,
                lecturers: totalLecturers,
                admins: totalUsers - totalStudents - totalLecturers,
            },
            courses: totalCourses,
            sessions: totalSessions,
            attendance: {
                total: totalAttendance,
                valid: validAttendance,
                invalid: invalidAttendance,
                rate: totalAttendance > 0 ? (validAttendance / totalAttendance * 100).toFixed(1) : 0,
            },
            blockchain: blockchainStats,
        };
    }

    /**
     * Get user by ID with full details
     */
    async getUserDetails(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: {
                wallet: {
                    include: {
                        transactions: {
                            orderBy: { createdAt: 'desc' },
                            take: 10,
                        },
                    },
                },
                attendanceRecords: {
                    orderBy: { createdAt: 'desc' },
                    take: 20,
                    include: {
                        session: {
                            include: {
                                course: true,
                            },
                        },
                    },
                },
                coursesAsLecturer: true,
                enrolledCourses: {
                    include: {
                        course: true,
                    },
                },
            },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        return user;
    }

    /**
     * Toggle user active status
     */
    async toggleUserStatus(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }

        return this.prisma.user.update({
            where: { id: userId },
            data: { isActive: !user.isActive },
        });
    }
}
