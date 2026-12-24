import { AppState } from 'react-native';
import { get } from '@/api/client';
import type {
  ProductResult,
  SavedFavorite,
  SavedItem,
  UserSettings,
} from '@/api/types';
import { basketStore } from '@/hooks/useBasket';
import { favoritesStore } from '@/hooks/useFavorites';
import { interestsStore } from '@/hooks/useInterests';
import { paymentsStore } from '@/hooks/usePayments';
import { createStored } from '@/hooks/useStored';
import type { BasketItem } from '@/lib/basket';
import {
  fill,
  isAppearance,
  joinFavorites,
  joinItems,
  joinNames,
  packFavorites,
  packItems,
} from '@/lib/settings';
import { type Appearance, appearanceStore } from '@/theme/appearance';
import { THEMES } from '@/theme/themes';
import {
  accountReady,
  authorized,
  comesFromMail,
  forgetSession,
  getAccount,
  onAccountChange,
  readMailLink,
} from './session';
import { createSync, type Link } from './sync';

export * from './session';

const link = createStored<Link | null>('account-link', null);
const stores = [
  paymentsStore,
  interestsStore,
  favoritesStore,
  basketStore,
  appearanceStore,
];

const load = (ids: string[]) =>
  get<ProductResult[]>('/products/list', { ids: ids.join(',') });
const loadItems = async (ids: string[]) =>
  (await load(ids)).map(({ id, name, imageUrl }) => ({ id, name, imageUrl }));

const putIn =
  <T>(store: { set: (value: T) => void }) =>
  (value: T) =>
  () =>
    store.set(value);

const engine = createSync({
  link,
  slots: {
    payments: {
      read: paymentsStore.get,
      prepare: putIn(paymentsStore),
      merge: joinNames,
      subscribe: paymentsStore.subscribe,
    },
    interests: {
      read: interestsStore.get,
      prepare: putIn(interestsStore),
      merge: joinNames,
      subscribe: interestsStore.subscribe,
    },
    favorites: {
      read: () => packFavorites(favoritesStore.get()),
      prepare: async (saved) =>
        putIn(favoritesStore)(
          await fill<SavedFavorite, ProductResult>(
            saved,
            favoritesStore.get(),
            load,
          ),
        ),
      merge: joinFavorites,
      subscribe: favoritesStore.subscribe,
    },
    basket: {
      read: () => packItems(basketStore.get()),
      prepare: async (saved) =>
        putIn(basketStore)(
          await fill<SavedItem, Omit<BasketItem, 'quantity'>>(
            saved,
            basketStore.get(),
            loadItems,
          ),
        ),
      merge: joinItems,
      subscribe: basketStore.subscribe,
    },
    appearance: {
      read: appearanceStore.get,
      prepare: (saved) => () => {
        if (isAppearance(saved, THEMES)) {
          appearanceStore.set(saved as Appearance);
        }
      },
      merge: (_, saved) => saved,
      subscribe: appearanceStore.subscribe,
    },
  },
  api: {
    load: () => authorized<UserSettings>('/me/settings'),
    save: (body) =>
      authorized<UserSettings>('/me/settings', { method: 'PATCH', body }),
  },
});

// Pone igual este dispositivo y la cuenta. Sin internet queda para después.
export async function syncAccount(): Promise<boolean> {
  const account = getAccount();
  if (!account) return false;
  try {
    await engine.sync(account.id);
    return true;
  } catch {
    return false;
  }
}

// Se llama una vez, al abrir la app
export function startAccount(): () => void {
  let isOn = true;
  const stops: (() => void)[] = [];
  const sync = () => void syncAccount();
  void Promise.all([
    accountReady,
    link.ready,
    ...stores.map(({ ready }) => ready),
  ]).then(() => {
    if (!isOn) return;
    let userId = getAccount()?.id;
    stops.push(
      engine.watch(sync),
      onAccountChange(() => {
        const next = getAccount()?.id;
        if (next && next !== userId) sync();
        userId = next;
      }),
    );
    if (comesFromMail()) void readMailLink().catch(() => {});
    sync();
  });
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') sync();
  });
  return () => {
    isOn = false;
    subscription.remove();
    stops.forEach((stop) => stop());
  };
}

// Saca de este dispositivo lo que quedó guardado en la cuenta
function clear() {
  link.set(null);
  paymentsStore.set([]);
  interestsStore.set([]);
  favoritesStore.set([]);
  basketStore.set([]);
}

// Devuelve si lo último llegó a guardarse en la cuenta. Si no, queda acá.
export async function signOut(): Promise<boolean> {
  const isSaved = await syncAccount();
  await forgetSession();
  if (isSaved) clear();
  return isSaved;
}

export async function deleteAccount() {
  await authorized('/me', { method: 'DELETE' });
  await forgetSession();
  clear();
}
