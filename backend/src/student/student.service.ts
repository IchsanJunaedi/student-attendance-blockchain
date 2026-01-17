import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WalletService } from '../wallet/wallet.service';

@Injectable()
export class StudentService {
    private readonly logger = new Logger(StudentService.name);

    constructor(
        private prisma: PrismaService,
        private walletService: WalletService,
    ) { }

    /**
     * Get student profile with wallet and enrollments
     */
    async getProfile(studentId: string) {
        const student = await this.prisma.user.findUnique({
            where: { id: studentId, role: 'STUDENT' },
            include: {
                wallet: true,
                enrolledCourses: {
                    include: {
                        course: {
                            include: {
                                lecturer: {
                                    select: {
                                        id: true,
                                        name: true,
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        if (!student) {
            throw new NotFoundException('Student not found');
        }

        return student;
    }

    /**
     * Get student attendance history with statistics
     */
    async getAttendanceHistory(studentId: string) {
        const records = await this.prisma.attendanceRecord.findMany({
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

        const stats = {
            total: records.length,
            present: records.filter(r => r.status === 'PRESENT').length,
            absent: records.filter(r => r.status === 'ABSENT').length,
            late: records.filter(r => r.status === 'LATE').length,
            invalid: records.filter(r => !r.isValid).length,
        };

        stats['attendanceRate'] = stats.total > 0
            ? ((stats.present / stats.total) * 100).toFixed(1) + '%'
            : '0%';

        return {
            records,
            statistics: stats,
        };
    }

    /**
     * Get student's enrolled courses
     */
    async getCourses(studentId: string) {
        const enrollments = await this.prisma.courseEnrollment.findMany({
            where: { studentId },
            include: {
                course: {
                    include: {
                        lecturer: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        _count: {
                            select: {
                                attendanceSessions: true,
                            },
                        },
                    },
                },
            },
        });

        // Calculate attendance per course
        const coursesWithAttendance = await Promise.all(
            enrollments.map(async (enrollment) => {
                const totalSessions = await this.prisma.attendanceSession.count({
                    where: { courseId: enrollment.courseId },
                });

                const attendedSessions = await this.prisma.attendanceRecord.count({
                    where: {
                        studentId,
                        status: 'PRESENT',
                        session: { courseId: enrollment.courseId },
                    },
                });

                return {
                    ...enrollment,
                    totalSessions,
                    attendedSessions,
                    attendanceRate: totalSessions > 0
                        ? ((attendedSessions / totalSessions) * 100).toFixed(1) + '%'
                        : 'N/A',
                };
            })
        );

        return coursesWithAttendance;
    }

    /**
     * Get student wallet balance and transactions
     */
    async getWallet(studentId: string) {
        try {
            return await this.walletService.getWalletByUserId(studentId);
        } catch {
            // Create wallet if doesn't exist
            return this.walletService.createWallet({ userId: studentId, initialBalance: 0 });
        }
    }

    /**
     * Get today's classes for student
     */
    async getTodayClasses(studentId: string) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const enrollments = await this.prisma.courseEnrollment.findMany({
            where: { studentId },
            select: { courseId: true },
        });

        const courseIds = enrollments.map(e => e.courseId);

        const sessions = await this.prisma.attendanceSession.findMany({
            where: {
                courseId: { in: courseIds },
                startTime: {
                    gte: today,
                    lt: tomorrow,
                },
            },
            include: {
                course: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
                attendanceRecords: {
                    where: { studentId },
                },
            },
            orderBy: { startTime: 'asc' },
        });

        return sessions.map(session => ({
            ...session,
            hasAttended: session.attendanceRecords.length > 0,
            attendanceStatus: session.attendanceRecords[0]?.status || null,
        }));
    }

    /**
     * Get upcoming sessions for student
     */
    async getUpcomingSessions(studentId: string, limit: number = 10) {
        const enrollments = await this.prisma.courseEnrollment.findMany({
            where: { studentId },
            select: { courseId: true },
        });

        const courseIds = enrollments.map(e => e.courseId);

        return this.prisma.attendanceSession.findMany({
            where: {
                courseId: { in: courseIds },
                startTime: { gte: new Date() },
                isActive: true,
            },
            include: {
                course: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                    },
                },
            },
            orderBy: { startTime: 'asc' },
            take: limit,
        });
    }
}
