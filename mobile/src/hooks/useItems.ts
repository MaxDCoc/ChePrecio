import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { authorized, useAccount } from '@/account';
import type { ItemInput, OwnedItem } from '@/api/types';

const itemsQuery = (userId: string | undefined) =>
  queryOptions({
    // Con quién es: al cambiar de cuenta no se ve lo de la otra
    queryKey: ['my-items', userId],
    queryFn: ({ signal }) => authorized<OwnedItem[]>('/me/items', { signal }),
    enabled: userId !== undefined,
  });

// Lo que la persona tiene o tuvo
export const useItems = () => useQuery(itemsQuery(useAccount()?.id));

export function useSaveItem(id?: string) {
  const client = useQueryClient();
  const userId = useAccount()?.id;
  return useMutation({
    mutationFn: (body: ItemInput) =>
      authorized<OwnedItem[]>(id ? `/me/items/${id}` : '/me/items', {
        method: id ? 'PUT' : 'POST',
        body,
      }),
    onSuccess: (items) =>
      client.setQueryData(itemsQuery(userId).queryKey, items),
  });
}

export function useRemoveItem(id: string) {
  const client = useQueryClient();
  const userId = useAccount()?.id;
  return useMutation({
    mutationFn: () => authorized<void>(`/me/items/${id}`, { method: 'DELETE' }),
    onSuccess: () =>
      client.setQueryData(itemsQuery(userId).queryKey, (items) =>
        items?.filter((item) => item.id !== id),
      ),
  });
}
