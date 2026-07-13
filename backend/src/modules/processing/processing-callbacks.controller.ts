import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ProcessingWebhookGuard } from './guards/processing-webhook.guard';
import { ProcessingCallbacksService } from './processing-callbacks.service';
import type { ProcessingCallbackEnvelope } from './processing.types';

@Controller('api/v1/processing')
export class ProcessingCallbacksController {
  constructor(private readonly callbacksService: ProcessingCallbacksService) {}

  @Post('callbacks')
  @UseGuards(ProcessingWebhookGuard)
  handleCallback(@Body() envelope: ProcessingCallbackEnvelope) {
    return this.callbacksService.handle(envelope);
  }
}
