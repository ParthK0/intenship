import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'Internship Company CRM',
  description: 'Solid black dark-mode internship company research, categorisation, and manual outreach tracker',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-black text-neutral-100">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
