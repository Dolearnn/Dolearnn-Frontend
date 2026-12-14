'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import BusyGate from '@/components/providers/BusyGate';
import { Toaster } from '@/components/ui/toaster';
import { refusedAsBusy, spread, troubleOf } from '@/lib/api/busy';
import { rememberSignupSource } from '@/lib/signup-source';

export default function AppProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
            retryDelay: (_count, error) => (troubleOf(error) ? spread(2000) : 1000),
          },
          mutations: {
            // A sign-in or a save turned away in a rush waits its turn and goes again.
            retry: (count, error) => count < 2 && refusedAsBusy(error),
            retryDelay: (count) => spread(4000 * (count + 1)),
          },
        },
      }),
  );

  // Remember where a first-time visitor came from, for the sign-up.
  useEffect(() => rememberSignupSource(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <BusyGate>{children}</BusyGate>
      <Toaster />
    </QueryClientProvider>
  );
}
