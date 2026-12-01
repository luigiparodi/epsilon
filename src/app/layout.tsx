import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getEnv } from '@/lib/env';
import {
  isIndexableEnvironment,
  SITE_DESCRIPTION,
  SITE_LOCALE,
  SITE_NAME,
} from '@/lib/site';
import './globals.css';

const env = getEnv();

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary',
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  robots: isIndexableEnvironment()
    ? { index: true, follow: true }
    : { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
