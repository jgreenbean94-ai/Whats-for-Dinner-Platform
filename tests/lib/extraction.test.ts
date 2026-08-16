import { describe, it, expect } from 'vitest';
import { parseExtractionResponse } from '@/lib/extraction';

describe('parseExtractionResponse', () => {
  it('parses a valid JSON array of items', () => {
    const raw = JSON.stringify([{ name: 'Milk', category: 'FRIDGE' }, { name: 'Rice' }]);
    expect(parseExtractionResponse(raw)).toEqual([
      { name: 'Milk', category: 'FRIDGE' },
      { name: 'Rice' },
    ]);
  });

  it('drops invalid entries but keeps valid ones', () => {
    const raw = JSON.stringify([{ name: 'Milk' }, { category: 'FRIDGE' }, { name: '' }]);
    expect(parseExtractionResponse(raw)).toEqual([{ name: 'Milk' }]);
  });

  it('returns an empty array for malformed JSON', () => {
    expect(parseExtractionResponse('not json')).toEqual([]);
  });

  it('returns an empty array when the top level is not an array', () => {
    expect(parseExtractionResponse(JSON.stringify({ name: 'Milk' }))).toEqual([]);
  });

  it('rejects an invalid category value', () => {
    const raw = JSON.stringify([{ name: 'Milk', category: 'NOT_A_CATEGORY' }]);
    expect(parseExtractionResponse(raw)).toEqual([]);
  });
});
