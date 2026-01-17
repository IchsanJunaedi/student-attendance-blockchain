import { Controller, Get, Post, Put, Param, Body, Query, BadRequestException } from '@nestjs/common';
import { AdminService, OverrideAttendanceDto } from './admin.service';
import { BlockchainLogService } from '../blockchain-log/blockchain-log.service';

@Controller('admin')
export class AdminController {
    constructor(
        private readonly adminService: AdminService,
        private readonly blockchainLogService: BlockchainLogService,
    ) { }

    /**
     * Get all users
     */
    @Get('users')
    async getAllUsers(
        @Query('role') role?: string,
        @Query('isActive') isActive?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        return this.adminService.getAllUsers(
            role,
            isActive !== undefined ? isActive === 'true' : undefined,
            limit ? parseInt(limit) : 100,
            offset ? parseInt(offset) : 0,
        );
    }

    /**
     * Get user details
     */
    @Get('users/:id')
    async getUserDetails(@Param('id') id: string) {
        return this.adminService.getUserDetails(id);
    }

    /**
     * Toggle user status
     */
    @Put('users/:id/toggle-status')
    async toggleUserStatus(@Param('id') id: string) {
        return this.adminService.toggleUserStatus(id);
    }

    /**
     * Get all courses
     */
    @Get('courses')
    async getAllCourses(
        @Query('isActive') isActive?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        return this.adminService.getAllCourses(
            isActive !== undefined ? isActive === 'true' : undefined,
            limit ? parseInt(limit) : 100,
            offset ? parseInt(offset) : 0,
        );
    }

    /**
     * Get all sessions
     */
    @Get('sessions')
    async getAllSessions(
        @Query('isActive') isActive?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        return this.adminService.getAllSessions(
            isActive !== undefined ? isActive === 'true' : undefined,
            limit ? parseInt(limit) : 100,
            offset ? parseInt(offset) : 0,
        );
    }

    /**
     * Get blockchain dashboard
     */
    @Get('blockchain-dashboard')
    async getBlockchainDashboard() {
        return this.adminService.getBlockchainDashboard();
    }

    /**
     * Get blockchain logs
     */
    @Get('blockchain-logs')
    async getBlockchainLogs(
        @Query('action') action?: string,
        @Query('status') status?: string,
        @Query('isValid') isValid?: string,
        @Query('sessionId') sessionId?: string,
        @Query('limit') limit?: string,
        @Query('offset') offset?: string,
    ) {
        return this.blockchainLogService.getLogs(
            {
                action,
                status,
                isValid: isValid !== undefined ? isValid === 'true' : undefined,
                sessionId,
            },
            limit ? parseInt(limit) : 100,
            offset ? parseInt(offset) : 0,
        );
    }

    /**
     * Get invalid attempts
     */
    @Get('invalid-attempts')
    async getInvalidAttempts(@Query('limit') limit?: string) {
        return this.adminService.getInvalidAttempts(limit ? parseInt(limit) : 100);
    }

    /**
     * Override attendance
     */
    @Post('attendance/override')
    async overrideAttendance(@Body() dto: OverrideAttendanceDto) {
        if (!dto.attendanceId || !dto.newStatus || !dto.reason || !dto.adminId) {
            throw new BadRequestException('attendanceId, newStatus, reason, and adminId are required');
        }
        return this.adminService.overrideAttendance(dto);
    }

    /**
     * Validate/invalidate attendance
     */
    @Put('attendance/:id/validate')
    async validateAttendance(
        @Param('id') id: string,
        @Body() body: { isValid: boolean; reason?: string },
    ) {
        if (body.isValid === undefined) {
            throw new BadRequestException('isValid is required');
        }
        return this.adminService.validateAttendance(id, body.isValid, body.reason);
    }

    /**
     * Get system statistics
     */
    @Get('statistics')
    async getStatistics() {
        return this.adminService.getStatistics();
    }
}
