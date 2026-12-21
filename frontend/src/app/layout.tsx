import type { Metadata } from 'next';
import React from 'react';
import { AppShell } from '@/components/AppShell';
import { AppProviders } from '@/context/app-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'RythuMithra — Integrated Agricultural Technology Ecosystem',
  description:
    'Role-based platform connecting farmers, agricultural service providers, buyers, experts, and operations teams.',
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppProviders>
          <AppShell>{children}</AppShell>
        </AppProviders>
      </body>
    </html>
  );
}
