'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { createAppliance, updateAppliance, deleteAppliance } from '@/lib/appliances';

export async function createApplianceAction(formData: FormData): Promise<void> {
  const notes = formData.get('notes');
  await createAppliance(db, {
    name: String(formData.get('name') ?? ''),
    notes: notes ? String(notes) : null,
  });
  revalidatePath('/appliances');
}

export async function updateApplianceAction(id: string, formData: FormData): Promise<void> {
  const notes = formData.get('notes');
  await updateAppliance(db, id, {
    name: String(formData.get('name') ?? ''),
    notes: notes ? String(notes) : null,
  });
  revalidatePath('/appliances');
}

export async function deleteApplianceAction(formData: FormData): Promise<void> {
  await deleteAppliance(db, String(formData.get('id')));
  revalidatePath('/appliances');
}
