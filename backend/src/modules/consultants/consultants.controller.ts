import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ConsultantsService } from './consultants.service';

@Controller('api/consultants')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class ConsultantsController {
  constructor(private readonly consultantsService: ConsultantsService) {}

  @Get()
  async getConsultants() {
    return this.consultantsService.findAll();
  }

  @Get(':id')
  async getConsultant(@Param('id') id: string) {
    return this.consultantsService.findOne(id);
  }

  @Get(':id/posts')
  async getConsultantPosts(@Param('id') id: string) {
    return this.consultantsService.getPostsFromInstagram(id);
  }
}
