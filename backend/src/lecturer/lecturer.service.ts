import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateCourseDto {
    code: string;
    name: string;
    description?: string;
    credits?: number;
    semester: string;
}

export interface UpdateCourseDto {
    name?: string;
    description?: string;
    credits?: number;
    semester?: string;
    isActive?: boolean;
}

@Injectable()
export class LecturerService {
    private readonly logger = new Logger(LecturerService.name);

    constructor(private prisma: PrismaService) { }

    /**
     * Get lecturer profile
     */
    async getProfile(lecturerId: string) {
        const lecturer = await this.prisma.user.findUnique({
            where: { id: lecturerId, role: 'LECTURER' },
            include: {
                coursesAsLecturer: {
                    include: {
                        _count: {
                            select: {
                                enrollments: true,
                                attendanceSessions: true,
                            },
                        },
                    },
                },
            },
        });

        if (!lecturer) {
            throw new NotFoundException('Lecturer not found');
        }

        return lecturer;
    }

    /**
     * Get lecturer's courses
     */
    async getCourses(lecturerId: string) {
        const courses = await this.prisma.course.findMany({
            where: { lecturerId },
            include: {
                _count: {
                    select: {
                        enrollments: true,
                        attendanceSessions: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        return courses;
    }

    /**
     * Create a new course
     */
    async createCourse(lecturerId: string, dto: CreateCourseDto) {
        // Verify lecturer exists
        const lecturer = await this.prisma.user.findUnique({
            where: { id: lecturerId, role: 'LECTURER' },
        });

        if (!lecturer) {
            throw new NotFoundException('Lecturer not found');
        }

        const course = await this.prisma.course.create({
            data: {
                code: dto.code,
                name: dto.name,
                description: dto.description,
                credits: dto.credits || 3,
                semester: dto.semester,
                lecturerId,
            },
        });

        this.logger.log(`Created course ${course.code} by lecturer ${lecturerId}`);

        return course;
    }

    /**
     * Update course
     */
    async updateCourse(lecturerId: string, courseId: string, dto: UpdateCourseDto) {
        const course = await this.prisma.course.findUnique({
            where: { id: courseId },
        });

        if (!course) {
            throw new NotFoundException('Course not found');
        }

        if (course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have permission to update this course');
        }

        return this.prisma.course.update({
            where: { id: courseId },
            data: dto,
        });
    }

    /**
     * Delete course
     */
    async deleteCourse(lecturerId: string, courseId: string) {
        const course = await this.prisma.course.findUnique({
            where: { id: courseId },
        });

        if (!course) {
            throw new NotFoundException('Course not found');
        }

        if (course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have permission to delete this course');
        }

        // Soft delete by setting isActive to false
        return this.prisma.course.update({
            where: { id: courseId },
            data: { isActive: false },
        });
    }

    /**
     * Get course details with enrollments
     */
    async getCourseDetails(lecturerId: string, courseId: string) {
        const course = await this.prisma.course.findUnique({
            where: { id: courseId },
            include: {
                enrollments: {
                    include: {
                        student: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                nimNip: true,
                            },
                        },
                    },
                },
                attendanceSessions: {
                    orderBy: { startTime: 'desc' },
                    take: 10,
                },
            },
        });

        if (!course) {
            throw new NotFoundException('Course not found');
        }

        if (course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have access to this course');
        }

        return course;
    }

    /**
     * Get attendance statistics for a session
     */
    async getSessionStats(lecturerId: string, sessionId: string) {
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: sessionId },
            include: {
                course: true,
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

        if (session.course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have access to this session');
        }

        const enrollmentCount = await this.prisma.courseEnrollment.count({
            where: { courseId: session.courseId },
        });

        const stats = {
            sessionId: session.id,
            title: session.title,
            courseName: session.course.name,
            startTime: session.startTime,
            endTime: session.endTime,
            isActive: session.isActive,
            totalEnrolled: enrollmentCount,
            present: session.attendanceRecords.filter(r => r.status === 'PRESENT').length,
            absent: session.attendanceRecords.filter(r => r.status === 'ABSENT').length,
            late: session.attendanceRecords.filter(r => r.status === 'LATE').length,
            invalid: session.attendanceRecords.filter(r => !r.isValid).length,
            attendanceRate: enrollmentCount > 0
                ? (session.attendanceRecords.filter(r => r.status === 'PRESENT').length / enrollmentCount * 100).toFixed(1)
                : 0,
            records: session.attendanceRecords,
        };

        return stats;
    }

    /**
     * Get all sessions for a lecturer
     */
    async getLecturerSessions(lecturerId: string) {
        return this.prisma.attendanceSession.findMany({
            where: {
                course: {
                    lecturerId,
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
                _count: {
                    select: {
                        attendanceRecords: true,
                    },
                },
            },
            orderBy: { startTime: 'desc' },
        });
    }

    /**
     * Export attendance data as CSV format
     */
    async exportAttendanceCSV(lecturerId: string, sessionId: string): Promise<string> {
        const session = await this.prisma.attendanceSession.findUnique({
            where: { id: sessionId },
            include: {
                course: true,
                attendanceRecords: {
                    include: {
                        student: {
                            select: {
                                name: true,
                                nimNip: true,
                                email: true,
                            },
                        },
                    },
                    orderBy: { timestamp: 'asc' },
                },
            },
        });

        if (!session) {
            throw new NotFoundException('Session not found');
        }

        if (session.course.lecturerId !== lecturerId) {
            throw new ForbiddenException('You do not have access to this session');
        }

        // Build CSV
        const headers = ['No', 'NIM', 'Nama', 'Status', 'Waktu', 'Valid', 'Token Liveness'];
        const rows = session.attendanceRecords.map((record, index) => [
            index + 1,
            record.student.nimNip || '-',
            record.student.name,
            record.status,
            record.timestamp.toISOString(),
            record.isValid ? 'Ya' : 'Tidak',
            record.livenessCheckPassed ? 'Lulus' : 'Gagal',
        ]);

        const csv = [
            `Course: ${session.course.name} (${session.course.code})`,
            `Session: ${session.title}`,
            `Date: ${session.startTime.toLocaleDateString()}`,
            '',
            headers.join(','),
            ...rows.map(row => row.join(',')),
        ].join('\n');

        return csv;
    }
}
