import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateRuleSetDto } from './dto/create-rule-set.dto';
import { UpdateRuleSetDto } from './dto/update-rule-set.dto';
import { RulesService } from './rules.service';

@Controller('api/rules')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TENANT_ADMIN, UserRole.SUPER_ADMIN)
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  list() {
    return this.rulesService.listRuleSets();
  }

  @Post()
  create(@Body() dto: CreateRuleSetDto) {
    return this.rulesService.createRuleSet(dto.name, dto.rules);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateRuleSetDto) {
    return this.rulesService.updateRuleSet(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.rulesService.deleteRuleSet(id);
  }
}
