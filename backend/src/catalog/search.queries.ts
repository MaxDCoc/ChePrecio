// Las consultas de la búsqueda avanzada: qué hay, a cuánto cerca, y con qué se
// puede seguir filtrando.
import {
  chosenStores,
  LOOKS_RIGHT,
  matchText,
  nearbyStores,
  type Query,
} from './catalog.queries';
import type { SearchSort } from './catalog.types';

// Para que conteste rápido: si coinciden más, se miran los que más se venden
export const MAX_PRODUCTS = 2000;
export const PAGE_SIZE = 30;

// De cada cadena alcanza con mirar las sucursales más cercanas: las demás
// tienen casi siempre los mismos precios
const BRANCHES = 3;

// En menos lugares no se sabe cuánto sale normalmente: vale lo que dice la
// tienda que salía antes
const ENOUGH_PLACES = 5;

export interface WantedProducts {
  // Lo que se busca, o los productos ya encontrados por código o parecido
  terms: string[][];
  ids: string[] | null;
  department: string | null;
  categoryIds: number[];
  brandIds: number[];
}

type Param = (value: unknown) => number;

function chooseProducts(
  wanted: WantedProducts,
  add: Param,
): { where: string[]; relevance: () => string } {
  const where: string[] = [];
  if (wanted.ids) where.push(`p.id = ANY ($${add(wanted.ids)}::bigint[])`);
  if (wanted.terms.length === 0) {
    return { where, relevance: () => 's.places' };
  }
  const text = matchText(wanted.terms, add);
  return { where: [...where, text.where], relevance: text.relevance };
}

const inDepartment = (param: number) => `p.category_id = ANY (ARRAY(
      SELECT id FROM categories WHERE department = $${param}))`;

export interface WantedPrices {
  lat: number | null;
  lng: number | null;
  km: number;
  chainIds: number[];
  // Unas sucursales en particular. Si hay, no importan la distancia ni la
  // cadena.
  storeIds: number[];
  where: 'near' | 'online' | null;
  onlyOffers: boolean;
  min: number | null;
  max: number | null;
  sort: SearchSort;
  page: number;
}

const ORDER: Record<SearchSort, string> = {
  relevant: 'relevance DESC',
  sold: 'places DESC',
  // Primero la rebaja del precio que se muestra; después, las que piden algo a
  // cambio, como llevar dos
  discount: 'percent DESC, discount DESC, relevance DESC',
  // Lo que no tiene rebaja, al final
  lessDiscount: 'percent = 0, percent, discount = 0, discount, relevance DESC',
  cheap: 'cents',
  expensive: 'cents DESC',
  // Un kilo no se compara con un litro: primero la medida de lo que se busca
  unit: 'unit_size DESC NULLS LAST, content_unit, per_unit',
  name: 'name',
};

