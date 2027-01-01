'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { money } from '@/lib/format';
import { useWallet } from '@/lib/hooks';
import { LiveDot } from './live-updates';
import { ErrorNote } from './ui/misc';

const HIDDEN = 'ruupay-hide-balance';

export function Balance() {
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
    <section>
      <div className="flex items-center gap-4">
        <h2 className="font-medium">Your balance</h2>
        <LiveDot />
      </div>
      <div className="mt-1 flex items-center gap-2">
        {wallet ? (
          <p data-testid="balance" className="wide text-[2.75rem] leading-tight font-bold tabular-nums sm:text-6xl">
            {hidden ? '₹ ••••••' : money(wallet.balance)}
          </p>
        ) : (
          <div className="my-2 h-10 w-60 animate-pulse rounded-lg bg-ink/10 sm:h-14" />
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={hidden ? 'Show balance' : 'Hide balance'}
          className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/8"
        >
          {hidden ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
        </button>
      </div>
      {isError && !wallet && (
        <div className="mt-4">
          <ErrorNote>Your balance cannot be loaded right now. Your money is safe. This page tries again by itself.</ErrorNote>
        </div>
      )}
    </section>
  );
}
