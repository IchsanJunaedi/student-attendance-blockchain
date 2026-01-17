import { Controller, Get, Post, Put, Delete, Param, Body, Res, BadRequestException } from '@nestjs/common';
import { Response } from 'express';
import { LecturerService, CreateCourseDto, UpdateCourseDto } from './lecturer.service';
import { AttendanceService } from '../attendance/attendance.service';

@Controller('lecturers')
export class LecturerController {
    constructor(
        private readonly lecturerService: LecturerService,
        private readonly attendanceService: AttendanceService,
    ) { }

    /**
     * Get lecturer profile
     */
    @Get(':id/profile')
    async getProfile(@Param('id') id: string) {
        return this.lecturerService.getProfile(id);
    }

    /**
     * Get lecturer's courses
     */
    @Get(':id/courses')
    async getCourses(@Param('id') id: string) {
        return this.lecturerService.getCourses(id);
    }

    /**
     * Create new course
     */
    @Post(':id/courses')
    async createCourse(
        @Param('id') id: string,
        @Body() dto: CreateCourseDto,
    ) {
        if (!dto.code || !dto.name || !dto.semester) {
            throw new BadRequestException('code, name, and semester are required');
        }
        return this.lecturerService.createCourse(id, dto);
    }

    /**
     * Get course details
     */
    @Get(':id/courses/:courseId')
    async getCourseDetails(
        @Param('id') id: string,
        @Param('courseId') courseId: string,
    ) {
        return this.lecturerService.getCourseDetails(id, courseId);
    }

    /**
     * Update course
     */
    @Put(':id/courses/:courseId')
    async updateCourse(
        @Param('id') id: string,
        @Param('courseId') courseId: string,
        @Body() dto: UpdateCourseDto,
    ) {
        return this.lecturerService.updateCourse(id, courseId, dto);
    }

    /**
     * Delete course
     */
    @Delete(':id/courses/:courseId')
    async deleteCourse(
        @Param('id') id: string,
        @Param('courseId') courseId: string,
    ) {
        return this.lecturerService.deleteCourse(id, courseId);
    }

    /**
     * Create attendance session
     */
    @Post(':id/sessions')
    async createSession(
        @Param('id') id: string,
        @Body() body: { courseId: string; title?: string; durationMinutes?: number },
    ) {
        if (!body.courseId) {
            throw new BadRequestException('courseId is required');
        }
        return this.attendanceService.createSession(id, body);
    }

    /**
     * Get all sessions
     */
    @Get(':id/sessions')
    async getSessions(@Param('id') id: string) {
        return this.lecturerService.getLecturerSessions(id);
    }

    /**
     * Get session statistics
     */
    @Get(':id/sessions/:sessionId/stats')
    async getSessionStats(
        @Param('id') id: string,
        @Param('sessionId') sessionId: string,
    ) {
        return this.lecturerService.getSessionStats(id, sessionId);
    }

    /**
     * End session
     */
    @Post(':id/sessions/:sessionId/end')
    async endSession(
        @Param('id') id: string,
        @Param('sessionId') sessionId: string,
    ) {
        return this.attendanceService.endSession(sessionId, id);
    }

    /**
     * Export attendance as CSV
     */
    @Get(':id/sessions/:sessionId/export/csv')
    async exportCSV(
        @Param('id') id: string,
        @Param('sessionId') sessionId: string,
        @Res() res: Response,
    ) {
        const csv = await this.lecturerService.exportAttendanceCSV(id, sessionId);

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=attendance-${sessionId}.csv`);
        res.send(csv);
    }

    /**
     * Get course attendance statistics
     */
    @Get(':id/courses/:courseId/stats')
    async getCourseStats(
        @Param('id') id: string,
        @Param('courseId') courseId: string,
    ) {
        return this.attendanceService.getCourseAttendanceStats(courseId);
    }
}
