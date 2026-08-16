import Anthropic from '@anthropic-ai/sdk';
import { parseExtractionResponse, type ExtractedItem } from './extraction';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type ScanMode = 'receipt' | 'shelf';

const RECEIPT_PROMPT = `You are extracting grocery items from a photo of a store receipt.
List every distinct product line you can identify.
Return ONLY a JSON array like [{"name": "...", "category": "PANTRY"|"FRIDGE"|"FREEZER"|"HOUSEHOLD", "quantity": "..."}].
Omit "category" or "quantity" for a given item if you can't confidently infer it. No prose, no markdown code fences, just the JSON array.`;

const SHELF_PROMPT = `You are identifying grocery or household items visible in a photo of a pantry shelf, fridge, or freezer.
List every distinct item you can identify.
Return ONLY a JSON array like [{"name": "...", "category": "PANTRY"|"FRIDGE"|"FREEZER"|"HOUSEHOLD"}].
Omit "category" if you can't confidently infer it. No prose, no markdown code fences, just the JSON array.`;

export async function extractItemsFromImage(params: {
  imageBase64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/heic';
  mode: ScanMode;
}): Promise<ExtractedItem[]> {
  const prompt = params.mode === 'receipt' ? RECEIPT_PROMPT : SHELF_PROMPT;

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: params.mediaType, data: params.imageBase64 } },
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') return [];

  return parseExtractionResponse(textBlock.text.trim());
}
