'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { bulkCreateInventoryItems } from '@/lib/inventory';
import { extractItemsFromImage, type ScanMode } from '@/lib/claude';
import type { ExtractedItem } from '@/lib/extraction';
import type { Category } from '@prisma/client';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/heic']);

export type ExtractResult = { items: ExtractedItem[] } | { error: string };

async function extractItemsAction(mode: ScanMode, formData: FormData): Promise<ExtractResult> {
  const file = formData.get('image');
  if (!(file instanceof File)) {
    return { error: 'No image provided.' };
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return { error: 'Please upload a JPEG, PNG, or HEIC photo.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { error: 'That photo is too large (10MB max).' };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const items = await extractItemsFromImage({
      imageBase64: buffer.toString('base64'),
      mediaType: file.type as 'image/jpeg' | 'image/png' | 'image/heic',
      mode,
    });
    if (items.length === 0) {
      return { error: 'No items could be identified in that photo. Try another photo or add items manually.' };
    }
    return { items };
  } catch {
    return { error: 'Something went wrong reading that photo. Try again or add items manually.' };
  }
}

export async function extractReceiptItemsAction(formData: FormData): Promise<ExtractResult> {
  return extractItemsAction('receipt', formData);
}

export async function extractShelfItemsAction(formData: FormData): Promise<ExtractResult> {
  return extractItemsAction('shelf', formData);
}

export async function confirmImportAction(items: Array<{ name: string; category: Category }>): Promise<void> {
  await bulkCreateInventoryItems(db, items);
  revalidatePath('/inventory');
}
