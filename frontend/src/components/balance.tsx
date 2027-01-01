'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { exactMoney } from '@/lib/format';
import { useWallet } from '@/lib/hooks';
import { useCounting } from '@/lib/use-counting';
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

  const balance = useCounting(wallet?.balance);
  const [rupees, paise] = balance === undefined ? [] : exactMoney(balance);

  return (
    <section>
      <h2 className="text-sm">Wallet balance</h2>
      <div className="flex items-center gap-1">
        {wallet ? (
          <p data-testid="balance" className="text-4xl leading-tight font-bold tabular-nums">
            {hidden ? '₹ ••••••' : rupees}
            {!hidden && <span className="text-[0.62em]">{paise}</span>}
          </p>
        ) : (
          <div className="my-1 h-8 w-44 animate-pulse rounded bg-ink/10" />
        )}
        <button
          type="button"
          onClick={toggle}
          aria-label={hidden ? 'Show balance' : 'Hide balance'}
          className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ink/8 active:bg-ink/15"
        >
          {hidden ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
        </button>
      </div>
      {isError && !wallet && <ErrorNote>We can’t load your balance right now. Your money is safe, and we’ll keep trying.</ErrorNote>}
    </section>
  );
}
