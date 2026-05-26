import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'JOB PORT / Ads Dashboard',
  description: 'TikTok ads dashboard (Next.js × GAS)',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja" className="dark">
      <body className="min-h-screen text-gray-100 antialiased">{children}</body>
    </html>
  );
}
