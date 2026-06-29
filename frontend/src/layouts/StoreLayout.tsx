import type { ReactNode } from 'react';
import { ScrollRestoration } from 'react-router';
import { AppHeader } from '@/components/common/AppHeader';
import { AppFooter } from '@/components/common/AppFooter';

export function StoreLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <ScrollRestoration />
      <AppHeader />
      {/*
        NO pt-[var(--header-height)] here.

        AppHeader uses position:sticky (not position:fixed).
        A sticky element stays in normal document flow and occupies its natural
        vertical space. Content already flows below the header naturally.

        Adding pt-[header-height] on main would create DOUBLE the gap:
        - Once from the header's natural flow position (6.5rem)
        - Once from the explicit padding (another 6.5rem)
        Total = 13rem = 208px of blank space between viewport top and content.

        pt-[header-height] is only correct for position:fixed headers.
      */}
      <main>{children}</main>
      <AppFooter />
    </div>
  );
}
