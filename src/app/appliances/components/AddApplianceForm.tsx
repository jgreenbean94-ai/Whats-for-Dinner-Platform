'use client';

import { createApplianceAction } from '../actions';

export function AddApplianceForm() {
  return (
    <form action={createApplianceAction} className="flex flex-wrap items-end gap-3 rounded border bg-white p-4">
      <div>
        <label className="block text-sm">Name</label>
        <input type="text" name="name" required className="rounded border px-2 py-1" placeholder="Instant Pot Duo 6qt" />
      </div>
      <div>
        <label className="block text-sm">Notes</label>
        <input type="text" name="notes" className="rounded border px-2 py-1" />
      </div>
      <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">
        Add appliance
      </button>
    </form>
  );
}
