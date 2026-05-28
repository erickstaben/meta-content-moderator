import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Consultant } from '../../consultants/entities/consultant.entity';

@Entity('videos')
export class Video {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  consultant_id!: string;

  @Index()
  @Column()
  instagram_media_id!: string;

  @Column({ nullable: true })
  title?: string;

  @Column({ type: 'text', nullable: true })
  url?: string;

  @Column({ type: 'text', nullable: true })
  local_file_path?: string;

  @Column({ type: 'timestamptz', nullable: true })
  downloaded_at?: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @ManyToOne(() => Consultant, (consultant) => consultant.videos, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'consultant_id' })
  consultant!: Consultant;
}
