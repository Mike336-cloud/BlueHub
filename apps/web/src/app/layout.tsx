import type { Metadata } from 'next';
import { AppProviders } from '@/components/providers/app-providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'BlueHub — Blue Economy Business, Market & Investment Intelligence',
  description:
    'Connecting Blue Economy Businesses to Intelligence, Markets and Investment across Kenya’s coastal region.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <html lang="en">
      <body className="font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
