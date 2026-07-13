import { ConfigService } from '@nestjs/config';
import type { Rule, RuleSet } from '@prisma/client';
import type { AnalysisDispatchMessageV1 } from '../ingestion/types/analysis-dispatch-message';
import type { SubmitJobPayload } from './processing.types';

type RuleSetWithRules = RuleSet & { rules: Rule[] };

export function buildJobPayload(
  message: AnalysisDispatchMessageV1,
  ruleSet: RuleSetWithRules | null,
  configService: ConfigService,
  scheduling?: { priority?: number | null; deadline?: string | null },
): SubmitJobPayload {
  const publicBase =
    configService.get<string>('MODERATOR_PUBLIC_BASE_URL') ??
    `http://localhost:${configService.get<number>('PORT') ?? 3000}`;
  const callbackUrl = `${publicBase.replace(/\/$/, '')}/api/v1/processing/callbacks`;

  return {
    queueJobId: message.queueJobId,
    tenantId: message.tenantId,
    licensedProfileId: message.licensedProfileId,
    mediaAssetId: message.mediaAssetId,
    ...(scheduling?.priority != null ? { priority: scheduling.priority } : {}),
    ...(scheduling?.deadline ? { deadline: scheduling.deadline } : {}),
    media: {
      externalMediaId: message.externalMediaId,
      mediaType: message.mediaType,
      bucket: message.bucket,
      storageKey: message.storageKey,
      caption: message.caption,
      permalink: message.permalink,
      publishedAt: message.publishedAt,
    },
    analysis: ruleSet
      ? {
          model: 'default',
          ruleSet: {
            id: ruleSet.id,
            version: ruleSet.version,
            rules: ruleSet.rules.map((r) => ({
              code: r.code,
              description: r.description,
              severity: r.severity,
            })),
          },
        }
      : undefined,
    callbackUrl,
  };
}
