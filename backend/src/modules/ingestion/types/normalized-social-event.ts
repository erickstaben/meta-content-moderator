export interface NormalizedSocialEvent {
  platform: 'instagram';
  externalMediaId: string;
  externalUserId: string;
  mediaType: string;
  caption?: string | null;
  permalink?: string | null;
  sourceUrl?: string | null;
  publishedAt: string;
}
