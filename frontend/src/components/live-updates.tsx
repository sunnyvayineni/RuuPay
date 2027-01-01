'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { useRefreshMoney } from '@/lib/hooks';
import type { WalletChange } from '@/lib/types';

const Live = createContext(false);

/** Keeps one connection to the server open, and loads the new data when money moves. */
export function LiveUpdates({ children }: { children: ReactNode }) {
  const [live, setLive] = useState(false);
  const client = useQueryClient();
  const refresh = useRefreshMoney();

  useEffect(() => {
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout>;
    let wasConnected = false;

    function connect() {
      source = new EventSource('/api/wallets/events');
      source.onopen = () => {
        setLive(true);
        if (wasConnected) refresh(); // something may have happened in between
        wasConnected = true;
      };
      source.addEventListener('wallet', (event) => {
        const change: WalletChange = JSON.parse(event.data);
        refresh();
        if (change.type === 'CREDIT' && change.reference.startsWith('TXN-')) {
          toast.success(`${money(change.amount)} received`, { description: `Your balance is now ${money(change.balance)}` });
        }
      });
      source.onerror = () => {
        setLive(false);
        // The browser reconnects by itself after an interruption, but not after an error answer
        if (source.readyState === EventSource.CLOSED) {
          client.invalidateQueries({ queryKey: ['profile'] }); // shows the login page if the login has ended
          retry = setTimeout(connect, 5000);
        }
      };
    }

    connect();
    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, [client, refresh]);

  return <Live value={live}>{children}</Live>;
}

export function LiveDot({ className }: { className?: string }) {
  const live = useContext(Live);
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-xs font-medium', className)}>
      <span className="relative flex size-2">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-marigold opacity-60" />}
        <span className={cn('relative inline-flex size-2 rounded-full', live ? 'bg-marigold' : 'bg-current opacity-40')} />
      </span>
      {live ? 'Live' : 'Connecting'}
    </span>
  );
}
