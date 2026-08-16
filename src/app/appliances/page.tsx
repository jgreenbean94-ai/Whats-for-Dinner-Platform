import { db } from '@/lib/db';
import { listAppliances } from '@/lib/appliances';
import { deleteApplianceAction } from './actions';
import { AddApplianceForm } from './components/AddApplianceForm';
import { Nav } from '@/components/Nav';

export const dynamic = 'force-dynamic';

export default async function AppliancesPage() {
  const appliances = await listAppliances(db);

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        <h1 className="text-2xl font-semibold">Appliances</h1>
        <AddApplianceForm />

        {appliances.length === 0 && <p className="text-gray-500">No appliances added yet.</p>}

        <ul className="space-y-1">
          {appliances.map((appliance) => (
            <li key={appliance.id} className="flex items-center justify-between rounded border px-3 py-2">
              <span>
                {appliance.name}
                {appliance.notes && <span className="ml-2 text-sm text-gray-500">{appliance.notes}</span>}
              </span>
              <form action={deleteApplianceAction}>
                <input type="hidden" name="id" value={appliance.id} />
                <button type="submit" className="text-xs text-red-600">
                  Delete
                </button>
              </form>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
