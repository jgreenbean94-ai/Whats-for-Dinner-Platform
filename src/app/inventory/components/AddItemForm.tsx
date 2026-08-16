'use client';

import type { Category } from '@prisma/client';
import { createInventoryItemAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export function AddItemForm() {
  return (
    <form
      action={createInventoryItemAction}
      className="flex flex-wrap items-end gap-3 rounded border bg-white p-4"
    >
      <div>
        <label className="block text-sm">Name</label>
        <input type="text" name="name" required className="rounded border px-2 py-1" />
      </div>
      <div>
        <label className="block text-sm">Category</label>
        <select name="category" defaultValue="PANTRY" className="rounded border px-2 py-1">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm">Expiration</label>
        <input type="date" name="expirationDate" className="rounded border px-2 py-1" />
      </div>
      <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">
        Add item
      </button>
    </form>
  );
}
