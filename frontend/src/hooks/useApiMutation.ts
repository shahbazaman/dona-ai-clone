import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';

/** Mutation with toast feedback and automatic cache invalidation. */
export function useApiMutation<TIn = void, TOut = unknown>(opts: { path: string | ((i: TIn) => string); method?: string | ((i: TIn) => string); invalidate?: string[]; success?: string; body?: (i: TIn) => unknown; onSuccess?: (d: TOut, i: TIn) => void }) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: TIn) => api<TOut>(typeof opts.path === 'function' ? opts.path(i) : opts.path, { method: typeof opts.method === 'function' ? opts.method(i) : opts.method ?? 'POST', body: opts.body ? opts.body(i) : (i as unknown) ?? undefined }),
    onSuccess: (d, i) => { opts.invalidate?.forEach((k) => void qc.invalidateQueries({ queryKey: [k] })); if (opts.success) toast.success(opts.success); opts.onSuccess?.(d, i); },
    onError: (e) => toast.error((e as Error).message),
  });
}
