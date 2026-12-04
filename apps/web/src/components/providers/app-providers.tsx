'use client';

import * as React from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { ApiError, apiRequest, type SessionSummaryResponse } from '@/lib/api-client';
import { ToastProvider } from '@/components/ui/toast';

export function useSessionQuery() {
  return useQuery<SessionSummaryResponse | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await apiRequest<SessionSummaryResponse>('/auth/me');
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 401) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function AppProviders({ children }: { children: React.ReactNode }): React.ReactElement {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
}