// Una sola fila, con la página y los totales
export function searchPage(wanted: WantedProducts, prices: WantedPrices) {
  const params: unknown[] = [];
  const add: Param = (value) => params.push(value);
  const { where, relevance } = chooseProducts(wanted, add);
  if (wanted.department) where.push(inDepartment(add(wanted.department)));
  if (wanted.categoryIds.length > 0) {
    where.push(`p.category_id = ANY ($${add(wanted.categoryIds)}::int[])`);
  }
  if (wanted.brandIds.length > 0) {
    where.push(`p.brand_id = ANY ($${add(wanted.brandIds)}::int[])`);
  }

  const lat = `$${add(prices.lat)}`;
  const lng = `$${add(prices.lng)}`;
  const wantedStores = () => {
    if (prices.storeIds.length > 0) {
      return chosenStores(lat, lng, `$${add(prices.storeIds)}`);
    }
    const km = `$${add(prices.km)}`;
    const stores = [`(n.is_online OR n.km <= ${km}::float8)`];
    if (prices.where) {
      stores.push(
        prices.where === 'online' ? 'n.is_online' : 'NOT n.is_online',
      );
    }
    if (prices.chainIds.length > 0) {
      stores.push(`n.chain_id = ANY ($${add(prices.chainIds)}::int[])`);
    }
    // De cada cadena, las sucursales más cercanas
    return `
    SELECT * FROM (
      SELECT n.*, row_number() OVER (
        PARTITION BY n.chain_id, n.is_online ORDER BY n.km, n.id) AS turn
      FROM (${nearbyStores(lat, lng, km)}) n
      WHERE ${stores.join(' AND ')}
    ) closest WHERE turn <= ${BRANCHES}`;
  };

  const chosen: string[] = [];
  if (prices.onlyOffers) chosen.push('discount > 0');
  if (prices.min !== null) chosen.push(`cents >= $${add(prices.min)}::bigint`);
  if (prices.max !== null) chosen.push(`cents <= $${add(prices.max)}::bigint`);

  // A menos de la cuarta parte está mal cargado
  const offerLooksRight = LOOKS_RIGHT.replace('r.final_cents', 'r.offer_cents');
  const query: Query = {
    params,
    sql: `
  WITH nearby AS MATERIALIZED (${wantedStores()}
  ), nearby_groups AS MATERIALIZED (
    SELECT id FROM store_groups
    WHERE store_ids && ARRAY(SELECT id FROM nearby)
  ), candidates AS MATERIALIZED (
    SELECT p.id, p.name, p.brand_id, p.image_url, p.content_amount,
      p.content_unit, s.places, s.usual_cents, ${relevance()} AS relevance
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    LEFT JOIN brands b ON b.id = p.brand_id
    ${where.length > 0 ? `WHERE ${where.join('\n      AND ')}` : ''}
    ORDER BY relevance DESC, p.id
    LIMIT ${MAX_PRODUCTS}
  ), here AS MATERIALIZED (
    SELECT s.id, r.group_id, r.final_cents, r.offer_cents, r.offer_text,
      ${LOOKS_RIGHT} AS is_right, ${offerLooksRight} AS is_offer_right,
      CASE WHEN s.places >= ${ENOUGH_PLACES}
        THEN least(r.list_cents, s.usual_cents) ELSE r.list_cents END AS was
    FROM candidates s
    JOIN current_prices r ON r.product_id = s.id
    JOIN nearby_groups g ON g.id = r.group_id
  ), best AS (
    SELECT DISTINCT ON (id) id, group_id, final_cents AS cents,
      greatest(was, final_cents) AS was
    FROM here WHERE is_right ORDER BY id, final_cents, group_id
  ), offers AS (
    SELECT DISTINCT ON (id) id, group_id, offer_cents, offer_text, was
    FROM here WHERE is_offer_right ORDER BY id, offer_cents, group_id
  ), priced AS (
    SELECT c.*, b.group_id, b.cents, b.was,
      floor(100 - 100.0 * b.cents / b.was)::int AS percent,
      o.group_id AS offer_group, o.offer_cents, o.offer_text,
      greatest(floor(100 - 100.0 * b.cents / b.was),
        floor(100 - 100.0 * o.offer_cents / o.was))::int AS discount,
      round(b.cents / c.content_amount * CASE
        WHEN c.content_unit IN ('ml', 'g') THEN 1000 ELSE 1 END) AS per_unit,
      CASE WHEN c.content_unit IS NOT NULL
        THEN sum(relevance) OVER (PARTITION BY c.content_unit) END AS unit_size
    FROM best b
    JOIN candidates c ON c.id = b.id
    LEFT JOIN offers o ON o.id = b.id AND o.offer_cents < b.cents
  ), chosen AS MATERIALIZED (
    SELECT *, row_number() OVER (ORDER BY ${ORDER[prices.sort]}, places DESC, id)
      AS position
    FROM priced ${chosen.length > 0 ? `WHERE ${chosen.join(' AND ')}` : ''}
  ), page AS (
    SELECT * FROM chosen ORDER BY position
    LIMIT ${PAGE_SIZE} OFFSET $${add((prices.page - 1) * PAGE_SIZE)}
  )
  SELECT (SELECT count(*) FROM chosen)::int AS total,
    (SELECT count(*) FROM candidates) = ${MAX_PRODUCTS} AS "isPartial",
    (SELECT percentile_disc(ARRAY[0.33, 0.66]) WITHIN GROUP (ORDER BY cents)
      FROM priced)::float8[] AS "priceMarks",
    (SELECT COALESCE(json_agg(json_build_object(
      'id', x.id::text, 'name', x.name, 'brand', b.name,
      'imageUrl', x.image_url, 'places', x.places, 'cents', x.cents,
      'chain', store.chain, 'isOnline', store.is_online, 'km', store.km,
      'wasCents', CASE WHEN x.percent > 0 THEN x.was END,
      'percent', x.percent,
      'offer', CASE WHEN x.offer_cents IS NOT NULL THEN json_build_object(
        'text', x.offer_text, 'cents', x.offer_cents, 'chain', (
          SELECT h.name FROM store_groups g
          JOIN stores t ON t.id = g.store_ids[1]
          JOIN chains h ON h.id = t.chain_id
          WHERE g.id = x.offer_group)) END,
      'centsPerUnit', x.per_unit, 'contentUnit', x.content_unit
      ) ORDER BY x.position), '[]')
      FROM page x
      LEFT JOIN brands b ON b.id = x.brand_id
      CROSS JOIN LATERAL (
        SELECT h.name AS chain, n.is_online, round(n.km::numeric, 1) AS km
        FROM store_groups g
        JOIN nearby n ON n.id = ANY (g.store_ids)
        JOIN chains h ON h.id = n.chain_id
        WHERE g.id = x.group_id ORDER BY n.km LIMIT 1
      ) store) AS items`,
  };
  return query;
}

