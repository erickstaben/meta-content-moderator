import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InstagramModule } from '../instagram/instagram.module';
import { Consultant } from './entities/consultant.entity';
import { ConsultantsController } from './consultants.controller';
import { ConsultantsService } from './consultants.service';

@Module({
  imports: [TypeOrmModule.forFeature([Consultant]), InstagramModule],
  providers: [ConsultantsService],
  controllers: [ConsultantsController],
  exports: [ConsultantsService, TypeOrmModule],
})
export class ConsultantsModule {}
