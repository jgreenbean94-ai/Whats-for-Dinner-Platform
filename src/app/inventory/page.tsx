import { db } from '@/lib/db';
import { listInventoryItems, isExpiringSoon } from '@/lib/inventory';
import { cycleInventoryItemStatusAction, deleteInventoryItemAction } from './actions';
import { AddItemForm } from './components/AddItemForm';
import { EditItemForm } from './components/EditItemForm';
import { Nav } from '@/components/Nav';
import type { Category } from '@prisma/client';

export const dynamic = 'force-dynamic';

const CATEGORY_LABELS: Record<Category, string> = {
  PANTRY: 'Pantry',
  FRIDGE: 'Fridge',
  FREEZER: 'Freezer',
  HOUSEHOLD: 'Household',
};

const STATUS_COLORS: Record<string, string> = {
  IN_STOCK: 'bg-green-100 text-green-800',
  LOW: 'bg-yellow-100 text-yellow-800',
  OUT: 'bg-red-100 text-red-800',
};

const CATEGORY_ORDER: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export default async function InventoryPage() {
  const items = await listInventoryItems(db);
  const expiringSoon = items.filter((item) => isExpiringSoon(item.expirationDate));

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl space-y-8 p-6">
        <h1 className="text-2xl font-semibold">Inventory</h1>
        <AddItemForm />

        {expiringSoon.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-medium text-orange-700">Use soon</h2>
            <ul className="space-y-1">
              {expiringSoon.map((item) => (
                <li key={item.id} className="rounded border border-orange-200 bg-orange-50 px-3 py-2">
                  {item.name} — expires {item.expirationDate?.toLocaleDateString()}
                </li>
              ))}
            </ul>
          </section>
        )}

        {items.length === 0 && <p className="text-gray-500">No items yet — add your first one above.</p>}

        {CATEGORY_ORDER.map((category) => {
          const categoryItems = items.filter((item) => item.category === category);
          if (categoryItems.length === 0) return null;
          return (
            <section key={category}>
              <h2 className="mb-2 text-lg font-medium">{CATEGORY_LABELS[category]}</h2>
              <ul className="space-y-1">
                {categoryItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between rounded border px-3 py-2">
                    <EditItemForm item={item} />
                    <div className="flex items-center gap-3">
                      <form action={cycleInventoryItemStatusAction}>
                        <input type="hidden" name="id" value={item.id} />
                        <button
                          type="submit"
                          className={`rounded px-2 py-1 text-xs font-medium ${STATUS_COLORS[item.status]}`}
                        >
                          {item.status.replace('_', ' ')}
                        </button>
                      </form>
                      <form action={deleteInventoryItemAction}>
                        <input type="hidden" name="id" value={item.id} />
                        <button type="submit" className="text-xs text-red-600">
                          Delete
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>
    </>
  );
}
