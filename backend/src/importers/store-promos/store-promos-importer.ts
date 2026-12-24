// src/importers/store-promos/store-promos-importer.ts
import type { DataSource } from 'typeorm';
import { fetchText } from '../shared/http';
import { type PromoResult, savePromos } from '../shared/promos';
import {
  type PromoStore,
  type RawStorePromo,
  readStorePromo,
} from './store-promo';

type StoreSource = PromoStore & { fetch: () => Promise<RawStorePromo[]> };

const isTrue = (value: unknown) => value === true || value === 'true';

// La página de Carrefour pide sus promos con esta consulta, ya guardada
const CARREFOUR_QUERY = {
  persistedQuery: {
    version: 1,
    sha256Hash:
      'a0d4b1a173de19eaa40b6dc09774b09b05873b4a9a4f25bc7714130ae3207526',
    sender: 'valtech.carrefourar-bank-promotions@0.x',
    provider: 'valtech.carrefourar-bank-promotions@0.x',
  },
};

export const CARREFOUR: StoreSource = {
  name: 'Promos de Carrefour',
  url: 'https://www.carrefour.com.ar/descuentos-bancarios',
  titleHasIssuer: true,
  readPlace: (promo) => {
    const formats = ['hyper', 'market', 'express', 'maxi'].filter((format) =>
      isTrue(promo[format]),
    );
    const isOnline = isTrue(promo.ecommerce);
    // La tienda online es la del hipermercado
    if (formats.length === 0) {
      return isOnline
        ? { merchant: 'Carrefour Hiper', channel: 'online' }
        : null;
    }
    return {
      merchant: `Carrefour ${formats.join(' ').replace('hyper', 'hiper')}`,
      channel: isOnline ? 'both' : 'store',
    };
  },
  fetch: async () => {
    const extensions = encodeURIComponent(JSON.stringify(CARREFOUR_QUERY));
    const text = await fetchText(
      'https://www.carrefour.com.ar/_v/public/graphql/v1' +
        `?operationName=GetPromotions&variables=%7B%7D&extensions=${extensions}`,
    );
    const answer = JSON.parse(text ?? '{}') as {
      data?: {
        bankPromotions?: { fields: { key: string; value: string }[] }[];
      };
    };
    return (answer.data?.bankPromotions ?? []).map(
      ({ fields }) =>
        Object.fromEntries(
          fields.map(({ key, value }) => [key, value]),
        ) as unknown as RawStorePromo,
    );
  },
};

export const CHANGOMAS: StoreSource = {
  name: 'Promos de Changomás',
  url: 'https://www.masonline.com.ar/promociones-bancarias',
  titleHasIssuer: false,
  readPlace: (promo) => {
    // "express" quiere decir que vale en los dos lados
    const channel = isTrue(promo.express)
      ? 'both'
      : isTrue(promo.market)
        ? 'store'
        : isTrue(promo.ecommerce)
          ? 'online'
          : null;
    return channel && { merchant: 'Changomas', channel };
  },
  fetch: async () =>
    JSON.parse(
      (await fetchText(
        'https://www.masonline.com.ar/_v/private/gdn-services/content/banks-promotions',
      )) ?? '[]',
    ) as RawStorePromo[],
};

export async function importStorePromos(
  db: DataSource,
  store: StoreSource,
  today: string,
): Promise<PromoResult> {
  const raw = await store.fetch();
  if (raw.length === 0) throw new Error(`${store.name}: no hay ninguna`);
  const promos = raw.flatMap((promo) => readStorePromo(promo, store, today));
  return savePromos(db, store, promos, today);
}
