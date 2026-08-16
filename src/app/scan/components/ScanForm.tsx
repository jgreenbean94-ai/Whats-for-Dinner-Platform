'use client';

import { useState, type ChangeEvent } from 'react';
import type { Category } from '@prisma/client';
import type { ExtractedItem } from '@/lib/extraction';
import { extractReceiptItemsAction, extractShelfItemsAction, confirmImportAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

type ReviewItem = ExtractedItem & { include: boolean };

export function ScanForm({ mode }: { mode: 'receipt' | 'shelf' }) {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setDone(false);

    const formData = new FormData();
    formData.set('image', file);
    const action = mode === 'receipt' ? extractReceiptItemsAction : extractShelfItemsAction;
    const result = await action(formData);

    setLoading(false);
    if ('error' in result) {
      setError(result.error);
      setItems(null);
      return;
    }
    setItems(result.items.map((item) => ({ ...item, include: true })));
  }

  function updateItem(index: number, patch: Partial<ReviewItem>) {
    if (!items) return;
    const next = [...items];
    next[index] = { ...next[index], ...patch };
    setItems(next);
  }

  async function handleConfirm() {
    if (!items) return;
    const toCreate = items
      .filter((item) => item.include)
      .map((item) => ({ name: item.name, category: (item.category ?? 'PANTRY') as Category }));
    await confirmImportAction(toCreate);
    setItems(null);
    setDone(true);
  }

  return (
    <div className="space-y-4">
      <input type="file" accept="image/jpeg,image/png,image/heic" onChange={handleFileChange} disabled={loading} />
      {loading && <p>Reading photo…</p>}
      {done && <p className="text-green-700">Items added to inventory.</p>}
      {error && <p className="text-red-600">{error}</p>}

      {items && items.length > 0 && (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={item.include}
                onChange={(e) => updateItem(i, { include: e.target.checked })}
              />
              <input
                type="text"
                value={item.name}
                onChange={(e) => updateItem(i, { name: e.target.value })}
                className="rounded border px-2 py-1"
              />
              <select
                value={item.category ?? 'PANTRY'}
                onChange={(e) => updateItem(i, { category: e.target.value as Category })}
                className="rounded border px-2 py-1"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <button onClick={handleConfirm} className="rounded bg-green-600 px-4 py-2 text-white">
            Add {items.filter((i) => i.include).length} items to inventory
          </button>
        </div>
      )}
    </div>
  );
}
