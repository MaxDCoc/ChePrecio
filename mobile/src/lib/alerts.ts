import type { ListedProduct } from '@/api/types';
import type { Favorite } from '@/hooks/useFavorites';
import { formatMoney, tidy } from './format';

// Dónde se miraron los precios
export interface Where {
  lat: number | null;
  lng: number | null;
  km: number;
}

// Contra qué precio se compara un favorito, y el último día que estuvo a ese
interface Reference {
  cents: number;
  day: string;
}

// Los precios de una zona. Los de otra no sirven para saber si algo bajó.
export interface PriceLog extends Where {
  prices: Record<string, Reference>;
}

export interface Change {
  cents: number;
  wasCents: number;
  percent: number;
  isAlert: boolean;
}

type Here = NonNullable<ListedProduct['here']>;
export interface Drop extends ListedProduct, Change {
  here: Here;
  // Llegó al precio que la persona había elegido
  isTarget: boolean;
}

// Por menos que esto no vale la pena avisar
const MIN_PERCENT = 3;
// Un precio que lleva un mes igual ya no es una rebaja: es el precio
const MAX_DAYS = 30;
// Unos tres kilómetros: más lejos, los locales ya son otros
const SAME_PLACE_DEGREES = 0.03;
// La casa, el trabajo y alguna más
const MAX_LOGS = 4;

const isNear = (a: number | null, b: number | null) =>
  a === null || b === null ? a === b : Math.abs(a - b) < SAME_PLACE_DEGREES;

export const findLog = (logs: PriceLog[], where: Where) =>
  logs.find(
    (log) =>
      log.km === where.km &&
      isNear(log.lat, where.lat) &&
      isNear(log.lng, where.lng),
  );

const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;

// Anota los precios de hoy. El precio de comparación sube con el producto: si
// después baja, se nota.
export function recordPrices(
  logs: PriceLog[],
  where: Where,
  products: ListedProduct[],
  ids: string[],
  today: string,
): PriceLog[] {
  const log = findLog(logs, where);
  const found = new Map(products.map(({ id, here }) => [id, here]));
  const prices: PriceLog['prices'] = {};
  for (const id of ids) {
    const before = log?.prices[id];
    const cents = found.get(id)?.cents;
    if (cents === undefined) {
      // Hoy no está: puede volver mañana
      if (before) prices[id] = before;
    } else if (
      !before ||
      cents >= before.cents ||
      daysBetween(before.day, today) > MAX_DAYS
    ) {
      prices[id] = { cents, day: today };
    } else {
      prices[id] = before;
    }
  }
  const next = { ...where, ...log, prices };
  if (log && JSON.stringify(log) === JSON.stringify(next)) return logs;
  return [next, ...logs.filter((other) => other !== log)].slice(0, MAX_LOGS);
}

// Cuánto cambió un favorito en la zona. Vacío: ahí hoy no se vende.
export function findChange(
  { targetCents }: Pick<Favorite, 'targetCents'>,
  here: ListedProduct['here'] | undefined,
  before: Reference | undefined,
): Change | null {
  if (!here) return null;
  const { cents } = here;
  const wasCents = Math.max(before?.cents ?? cents, cents);
  const percent = Math.floor(100 - (cents * 100) / wasCents);
  return {
    cents,
    wasCents,
    percent,
    // Con un precio elegido, avisa recién ahí
    isAlert: targetCents ? cents <= targetCents : percent >= MIN_PERCENT,
  };
}

// Los que hay que avisar, primero los que más bajaron
export function findDrops(
  favorites: Favorite[],
  products: ListedProduct[],
  log: PriceLog | undefined,
): Drop[] {
  const today = new Map(products.map((product) => [product.id, product]));
  return favorites
    .flatMap((favorite) => {
      const product = today.get(favorite.id);
      const change = findChange(
        favorite,
        product?.here,
        log?.prices[favorite.id],
      );
      return product?.here && change?.isAlert
        ? [
            {
              ...product,
              ...change,
              here: product.here,
              isTarget: Boolean(favorite.targetCents),
            },
          ]
        : [];
    })
    .sort((a, b) => b.percent - a.percent);
}

// El precio con el que ya se avisó de cada uno
export type Told = Record<string, number>;

export const isNew = ({ id, cents }: Drop, told: Told) =>
  cents < (told[id] ?? Infinity);

// Los que volvieron a subir se olvidan: si bajan otra vez, se avisa de nuevo
export const keepTold = (told: Told, drops: Drop[]): Told =>
  Object.fromEntries(
    drops.flatMap(({ id }) => (id in told ? [[id, told[id]]] : [])),
  );

export const tell = (told: Told, drops: Drop[]): Told => ({
  ...told,
  ...Object.fromEntries(drops.map(({ id, cents }) => [id, cents])),
});

// Lo que dice el aviso del teléfono
export function describeDrops(drops: Drop[]) {
  const [first, second] = drops;
  if (!second) {
    const name = tidy(first.name);
    const now = `${formatMoney(first.cents)} en ${first.here.chain}`;
    return {
      title: first.isTarget
        ? 'Llegó al precio que querías'
        : `Bajó ${first.percent}%: ${name}`,
      body: first.isTarget
        ? `${name} a ${now}.`
        : `Ahora ${now}. Antes salía ${formatMoney(first.wasCents)}.`,
      url: `/producto/${first.id}`,
    };
  }
  const names = drops
    .slice(0, 3)
    .map(({ name, cents }) => `${tidy(name)} a ${formatMoney(cents)}`);
  return {
    title: `Bajaron ${drops.length} de tus favoritos`,
    body: names.join('\n'),
    url: '/avisos',
  };
}

// Un aviso de madrugada molesta: espera a las 9. Vacío: se puede ahora.
export function nextGoodMoment(now: Date): Date | null {
  const hour = now.getHours();
  if (hour >= 9 && hour < 22) return null;
  const morning = new Date(now);
  if (hour >= 22) morning.setDate(morning.getDate() + 1);
  morning.setHours(9, 0, 0, 0);
  return morning;
}

// "10.500" → 1050000. Vacío si no es un precio.
export function readMoney(text: string): number | null {
  const pesos = Number(text.replace(/,.*$/, '').replace(/\D/g, ''));
  return pesos > 0 && pesos < 1e9 ? pesos * 100 : null;
}
