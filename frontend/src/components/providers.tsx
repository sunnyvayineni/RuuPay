'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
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
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-center" richColors toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }} />
    </QueryClientProvider>
  );
}
