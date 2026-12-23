// src/importers/online/stores.ts
import { fetchCoto } from './coto';
import type { OnlineOffer } from './offer';
import { fetchByCodes, fetchDurables } from './vtex';

export interface OnlineStore {
  // Nombre de la tienda y de su fuente de datos
  name: string;
  // La cadena a la que pertenece. Si no existe, se crea.
  chain: string;
  url: string;
  // codes: los códigos de barras que ya conocemos por el SEPA
  fetch: (codes: string[]) => Promise<OnlineOffer[]>;
}

function vtexStore(
  name: string,
  chain: string,
  host: string,
  sells: { groceries: boolean; durables: boolean },
): OnlineStore {
  return {
    name,
    chain,
    url: `https://${host}`,
    fetch: async (codes) => [
      ...(sells.groceries ? await fetchByCodes(host, codes) : []),
      ...(sells.durables ? await fetchDurables(host) : []),
    ],
  };
}

const BOTH = { groceries: true, durables: true };
const GROCERIES = { groceries: true, durables: false };
const DURABLES = { groceries: false, durables: true };

// En orden: el nombre, la foto y la categoría de cada producto quedan
// los de la primera tienda que lo tenga
export const ONLINE_STORES: OnlineStore[] = [
  vtexStore(
    'Carrefour online',
    'Carrefour Hipermercado',
    'www.carrefour.com.ar',
    BOTH,
  ),
  vtexStore('Jumbo online', 'Jumbo', 'www.jumbo.com.ar', BOTH),
  {
    name: 'Coto Digital',
    chain: 'Coto',
    url: 'https://www.cotodigital.com.ar',
    fetch: fetchCoto,
  },
  vtexStore('Día online', 'Día', 'diaonline.supermercadosdia.com.ar', BOTH),
  vtexStore('MasOnline', 'HiperChangomas', 'www.masonline.com.ar', BOTH),
  vtexStore('Vea online', 'Vea', 'www.vea.com.ar', GROCERIES),
  vtexStore('Disco online', 'Disco', 'www.disco.com.ar', GROCERIES),
  vtexStore('Toledo Digital', 'Toledo', 'www.toledodigital.com.ar', GROCERIES),
  vtexStore('Farmacity online', 'Farmacity', 'www.farmacity.com', GROCERIES),
  vtexStore('On City', 'On City', 'www.oncity.com', DURABLES),
  vtexStore('Naldo', 'Naldo', 'www.naldo.com.ar', DURABLES),
  vtexStore('Frávega', 'Frávega', 'www.fravega.com', DURABLES),
];

// Todas, solo algunas, o todas menos algunas
export function chooseStores(
  options: { solo?: string[]; sin?: string[] } = {},
): OnlineStore[] {
  const { solo, sin = [] } = options;
  const names = ONLINE_STORES.map((store) => store.name);
  const unknown = [...(solo ?? []), ...sin].filter((n) => !names.includes(n));
  if (unknown.length > 0) {
    throw new Error(
      `No existe: ${unknown.join(', ')}. Hay: ${names.join(', ')}`,
    );
  }
  return ONLINE_STORES.filter(
    ({ name }) => !sin.includes(name) && (!solo || solo.includes(name)),
  );
}
