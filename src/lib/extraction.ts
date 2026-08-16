import { z } from 'zod';

export const CategorySchema = z.enum(['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD']);

export const ExtractedItemSchema = z.object({
  name: z.string().min(1),
  category: CategorySchema.optional(),
  quantity: z.string().optional(),
});

export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

export function parseExtractionResponse(raw: string): ExtractedItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const items: ExtractedItem[] = [];
  for (const candidate of parsed) {
    const result = ExtractedItemSchema.safeParse(candidate);
    if (result.success) {
      items.push(result.data);
    }
  }
  return items;
}
