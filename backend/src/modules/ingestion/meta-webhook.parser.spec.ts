import { parseMetaWebhookPayload } from './meta-webhook.parser';

describe('parseMetaWebhookPayload', () => {
  it('parses legacy media_id payload', () => {
    const entries = parseMetaWebhookPayload({
      object: 'instagram',
      entry: [
        {
          id: '17841400001',
          time: 1710000000,
          changes: [{ field: 'media', value: { media_id: '17900001' } }],
        },
      ],
    });

    expect(entries).toHaveLength(1);
    expect(entries[0].externalUserId).toBe('17841400001');
    expect(entries[0].externalMediaId).toBe('17900001');
    expect(entries[0].field).toBe('media');
  });

  it('parses comments webhook with nested media object', () => {
    const entries = parseMetaWebhookPayload({
      object: 'instagram',
      entry: [
        {
          id: '17841400001',
          time: 1710000001,
          changes: [
            {
              field: 'comments',
              value: {
                id: 'comment-1',
                text: 'Nice post',
                media: { id: '17900002', media_product_type: 'FEED' },
              },
            },
          ],
        },
      ],
    });

    expect(entries).toHaveLength(1);
    expect(entries[0].externalMediaId).toBe('17900002');
    expect(entries[0].field).toBe('comments');
  });

  it('returns empty for invalid payloads', () => {
    expect(parseMetaWebhookPayload(null)).toEqual([]);
    expect(parseMetaWebhookPayload({ entry: [] })).toEqual([]);
  });
});
