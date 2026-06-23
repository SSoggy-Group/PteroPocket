import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (failureCount, error) => {
        const status =
          error && typeof error === 'object' && 'status' in error
}}}}
// TODO: Complete implementation of src/api/query-client.ts