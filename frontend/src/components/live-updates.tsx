'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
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

/** Only speaks up when something is wrong for more than a moment. `data-live` is for the tests. */
export function ConnectionNote() {
  const live = useContext(Live);
  const [late, setLate] = useState(false);
  useEffect(() => {
    setLate(false);
    if (live) return;
    const timer = setTimeout(() => setLate(true), 4000);
    return () => clearTimeout(timer);
  }, [live]);
  return (
    <div role="status" data-live={live}>
      {late && <p className="bg-night px-4 py-1.5 text-center text-sm text-white">No connection to RuuPay. Trying again…</p>}
    </div>
  );
}
