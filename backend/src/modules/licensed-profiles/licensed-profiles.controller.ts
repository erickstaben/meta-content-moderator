import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateLicensedProfileDto } from './dto/create-licensed-profile.dto';
import { ListLicensedProfilesDto } from './dto/list-licensed-profiles.dto';
import { UpdateLicensedProfileDto } from './dto/update-licensed-profile.dto';
import { LicensedProfilesService } from './licensed-profiles.service';

@Controller('api/licensed-profiles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class LicensedProfilesController {
  constructor(private readonly licensedProfilesService: LicensedProfilesService) {}

  @Get()
  list(@Query() query: ListLicensedProfilesDto) {
    return this.licensedProfilesService.listForTenant(query);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.licensedProfilesService.getById(id);
  }

  @Post()
  create(
    @Body() dto: CreateLicensedProfileDto,
    @Req() req: { user: JwtPayload },
  ) {
    return this.licensedProfilesService.createWithInvite(dto, req.user.userId);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateLicensedProfileDto) {
    return this.licensedProfilesService.setDisabled(id, dto.disabled);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.licensedProfilesService.remove(id);
  }

  @Post(':id/invites/resend')
  resendInvite(@Param('id') id: string, @Req() req: { user: JwtPayload }) {
    return this.licensedProfilesService.resendInvite(id, req.user.userId);
  }
}
