import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RulesController } from './rules.controller';
import { RulesService } from './rules.service';

@Module({
  imports: [AuthJwtModule],
  controllers: [RulesController],
  providers: [RulesService, RolesGuard],
  exports: [RulesService],
})
export class RulesModule {}
