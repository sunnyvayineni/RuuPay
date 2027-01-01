'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { money } from '@/lib/format';
import { useProfile, useWallet } from '@/lib/hooks';
import { LiveDot } from './live-updates';
import { ErrorNote } from './ui/misc';

const HIDDEN = 'ruupay-hide-balance';

export function BalanceCard() {
  const { data: me } = useProfile();
  const { data: wallet, isError } = useWallet();
  const [hidden, setHidden] = useState(false);

  // Remembered on this device only
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDDEN) === 'yes');
    } catch {}
  }, []);

  function toggle() {
    setHidden(!hidden);
    try {
      localStorage.setItem(HIDDEN, hidden ? 'no' : 'yes');
    } catch {}
  }

  return (
    <section className="rounded-card bg-brand p-6 text-white sm:p-7">
      <div className="flex items-center justify-between">
        <h2 className="text-sm text-white/80">Balance</h2>
        <LiveDot className="text-white/90" />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        {wallet ? (
          <p data-testid="balance" className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">
            {hidden ? '₹ ••••••' : money(wallet.balance)}
          </p>
        ) : (
          <div className="h-10 w-56 animate-pulse rounded-lg bg-white/15 sm:h-12" />
        )}
        <button type="button" onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/12 hover:bg-white/20">
          {hidden ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
        </button>
      </div>
      <p className="mt-3 h-5 text-sm text-white/80">{me && `${me.payId}@ruupay`}</p>
      {isError && !wallet && (
        <div className="mt-5">
          <ErrorNote>Your balance cannot be loaded right now. Your money is safe. This page tries again by itself.</ErrorNote>
        </div>
      )}
    </section>
  );
}
