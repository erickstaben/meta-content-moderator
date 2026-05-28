import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InstagramService } from '../instagram/instagram.service';
import { Consultant } from './entities/consultant.entity';

@Injectable()
export class ConsultantsService {
  constructor(
    @InjectRepository(Consultant)
    private readonly consultantRepository: Repository<Consultant>,
    private readonly instagramService: InstagramService,
  ) {}

  async findAll(): Promise<Consultant[]> {
    return this.consultantRepository.find({
      order: { created_at: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Consultant> {
    const consultant = await this.consultantRepository.findOne({ where: { id } });
    if (!consultant) {
      throw new NotFoundException('Consultant not found');
    }
    return consultant;
  }

  async findByInstagramUserId(instagramUserId: string): Promise<Consultant | null> {
    return this.consultantRepository.findOne({
      where: { instagram_user_id: instagramUserId },
    });
  }

  async upsertFromInstagram(params: {
    instagramUserId: string;
    instagramUsername: string;
    accessToken: string;
    expiresAt: Date;
  }): Promise<Consultant> {
    const existing = await this.findByInstagramUserId(params.instagramUserId);
    if (existing) {
      existing.instagram_username = params.instagramUsername;
      existing.access_token = params.accessToken;
      existing.expires_at = params.expiresAt;
      return this.consultantRepository.save(existing);
    }

    const created = this.consultantRepository.create({
      instagram_user_id: params.instagramUserId,
      instagram_username: params.instagramUsername,
      access_token: params.accessToken,
      expires_at: params.expiresAt,
    });

    return this.consultantRepository.save(created);
  }

  async getPostsFromInstagram(consultantId: string) {
    const consultant = await this.findOne(consultantId);
    return this.instagramService.getUserMedia(
      consultant.instagram_user_id,
      consultant.access_token,
    );
  }
}
