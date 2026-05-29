import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { ConsultantsModule } from '../consultants/consultants.module';
import { InstagramModule } from '../instagram/instagram.module';
import { TenantsModule } from '../tenants/tenants.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [PassportModule, InstagramModule, ConsultantsModule, TenantsModule],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}
