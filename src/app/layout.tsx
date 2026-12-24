import type { Metadata } from 'next';
import { Geist, Geist_Mono, Handjet, Schibsted_Grotesk } from 'next/font/google';
import { Suspense } from 'react';
import VisitTracker from '@/components/common/VisitTracker';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const handjet = Handjet({
  variable: '--font-handjet',
  subsets: ['latin'],
});

const schibsted = Schibsted_Grotesk({
  variable: '--font-schibsted',
  subsets: ['latin'],
});

const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();

export const metadata: Metadata = {
  ...(siteOrigin && /^https?:\/\//.test(siteOrigin) ? { metadataBase: new URL(siteOrigin) } : {}),
  title: 'Keep Me Coding | Daily Active Hands-on Coding Practice',
  description: 'Active practice for developers to preserve and sharpen hands-on coding intuition.',
  icons: {
    apple: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${handjet.variable} ${schibsted.variable} min-h-dvh bg-canvas text-foreground antialiased font-sans flex flex-col`}
      >
        {children}
        <Suspense fallback={null}>
          <VisitTracker />
        </Suspense>
      </body>
    </html>
  );
}
