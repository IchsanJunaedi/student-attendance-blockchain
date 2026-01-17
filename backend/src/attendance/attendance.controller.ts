import { Controller, Get, Post, Param, Body, Query, BadRequestException } from '@nestjs/common';
import { AttendanceService, MarkAttendanceDto, CreateSessionDto } from './attendance.service';

@Controller('attendance')
export class AttendanceController {
    constructor(private readonly attendanceService: AttendanceService) { }

    /**
     * Mark attendance for a student
     * Requires: sessionId, studentId, livenessToken
     */
    @Post('mark')
    async markAttendance(@Body() dto: MarkAttendanceDto) {
        if (!dto.sessionId || !dto.studentId || !dto.livenessToken) {
            throw new BadRequestException('sessionId, studentId, and livenessToken are required');
        }

        return this.attendanceService.markAttendance(dto);
    }

    /**
     * Get session details
     */
    @Get('sessions/:id')
    async getSession(@Param('id') id: string) {
        return this.attendanceService.getSession(id);
    }

    /**
     * Get attendance records for a session
     */
    @Get('sessions/:id/records')
    async getSessionRecords(@Param('id') id: string) {
        return this.attendanceService.getSessionRecords(id);
    }

    /**
     * Create new attendance session (lecturer)
     */
    @Post('sessions')
    async createSession(
        @Body() body: { lecturerId: string } & CreateSessionDto,
    ) {
        if (!body.lecturerId || !body.courseId) {
            throw new BadRequestException('lecturerId and courseId are required');
        }

        return this.attendanceService.createSession(body.lecturerId, {
            courseId: body.courseId,
            title: body.title,
            durationMinutes: body.durationMinutes,
        });
    }

    /**
     * End attendance session
     */
    @Post('sessions/:id/end')
    async endSession(
        @Param('id') id: string,
        @Body() body: { lecturerId: string },
    ) {
        if (!body.lecturerId) {
            throw new BadRequestException('lecturerId is required');
        }

        return this.attendanceService.endSession(id, body.lecturerId);
    }

    /**
     * Verify attendance on blockchain
     */
    @Get('verify/:recordId')
    async verifyOnBlockchain(@Param('recordId') recordId: string) {
        return this.attendanceService.verifyOnBlockchain(recordId);
    }

    /**
     * Get student attendance history
     */
    @Get('student/:studentId/history')
    async getStudentHistory(@Param('studentId') studentId: string) {
        return this.attendanceService.getStudentAttendanceHistory(studentId);
    }

    /**
     * Get course attendance statistics
     */
    @Get('course/:courseId/stats')
    async getCourseStats(@Param('courseId') courseId: string) {
        return this.attendanceService.getCourseAttendanceStats(courseId);
    }
}
