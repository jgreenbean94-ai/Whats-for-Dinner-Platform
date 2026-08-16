import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockCreate = vi.hoisted(() => vi.fn());

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

import { extractItemsFromImage } from '@/lib/claude';

describe('extractItemsFromImage', () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it('returns parsed items from the API text response', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '[{"name":"Milk","category":"FRIDGE"}]' }],
    });

    const items = await extractItemsFromImage({
      imageBase64: 'ZmFrZQ==',
      mediaType: 'image/jpeg',
      mode: 'shelf',
    });

    expect(items).toEqual([{ name: 'Milk', category: 'FRIDGE' }]);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('returns an empty array when the response has no text block', async () => {
    mockCreate.mockResolvedValue({ content: [] });

    const items = await extractItemsFromImage({
      imageBase64: 'ZmFrZQ==',
      mediaType: 'image/jpeg',
      mode: 'receipt',
    });

    expect(items).toEqual([]);
  });
});
