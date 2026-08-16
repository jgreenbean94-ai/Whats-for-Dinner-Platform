import Link from 'next/link';
import { logoutAction } from '@/app/logout/actions';

export function Nav() {
  return (
    <nav className="flex items-center justify-between border-b bg-gray-50 px-6 py-3">
      <div className="flex items-center gap-4 text-sm font-medium">
        <Link href="/inventory" className="text-blue-600 hover:underline">
          Inventory
        </Link>
        <Link href="/appliances" className="text-blue-600 hover:underline">
          Appliances
        </Link>
      </div>
      <form action={logoutAction}>
        <button type="submit" className="text-sm text-gray-600 hover:underline">
          Log out
        </button>
      </form>
    </nav>
  );
}
