'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { ApiError } from '@/lib/api';

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5_000,
            // A clear answer stays the same. Anything else may be a short interruption.
            retry: (count, error) => count < 3 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
          },
        },
      })
  );
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    const look = () => {
      const now = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      setTheme(now);
      // The bar of the browser follows the chosen look, not only the one of the device
      const color = getComputedStyle(document.documentElement).getPropertyValue('--color-top');
      document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]').forEach((meta) => (meta.content = color));
    };
    look();
    addEventListener('ruupay-theme', look);
    // Only in the finished website, because it would hide changes while developing
    if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => {});
    return () => removeEventListener('ruupay-theme', look);
  }, []);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster theme={theme} position="top-center" richColors toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }} />
    </QueryClientProvider>
  );
}
