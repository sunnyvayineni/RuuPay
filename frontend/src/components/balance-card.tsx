'use client';

import type { ReactNode } from 'react';
import { money } from '@/lib/format';
import { useWallet } from '@/lib/hooks';
import { LiveDot } from './live-updates';
import { ErrorNote } from './ui/misc';

export function BalanceCard({ children }: { children?: ReactNode }) {
  const { data: wallet, isError } = useWallet();
  return (
    <section className="rounded-card bg-brand p-6 text-white sm:p-7">
      <div className="flex items-center justify-between">
        <h2 className="text-sm text-white/80">Balance</h2>
        <LiveDot className="text-white/90" />
      </div>
      {wallet ? (
        <p data-testid="balance" className="mt-2 text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
          {money(wallet.balance)}
        </p>
      ) : (
        <div className="mt-3 h-10 w-56 animate-pulse rounded-lg bg-white/15 sm:h-12" />
      )}
      <p className="mt-3 h-5 font-mono text-sm text-white/75">{wallet?.accountNumber}</p>
      {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
      {isError && !wallet && (
        <div className="mt-5">
          <ErrorNote>Your balance cannot be loaded right now. Your money is safe. This page tries again by itself.</ErrorNote>
        </div>
      )}
    </section>
  );
}
