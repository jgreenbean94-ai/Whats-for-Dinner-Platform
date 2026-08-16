'use client';

import { useState } from 'react';
import type { Category, InventoryItem } from '@prisma/client';
import { updateInventoryItemAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export function EditItemForm({ item }: { item: InventoryItem }) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="text-left">
        {item.name}
      </button>
    );
  }

  return (
    <form
      action={async (formData) => {
        await updateInventoryItemAction(item.id, formData);
        setEditing(false);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="text" name="name" defaultValue={item.name} required className="rounded border px-2 py-1" />
      <select name="category" defaultValue={item.category} className="rounded border px-2 py-1">
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <input
        type="date"
        name="expirationDate"
        defaultValue={item.expirationDate ? item.expirationDate.toISOString().slice(0, 10) : ''}
        className="rounded border px-2 py-1"
      />
      <button type="submit" className="rounded bg-blue-600 px-3 py-1 text-sm text-white">
        Save
      </button>
      <button type="button" onClick={() => setEditing(false)} className="text-sm text-gray-600">
        Cancel
      </button>
    </form>
  );
}
