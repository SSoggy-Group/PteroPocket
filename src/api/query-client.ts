import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (failureCount, error) => {
        const status =
          error && typeof error === 'object' && 'status' in error
            ? (error.status as number | null)
            : null;

        if (status === 401 || status === 403 || status === 404 || status === 429) {
          return false;
        }

        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});
