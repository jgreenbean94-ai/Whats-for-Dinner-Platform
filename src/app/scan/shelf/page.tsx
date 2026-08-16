import { ScanForm } from '../components/ScanForm';

export default function ScanShelfPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Scan shelf</h1>
      <p className="text-gray-600">
        Upload a photo of a pantry shelf, fridge, or freezer to bulk-add the items you see to your inventory.
      </p>
      <ScanForm mode="shelf" />
    </main>
  );
}
