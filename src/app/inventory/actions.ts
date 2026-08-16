'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import {
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  cycleItemStatus,
  type CreateInventoryItemInput,
  type UpdateInventoryItemInput,
} from '@/lib/inventory';
import type { Category } from '@prisma/client';

export async function createInventoryItemAction(formData: FormData): Promise<void> {
  const category = formData.get('category');
  const expirationDateRaw = formData.get('expirationDate');
  const notes = formData.get('notes');

  const input: CreateInventoryItemInput = {
    name: String(formData.get('name') ?? ''),
    category: category ? (category as Category) : undefined,
    expirationDate: expirationDateRaw ? new Date(String(expirationDateRaw)) : null,
    notes: notes ? String(notes) : null,
  };

  await createInventoryItem(db, input);
  revalidatePath('/inventory');
}

export async function updateInventoryItemAction(id: string, formData: FormData): Promise<void> {
  const expirationDateRaw = formData.get('expirationDate');
  const notes = formData.get('notes');

  const input: UpdateInventoryItemInput = {
    name: String(formData.get('name') ?? ''),
    category: formData.get('category') as Category,
    expirationDate: expirationDateRaw ? new Date(String(expirationDateRaw)) : null,
  };
  if (notes !== null) {
    input.notes = String(notes);
  }

  await updateInventoryItem(db, id, input);
  revalidatePath('/inventory');
}

export async function deleteInventoryItemAction(formData: FormData): Promise<void> {
  await deleteInventoryItem(db, String(formData.get('id')));
  revalidatePath('/inventory');
}

export async function cycleInventoryItemStatusAction(formData: FormData): Promise<void> {
  await cycleItemStatus(db, String(formData.get('id')));
  revalidatePath('/inventory');
}
