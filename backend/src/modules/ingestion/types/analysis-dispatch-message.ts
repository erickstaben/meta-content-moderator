/** Contract published to the analysis service queue (versioned payload). */
export interface AnalysisDispatchMessageV1 {
  version: 1;
  tenantId: string;
  licensedProfileId: string;
  mediaAssetId: string;
  queueJobId: string;
  ingestionEventId: string | null;
  externalMediaId: string;
  mediaType: string;
  storageKey: string;
  bucket: string;
  caption?: string | null;
  permalink?: string | null;
  publishedAt: string;
}
