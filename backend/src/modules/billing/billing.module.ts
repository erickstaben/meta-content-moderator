import { Module } from '@nestjs/common';
import { AuthJwtModule } from '../auth/auth-jwt.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { BillingController } from './billing.controller';

@Module({
  imports: [AuthJwtModule],
  controllers: [BillingController],
  providers: [RolesGuard],
})
export class BillingApiModule {}
