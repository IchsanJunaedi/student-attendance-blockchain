import { Controller, Get, Param, Query } from '@nestjs/common';
import { StudentService } from './student.service';

@Controller('students')
export class StudentController {
    constructor(private readonly studentService: StudentService) { }

    /**
     * Get student profile
     */
    @Get(':id/profile')
    async getProfile(@Param('id') id: string) {
        return this.studentService.getProfile(id);
    }

    /**
     * Get student attendance history with statistics
     */
    @Get(':id/attendance')
    async getAttendanceHistory(@Param('id') id: string) {
        return this.studentService.getAttendanceHistory(id);
    }

    /**
     * Get student's enrolled courses with attendance rate
     */
    @Get(':id/courses')
    async getCourses(@Param('id') id: string) {
        return this.studentService.getCourses(id);
    }

    /**
     * Get student wallet
     */
    @Get(':id/wallet')
    async getWallet(@Param('id') id: string) {
        return this.studentService.getWallet(id);
    }

    /**
     * Get today's classes
     */
    @Get(':id/today')
    async getTodayClasses(@Param('id') id: string) {
        return this.studentService.getTodayClasses(id);
    }

    /**
     * Get upcoming sessions
     */
    @Get(':id/upcoming')
    async getUpcomingSessions(
        @Param('id') id: string,
        @Query('limit') limit?: string,
    ) {
        return this.studentService.getUpcomingSessions(id, limit ? parseInt(limit) : 10);
    }
}