// Cuántas opciones se ofrecen de cada cosa
const MAX_OPTIONS = 40;

// Los rubros, las categorías y las marcas de lo que se buscó. Cada filtro
// ofrece lo que hay con los otros puestos, sin contarse a sí mismo: con "Dove"
// elegida se siguen viendo las demás marcas.
export function searchOptions(wanted: WantedProducts): Query {
  const params: unknown[] = [];
  const add: Param = (value) => params.push(value);
  const { where } = chooseProducts(wanted, add);
  const department = add(wanted.department);
  const categories = add(wanted.categoryIds);
  const brands = add(wanted.brandIds);
  return {
    params,
    sql: `
  WITH found AS MATERIALIZED (
    SELECT p.category_id, p.brand_id, c.department, s.places,
      $${department}::text IS NULL OR c.department = $${department}
        AS in_department,
      cardinality($${categories}::int[]) = 0
        OR p.category_id = ANY ($${categories}::int[]) AS in_category,
      cardinality($${brands}::int[]) = 0
        OR p.brand_id = ANY ($${brands}::int[]) AS in_brand
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    LEFT JOIN categories c ON c.id = p.category_id
    ${where.length > 0 ? `WHERE ${where.join('\n      AND ')}` : ''}
  )
  SELECT
    (SELECT COALESCE(json_agg(department ORDER BY places DESC), '[]') FROM (
      SELECT department, sum(places) AS places FROM found
      WHERE department IS NOT NULL AND in_brand GROUP BY department
    ) x) AS departments,
    (SELECT COALESCE(json_agg(json_build_object(
        'id', c.id, 'name', c.name, 'kind', c.kind)
        ORDER BY x.is_chosen DESC, x.places DESC), '[]') FROM (
      SELECT category_id, sum(places) AS places,
        category_id = ANY ($${categories}::int[]) AS is_chosen
      FROM found WHERE category_id IS NOT NULL AND in_department AND in_brand
      GROUP BY category_id ORDER BY is_chosen DESC, places DESC
      LIMIT ${MAX_OPTIONS}
    ) x JOIN categories c ON c.id = x.category_id) AS categories,
    (SELECT COALESCE(json_agg(json_build_object('id', b.id, 'name', b.name)
        ORDER BY x.is_chosen DESC, x.places DESC), '[]') FROM (
      SELECT brand_id, sum(places) AS places,
        brand_id = ANY ($${brands}::int[]) AS is_chosen
      FROM found WHERE brand_id IS NOT NULL AND in_department AND in_category
      GROUP BY brand_id ORDER BY is_chosen DESC, places DESC
      LIMIT ${MAX_OPTIONS}
    ) x JOIN brands b ON b.id = x.brand_id) AS brands`,
  };
}

// ¿Hay algo que se llame así?
export function anyMatch(terms: string[][]): Query {
  const params: unknown[] = [];
  const { where } = matchText(terms, (value) => params.push(value));
  return {
    params,
    sql: `SELECT 1 FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE ${where} LIMIT 1`,
  };
}
