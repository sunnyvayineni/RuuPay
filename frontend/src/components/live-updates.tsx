'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/cn';
import { useRefreshMoney } from '@/lib/hooks';
import { noticeTitle } from '@/lib/notices';
import type { Notice } from '@/lib/types';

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
      source = new EventSource('/api/events');
      source.onopen = () => {
        setLive(true);
        if (wasConnected) refresh(); // something may have happened in between
        wasConnected = true;
      };
      source.addEventListener('refresh', () => refresh());
      source.addEventListener('notice', (event) => {
        const notice: Notice = JSON.parse(event.data);
        refresh();
        toast(noticeTitle(notice));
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
    <span role="status" className={cn('inline-flex items-center gap-2 text-sm font-medium', className)}>
      <span className="relative flex size-2">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-60" />}
        <span className={cn('relative inline-flex size-2 rounded-full', live ? 'bg-good' : 'bg-current opacity-40')} />
      </span>
      {live ? 'Live' : 'Connecting'}
    </span>
  );
}
