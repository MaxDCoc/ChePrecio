// src/importers/online/stores.ts
import { addPromos } from './cencosud';
import { fetchCoto } from './coto';
import type { OnlineOffer } from './offer';
import {
  type CatalogOptions,
  fetchByCodes,
  fetchCatalog,
  fetchDurables,
} from './vtex';

export interface DeliveryArea {
  lat: number;
  lng: number;
  km: number;
}

export interface OnlineStore {
  // Nombre de la tienda y de su fuente de datos
  name: string;
  // La cadena a la que pertenece. Si no existe, se crea.
  chain: string;
  url: string;
  // Dirección de la tienda, si se le puede preguntar por un solo código
  host: string | null;
  // Su catálogo muestra cosas que no se pueden comprar: hay que revisarlo
  checksStock?: boolean;
  // Dónde entrega, si no es en todo el país
  area?: DeliveryArea;
  // codes: los códigos de barras que ya conocemos por el SEPA
  fetch: (codes: string[]) => Promise<OnlineOffer[]>;
}

function vtexStore(
  name: string,
  chain: string,
  host: string,
  ask: {
    known?: boolean;
    durables?: boolean;
    catalog?: CatalogOptions;
    // Jumbo, Disco y Vea: la sucursal con la que se preguntan sus promos
    promosFrom?: string;
    checksStock?: boolean;
  },
  area?: DeliveryArea,
): OnlineStore {
  return {
    name,
    chain,
    url: `https://${host}`,
    host,
    checksStock: ask.checksStock,
    area,
    fetch: async (codes) => {
      const offers = [
        ...(ask.catalog
          ? await fetchCatalog(host, {
              ...ask.catalog,
              checksStock: ask.checksStock,
            })
          : []),
        ...(ask.known ? await fetchByCodes(host, codes) : []),
        ...(ask.durables ? await fetchDurables(host, ask.checksStock) : []),
      ];
      return ask.promosFrom
        ? addPromos(host, ask.promosFrom, offers)
        : offers.map((offer) => ({ ...offer, scaleCode: undefined }));
    },
  };
}

// Lo que se consume. Lo demás que vende un supermercado son miles de prendas
// y muebles de otros vendedores.
export const GROCERIES =
  /almac|desayuno|bebida|l[aá]cte|carne|carnicer|pescad|fruta|verdura|pan|congelad|limpieza|perfum|beb[eé]|mascota|cuidado|fresc|quesos|fiambre|rotiser|kiosco|farmacia/i;

const DURABLES = { durables: true };
const EVERYTHING = { catalog: {} };

// Los supermercados que son de un solo lugar: el centro y hasta dónde tienen
// puntos de retiro, según /api/checkout/pub/pickup-points de cada tienda
const CORDOBA = { lat: -31.42, lng: -64.19, km: 60 };
const COSTA_ATLANTICA = { lat: -38, lng: -57.55, km: 120 };
const SUR_DE_BUENOS_AIRES = { lat: -34.71, lng: -58.38, km: 25 };

// En orden: el nombre, la foto y la categoría de cada producto quedan
// los de la primera tienda que lo tenga
export const ONLINE_STORES: OnlineStore[] = [
  vtexStore(
    'Carrefour online',
    'Carrefour Hipermercado',
    'www.carrefour.com.ar',
    {
      known: true,
      durables: true,
      catalog: { sections: GROCERIES, onlyInStock: true },
    },
  ),
  // Jumbo, Vea y Disco publican cientos de miles de productos sin stock: se les
  // pregunta por los códigos que ya conocemos, y por lo que tienen en stock: así
  // entran sus marcas propias y lo que se vende por kilo, que no están en el SEPA
  vtexStore('Jumbo online', 'Jumbo', 'www.jumbo.com.ar', {
    known: true,
    durables: true,
    catalog: { sections: GROCERIES, onlyInStock: true, channel: 32 },
    promosFrom: 'jumboargentinaj5202martinez',
  }),
  {
    name: 'Coto Digital',
    chain: 'Coto',
    url: 'https://www.cotodigital.com.ar',
    host: null,
    fetch: fetchCoto,
  },
  vtexStore('Día online', 'Día', 'diaonline.supermercadosdia.com.ar', {
    durables: true,
    catalog: { sections: GROCERIES },
  }),
  vtexStore('MasOnline', 'HiperChangomas', 'www.masonline.com.ar', {
    known: true,
    durables: true,
    catalog: { sections: GROCERIES, onlyInStock: true },
  }),
  vtexStore('Vea online', 'Vea', 'www.vea.com.ar', {
    known: true,
    catalog: { sections: GROCERIES, onlyInStock: true, channel: 34 },
    promosFrom: 'jumboargentinav700cordoba700',
  }),
  vtexStore('Disco online', 'Disco', 'www.disco.com.ar', {
    known: true,
    catalog: { sections: GROCERIES, onlyInStock: true, channel: 33 },
    promosFrom: 'jumboargentinad061',
  }),
  vtexStore(
    'Toledo Digital',
    'Toledo',
    'www.toledodigital.com.ar',
    EVERYTHING,
    COSTA_ATLANTICA,
  ),
  vtexStore('Cordiez', 'Cordiez', 'www.cordiez.com.ar', EVERYTHING, CORDOBA),
  vtexStore(
    'Josimar',
    'Josimar',
    'www.josimar.com.ar',
    EVERYTHING,
    SUR_DE_BUENOS_AIRES,
  ),
  // Farmacias y perfumerías: remedios, dermocosmética y maquillaje, que no
  // están en los supermercados
  vtexStore('Farmacity online', 'Farmacity', 'www.farmacity.com', EVERYTHING),
  vtexStore(
    'Farmacias del Pueblo',
    'Farmacias del Pueblo',
    'www.farmaciasdelpueblo.com.ar',
    EVERYTHING,
  ),
  vtexStore('Farmaonline', 'Farmaonline', 'www.farmaonline.com', EVERYTHING),
  vtexStore('Farmaplus', 'Farmaplus', 'www.farmaplus.com.ar', EVERYTHING),
  vtexStore('Farmalife', 'Farmalife', 'www.farmalife.com.ar', EVERYTHING),
  vtexStore(
    'Simplicity online',
    'Simplicity',
    'www.simplicity.com.ar',
    EVERYTHING,
  ),
  vtexStore(
    'Pigmento',
    'Pigmento',
    'www.perfumeriaspigmento.com.ar',
    EVERYTHING,
  ),
  vtexStore('Juleriaque', 'Juleriaque', 'www.juleriaque.com.ar', EVERYTHING),
  vtexStore('On City', 'On City', 'www.oncity.com', DURABLES),
  vtexStore('Naldo', 'Naldo', 'www.naldo.com.ar', DURABLES),
  vtexStore('Frávega', 'Frávega', 'www.fravega.com', {
    ...DURABLES,
    checksStock: true,
  }),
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
