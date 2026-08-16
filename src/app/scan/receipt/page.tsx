import { ScanForm } from '../components/ScanForm';

export default function ScanReceiptPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Scan receipt</h1>
      <p className="text-gray-600">Upload a photo of a grocery receipt to bulk-add items to your inventory.</p>
      <ScanForm mode="receipt" />
    </main>
  );
}
