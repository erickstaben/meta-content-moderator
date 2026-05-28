import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Video } from '../../videos/entities/video.entity';

@Entity('consultants')
export class Consultant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  instagram_user_id!: string;

  @Column()
  instagram_username!: string;

  @Column({ type: 'text' })
  access_token!: string;

  @Column({ type: 'text', nullable: true })
  refresh_token?: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  expires_at?: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;

  @OneToMany(() => Video, (video) => video.consultant)
  videos!: Video[];
}
