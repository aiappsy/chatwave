import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ChatWave — Fast, Clean Messaging',
  description: 'Real-time web and mobile messenger built with Next.js, TypeScript, and Firebase.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-neutral-50 text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
