import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UpdateNotificationSettingsDto } from './dto/update-notification-settings.dto';
import { SettingsService } from './settings.service';

@Controller('api/settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('notifications')
  getNotifications() {
    return this.settingsService.getNotifications();
  }

  @Put('notifications')
  updateNotifications(@Body() dto: UpdateNotificationSettingsDto) {
    return this.settingsService.updateNotifications(dto);
  }
}
