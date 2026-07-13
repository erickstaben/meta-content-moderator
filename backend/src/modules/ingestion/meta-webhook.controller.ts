import {
  Body,
  Controller,
  Get,
  HttpCode,
  Logger,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { MetaWebhookGuard } from './guards/meta-webhook.guard';
import { IngestionService } from './ingestion.service';

@Controller('webhooks/meta')
export class MetaWebhookController {
  private readonly logger = new Logger(MetaWebhookController.name);

  constructor(
    private readonly ingestionService: IngestionService,
    private readonly configService: ConfigService,
  ) {}

  @Get('instagram')
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    const expected = this.configService.get<string>('META_WEBHOOK_VERIFY_TOKEN');
    if (mode === 'subscribe' && expected && verifyToken === expected) {
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Forbidden');
  }

  @Post('instagram')
  @HttpCode(200)
  @UseGuards(MetaWebhookGuard)
  async receive(@Body() body: unknown) {
    const result = await this.ingestionService.receiveWebhookPayload(body);
    this.logger.log(
      `Webhook processed: accepted=${result.accepted} skipped=${result.skipped}`,
    );
    return result;
  }
}
