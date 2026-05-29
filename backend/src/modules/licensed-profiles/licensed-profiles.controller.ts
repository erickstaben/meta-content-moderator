import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateLicensedProfileDto } from './dto/create-licensed-profile.dto';
import { LicensedProfilesService } from './licensed-profiles.service';

@Controller('api/licensed-profiles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class LicensedProfilesController {
  constructor(private readonly licensedProfilesService: LicensedProfilesService) {}

  @Get()
  list() {
    return this.licensedProfilesService.listForTenant();
  }

  @Post()
  create(
    @Body() dto: CreateLicensedProfileDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.licensedProfilesService.createWithInvite(dto, req.user.userId);
  }
}
