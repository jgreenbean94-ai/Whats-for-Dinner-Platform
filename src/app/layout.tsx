import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Household Platform',
  description: 'Home inventory, appliances, and more',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900">{children}</body>
    </html>
  );
}
