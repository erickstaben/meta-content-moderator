import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ConsultantsService } from './consultants.service';

@Controller('api/consultants')
@UseGuards(JwtAuthGuard)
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
