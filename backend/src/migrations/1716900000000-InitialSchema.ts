import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1716900000000 implements MigrationInterface {
  name = 'InitialSchema1716900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS consultants (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        instagram_user_id varchar NOT NULL UNIQUE,
        instagram_username varchar NOT NULL,
        access_token text NOT NULL,
        refresh_token text,
        expires_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS videos (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        consultant_id uuid NOT NULL,
        instagram_media_id varchar NOT NULL,
        title varchar,
        url text,
        local_file_path text,
        downloaded_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT fk_videos_consultant_id
          FOREIGN KEY (consultant_id) REFERENCES consultants(id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_videos_consultant_id ON videos(consultant_id)',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS idx_videos_instagram_media_id ON videos(instagram_media_id)',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS idx_videos_instagram_media_id');
    await queryRunner.query('DROP INDEX IF EXISTS idx_videos_consultant_id');
    await queryRunner.query('DROP TABLE IF EXISTS videos');
    await queryRunner.query('DROP TABLE IF EXISTS consultants');
  }
}
