// src/catalog/catalog.queries.ts
import type { Content } from '../importers/shared/content';

// Las consultas del catálogo. Las reglas para no mostrar disparates están
// explicadas en docs/base-de-datos.md.

// Un precio a menos del 25% de lo normal para ese producto está mal cargado
export const LOOKS_RIGHT = 'r.final_cents >= s.usual_cents * 0.25';

// Los números de Postgres que no entran en un entero llegan como texto:
// ::float8 los trae como número. Los centavos entran exactos.

const PRODUCT_RESULT = `
    SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
      s.places, s.cents::float8 AS cents
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    LEFT JOIN brands b ON b.id = p.brand_id`;

// Cada parte de la búsqueda puede estar en el nombre o en la marca, escrita de
// varias formas: "%desod%" o "%antitransp%". Van sueltas y no en una lista
// para que use el índice.
const NAME = 'search_text(p.name)';
const inName = (params: number[]) =>
  params.map((n) => `${NAME} LIKE $${n}`).join(' OR ');
const inBrand = (params: number[]) => `p.brand_id = ANY (ARRAY(
      SELECT id FROM brands
      WHERE ${params.map((n) => `' ' || key LIKE $${n}`).join(' OR ')}))`;

export interface Query {
  sql: string;
  params: unknown[];
}

// Qué productos coinciden con lo buscado, y cuáles van primero: lo que empieza
// así ("Leche…" antes que "Bombones con leche") y lo que se vende en más
// lugares. "add" agrega un parámetro y devuelve su número: el orden va aparte
// porque Postgres no acepta parámetros sin usar.
export function matchText(terms: string[][], add: (value: unknown) => number) {
  const matches = terms.map((names) => {
    const name = inName(names.map((text) => add(`%${text}%`)));
    const brand = inBrand(names.map((text) => add(`% ${text.trim()}%`)));
    return `(${name} OR ${brand})`;
  });
  // "dove" es la marca Dove antes que una soga Dover: la palabra entera, o en
  // plural, vale más que su comienzo
  const relevance = () => {
    const whole = (text: string) => ['', 's', 'es'].map((s) => text + s + ' ');
    const starts = add(
      terms[0].flatMap((text) => whole(text.trim()).map((word) => word + '%')),
    );
    const allMatch = (toPatterns: (text: string) => string[]) =>
      terms
        .map((names) => {
          const words = add(
            names.map((text) => text.trim()).flatMap(toPatterns),
          );
          return `' ' || ${NAME} || ' ' || COALESCE(b.key, '') || ' '
          LIKE ANY ($${words}::text[])`;
        })
        .join(' AND ');
    return `s.places * CASE
        WHEN ${NAME} || ' ' LIKE ANY ($${starts}::text[]) THEN 10
        WHEN ${allMatch((text) => whole(text).map((word) => `% ${word}%`))} THEN 3
        WHEN ${allMatch((text) => [`% ${text}%`])} THEN 2
        ELSE 1 END`;
  };
  return { where: matches.join('\n      AND '), relevance };
}

// Con un tamaño, van primero los que traen eso, lo escriban como lo escriban
export function searchProducts(
  terms: string[][],
  size: Content | null = null,
): Query {
  const params: unknown[] = [];
  const add = (value: unknown) => params.push(value);
  const { where, relevance } = matchText(terms, add);
  const sameSize = size
    ? `(p.content_amount = $${add(size.amount)}::numeric
        AND p.content_unit = $${add(size.unit)}) IS TRUE DESC, `
    : '';
  return {
    params,
    sql: `${PRODUCT_RESULT}
    WHERE ${where}
    ORDER BY ${sameSize}${relevance()} DESC, p.name
    LIMIT 30`,
  };
}

// Cuando no aparece nada, puede estar mal escrito: "serenisma". %> compara los
// nombres por pedacitos de tres letras y también usa el índice.
export function searchSimilar(terms: string[][]): Query {
  const params: unknown[] = [];
  const add = (value: unknown) => params.push(value);
  const scores: string[] = [];
  const matches = terms.map((names) => {
    const exact = inName(names.map((text) => add(`%${text}%`)));
    if (names.length > 1) return `(${exact})`;
    const word = add(names[0]);
    scores.push(`word_similarity($${word}, ${NAME})`);
    return `(${exact} OR ${NAME} %> $${word})`;
  });
  const likeness = scores.length > 0 ? scores.join(' + ') : '1';
  return {
    params,
    sql: `${PRODUCT_RESULT}
    WHERE ${matches.join('\n      AND ')}
    ORDER BY round((${likeness})::numeric, 1) DESC, s.places DESC, p.name
    LIMIT 30`,
  };
}

// $1: código de barras, sin ceros adelante
export const SEARCH_BY_CODE = `${PRODUCT_RESULT}
    JOIN product_codes pc ON pc.product_id = p.id
    WHERE pc.code = $1 AND pc.chain_id IS NULL`;

const PRODUCT_DETAIL = `
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    p.content_amount::float8 AS "contentAmount",
    p.content_unit AS "contentUnit",
    COALESCE(s.places, 0) AS places, s.cents::float8 AS cents,
    s.usual_cents::float8 AS "usualCents",
    CASE WHEN c.id IS NOT NULL THEN json_build_object(
      'id', c.id, 'name', c.name, 'kind', c.kind,
      'isEstimated', p.category_is_estimated) END AS category
  FROM products p
  LEFT JOIN product_summaries s ON s.product_id = p.id
  LEFT JOIN brands b ON b.id = p.brand_id
  LEFT JOIN categories c ON c.id = p.category_id`;

// $1: producto
export const PRODUCT_BY_ID = `${PRODUCT_DETAIL} WHERE p.id = $1`;

// $1: código de barras, sin ceros adelante
export const PRODUCT_BY_CODE = `${PRODUCT_DETAIL}
  JOIN product_codes pc ON pc.product_id = p.id
  WHERE pc.code = $1 AND pc.chain_id IS NULL`;

// Vacía si no se sabe dónde queda la sucursal o desde dónde se mira
const distanceFrom = (lat: string, lng: string) => `
    CASE WHEN lat IS NOT NULL AND ${lat}::float8 IS NOT NULL THEN
      6371 * acos(least(1, sin(radians(${lat}::float8)) * sin(radians(lat))
        + cos(radians(${lat}::float8)) * cos(radians(lat))
          * cos(radians(lng - ${lng}::float8)))) END`;
const storesFrom = (distance: string) => `
  SELECT id, chain_id, address, locality, is_online,
    CASE WHEN NOT is_online THEN lat END AS lat,
    CASE WHEN NOT is_online THEN lng END AS lng,
    CASE WHEN NOT is_online THEN ${distance} END AS km
  FROM stores`;

// Unas sucursales en particular, aunque queden lejos
export const chosenStores = (lat: string, lng: string, ids: string) =>
  `${storesFrom(distanceFrom(lat, lng))} WHERE id = ANY (${ids}::int[])`;

// Las sucursales cercanas y las tiendas online que entregan ahí. "lat" y
// "lng", o vacías; "km": hasta qué distancia. Las provincias de algunas
// sucursales vienen mal: vale solo la posición. Primero recorta un cuadrado,
// que usa el índice.
export const nearbyStores = (lat: string, lng: string, km: string) => {
  const distance = distanceFrom(lat, lng);
  const north = `${km}::float8 / 111.0`;
  const east = `${km}::float8 / (111.0 * cos(radians(${lat}::float8)))`;
  return `
  ${storesFrom(distance)}
  WHERE (is_online AND (delivery_km IS NULL OR ${lat}::float8 IS NULL
      OR ${distance} <= delivery_km))
    OR (NOT is_online
      AND lat BETWEEN ${lat}::float8 - ${north} AND ${lat}::float8 + ${north}
      AND lng BETWEEN ${lng}::float8 - ${east} AND ${lng}::float8 + ${east})`;
};
const NEARBY_STORES = nearbyStores('$2', '$3', '$4');

// $1: producto. Las sucursales de una cadena que tienen el mismo precio
// salen juntas: se muestra la más cercana.
export const PRODUCT_OFFERS = `
  WITH nearby AS MATERIALIZED (${NEARBY_STORES}), offers AS (
    SELECT DISTINCT ON (n.chain_id, r.final_cents, r.offer_cents, r.offer_text)
      n.chain_id AS "chainId", h.name AS chain, n.is_online AS "isOnline",
      r.final_cents::float8 AS cents, r.list_cents::float8 AS "listCents",
      r.offer_cents::float8 AS "offerCents", r.offer_text AS "offerText",
      r.url, n.address, n.locality, n.lat, n.lng,
      round(n.km::numeric, 1)::float8 AS km,
      (count(*) OVER (PARTITION BY
        n.chain_id, r.final_cents, r.offer_cents, r.offer_text))::int AS branches
    FROM current_prices r
    JOIN product_summaries s ON s.product_id = r.product_id
    JOIN store_groups g ON g.id = r.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    JOIN chains h ON h.id = n.chain_id
    WHERE r.product_id = $1 AND (n.is_online OR n.km <= $4::float8)
      AND ${LOOKS_RIGHT}
    ORDER BY n.chain_id, r.final_cents, r.offer_cents, r.offer_text, n.km
  )
  SELECT * FROM offers ORDER BY cents, km NULLS LAST, chain LIMIT 60`;

// $1: productos. "here" es dónde sale menos cerca y online, o vacío si ahí no
// lo vende nadie: contra ese precio se avisa cuando baja.
export const PRODUCTS_BY_ID = `
  WITH nearby AS MATERIALIZED (${NEARBY_STORES}), best AS (
    SELECT DISTINCT ON (r.product_id) r.product_id, r.final_cents,
      h.name AS chain, n.is_online, n.km
    FROM current_prices r
    JOIN product_summaries s ON s.product_id = r.product_id
    JOIN store_groups g ON g.id = r.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    JOIN chains h ON h.id = n.chain_id
    WHERE r.product_id = ANY ($1::bigint[])
      AND (n.is_online OR n.km <= $4::float8) AND ${LOOKS_RIGHT}
    ORDER BY r.product_id, r.final_cents, n.km NULLS LAST, n.chain_id
  )
  SELECT f.*, CASE WHEN h.product_id IS NOT NULL THEN json_build_object(
      'cents', h.final_cents, 'chain', h.chain, 'isOnline', h.is_online,
      'km', round(h.km::numeric, 1)) END AS here
  FROM (${PRODUCT_RESULT} WHERE p.id = ANY ($1::bigint[])) f
  LEFT JOIN best h ON h.product_id = f.id
  ORDER BY array_position($1::bigint[], f.id)`;

// Una lista entera en cada cadena. $1: productos; $5: cuántos de cada uno.
// De cada cadena sale la sucursal que tiene más cosas y, a igual cantidad, la
// más barata. Una misma sucursal puede tener dos precios del mismo producto (el
// del SEPA y el de su web): vale el más bajo.
export const BASKET = `
  WITH nearby AS MATERIALIZED (${NEARBY_STORES}), wanted AS (
    SELECT * FROM unnest($1::bigint[], $5::int[]) AS w (product_id, quantity)
  ), prices AS (
    SELECT n.id AS store_id, w.product_id, w.quantity,
      min(r.final_cents) AS cents
    FROM wanted w
    JOIN current_prices r ON r.product_id = w.product_id
    JOIN product_summaries s ON s.product_id = r.product_id
    JOIN store_groups g ON g.id = r.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    WHERE (n.is_online OR n.km <= $4::float8) AND ${LOOKS_RIGHT}
    GROUP BY n.id, w.product_id, w.quantity
  ), totals AS (
    SELECT store_id, count(*) AS found, sum(cents * quantity) AS cents,
      json_object_agg(product_id, cents) AS prices
    FROM prices GROUP BY store_id
  ), best AS (
    SELECT DISTINCT ON (n.chain_id) n.*, t.found, t.cents, t.prices
    FROM totals t JOIN nearby n ON n.id = t.store_id
    ORDER BY n.chain_id, t.found DESC, t.cents, n.km
  )
  SELECT b.chain_id AS "chainId", h.name AS chain, b.is_online AS "isOnline",
    b.address, b.locality, b.lat, b.lng, round(b.km::numeric, 1)::float8 AS km,
    b.cents::float8 AS cents, b.prices
  FROM best b JOIN chains h ON h.id = b.chain_id
  ORDER BY b.found DESC, b.cents, b.km NULLS LAST, h.name
  LIMIT 20`;

// Lo más rebajado de cada categoría, para que no salgan treinta shampoos.
// $1: cadenas, o vacío para todas; $5: los rubros que van primero, o vacío
export const DEALS = `
  WITH nearby AS MATERIALIZED (${NEARBY_STORES}), nearby_groups AS (
    SELECT DISTINCT ON (g.id) g.id, n.chain_id, n.is_online, n.address,
      n.locality, n.km
    FROM (SELECT DISTINCT group_id FROM deals) d
    JOIN store_groups g ON g.id = d.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    WHERE (n.is_online OR n.km <= $4::float8)
      AND ($1::int[] IS NULL OR n.chain_id = ANY ($1::int[]))
    ORDER BY g.id, n.km
  ), best AS (
    SELECT DISTINCT ON (p.category_id)
      p.id, COALESCE(c.department = ANY ($5::text[]), false) AS is_wanted, p.name, p.brand_id, p.image_url, s.places, d.cents, d.was_cents,
      d.percent, g.chain_id, g.is_online, g.address, g.locality, g.km
    FROM deals d
    JOIN nearby_groups g ON g.id = d.group_id
    JOIN products p ON p.id = d.product_id
    JOIN categories c ON c.id = p.category_id
    JOIN product_summaries s ON s.product_id = p.id
    ORDER BY p.category_id, d.percent DESC, s.places DESC, p.id, g.km
  )
  SELECT x.id, x.name, b.name AS brand, x.image_url AS "imageUrl",
    x.cents::float8 AS cents, x.was_cents::float8 AS "wasCents", x.percent,
    h.name AS chain, x.is_online AS "isOnline", x.address, x.locality,
    round(x.km::numeric, 1)::float8 AS km
  FROM best x
  JOIN chains h ON h.id = x.chain_id
  LEFT JOIN brands b ON b.id = x.brand_id
  ORDER BY x.is_wanted DESC, x.percent DESC, x.places DESC, x.id
  LIMIT 30`;

// $1 y $2: latitud y longitud, o vacías; $3: kilómetros
export const CHAINS = `
  WITH nearby AS MATERIALIZED (${nearbyStores('$1', '$2', '$3')})
  SELECT h.id, h.name,
    (count(*) FILTER (WHERE NOT s.is_online))::int AS branches,
    (count(*) FILTER (WHERE n.km <= $3))::int AS nearby,
    COALESCE(bool_or(n.is_online), false) AS "isOnline"
  FROM chains h JOIN stores s ON s.chain_id = h.id
  LEFT JOIN nearby n ON n.id = s.id
  GROUP BY h.id ORDER BY h.id`;

// Las sucursales para elegir, primero las más cercanas. $1 y $2: latitud y
// longitud, o vacías; $3: kilómetros; $4: cadenas; $5: palabras de la
// dirección, que se buscan en todo el país; $6: unas en particular. Lo que no se
// usa va vacío.
export const BRANCHES = `
  SELECT n.id, h.name AS chain, n.address, n.locality,
    round(n.km::numeric, 1)::float8 AS km
  FROM (
    SELECT *, ${distanceFrom('$1', '$2')} AS km
    FROM stores WHERE NOT is_online AND address IS NOT NULL
  ) n
  JOIN chains h ON h.id = n.chain_id
  WHERE CASE
    WHEN $6::int[] IS NOT NULL THEN n.id = ANY ($6::int[])
    WHEN n.chain_id <> ALL ($4::int[]) THEN false
    WHEN $5::text[] IS NOT NULL THEN
      ' ' || search_text(concat_ws(' ', h.name, n.name, n.address, n.locality,
        CASE WHEN n.province = 'AR-C' THEN 'caba' END)) LIKE ALL ($5::text[])
    WHEN $1::float8 IS NULL THEN $4::int[] IS NOT NULL
    ELSE n.km <= $3::float8 END
  ORDER BY n.km NULLS LAST, h.name, n.address, n.id LIMIT 40`;

// $1: cadenas, o vacío para todas; $2: fecha. Las promos sin cadena valen en "comercios
// adheridos", sin decir cuáles: no salen. Primero las que son para todos.
export const PROMOTIONS = `
  SELECT p.id, array_agg(DISTINCT pc.chain_id) AS "chainIds", p.title,
    p.percent_off::float8 AS "percentOff", p.installments,
    p.interest_free AS "interestFree", p.cap_cents::float8 AS "capCents",
    p.cap_period AS "capPeriod", p.min_cents::float8 AS "minCents",
    p.channel, p.url, p.audience,
    COALESCE(array_agg(DISTINCT m.issuer) FILTER (WHERE m.id IS NOT NULL),
      '{}') AS issuers
  FROM promotions p
  JOIN promotion_chains pc ON pc.promotion_id = p.id
  LEFT JOIN promotion_payment_methods pm ON pm.promotion_id = p.id
  LEFT JOIN payment_methods m ON m.id = pm.payment_method_id
  WHERE ($1::int[] IS NULL OR pc.chain_id = ANY ($1::int[]))
    AND extract(isodow FROM $2::date) = ANY (p.weekdays)
    AND (p.valid_from IS NULL OR p.valid_from <= $2::date)
    AND (p.valid_to IS NULL OR p.valid_to >= $2::date)
  GROUP BY p.id
  ORDER BY p.audience IS NOT NULL, p.percent_off DESC NULLS LAST,
    p.installments DESC NULLS LAST, p.id`;

// Los bancos, billeteras y clubes que tienen alguna promo. $1: fecha
export const ISSUERS = `
  SELECT m.issuer AS name, array_agg(DISTINCT m.kind) AS kinds
  FROM payment_methods m
  JOIN promotion_payment_methods pm ON pm.payment_method_id = m.id
  JOIN promotions p ON p.id = pm.promotion_id
  WHERE p.valid_to IS NULL OR p.valid_to >= $1::date
  GROUP BY m.issuer
  ORDER BY count(DISTINCT p.id) DESC, m.issuer`;

const CATEGORY_PHOTO = `(array_agg(p.image_url ORDER BY s.places DESC, p.id)
    FILTER (WHERE p.image_url IS NOT NULL AND NOT p.category_is_estimated)
  )[1] AS "imageUrl"`;

// $1: las palabras buscadas, cada una entre %
export const SEARCH_CATEGORIES = `
  SELECT c.id, c.name, c.kind, c.department, count(*)::int AS products,
    ${CATEGORY_PHOTO}
  FROM categories c
  JOIN products p ON p.category_id = c.id
  JOIN product_summaries s ON s.product_id = p.id
  WHERE search_text(c.name) LIKE ALL ($1::text[])
  GROUP BY c.id
  HAVING count(*) >= 3
  ORDER BY sum(s.places) DESC, c.name
  LIMIT 6`;

// Las que se ofrecen antes de buscar, elegidas a mano: ni la más vendida
// ("En aerosol") ni la que más productos tiene ("Libros") le sirven a nadie
export const FEATURED = [
  'Yerba',
  'Aceites comunes',
  'Café molido y en grano',
  'Galletitas dulces',
  'Fideos largos',
  'Arroz',
  'Jabones para la ropa',
  'Papeles higiénicos',
  'Pañales',
  'Cervezas',
  'Lavarropas',
  'Heladera',
  'Televisor',
  'Celular',
  'Notebook',
  'Aire acondicionado',
  'Aspiradora',
  'Microondas',
];

// $1: los nombres, en orden
export const FEATURED_CATEGORIES = `
  SELECT c.id, c.name, c.kind, c.department, count(*)::int AS products,
    ${CATEGORY_PHOTO}
  FROM categories c
  JOIN products p ON p.category_id = c.id
  JOIN product_summaries s ON s.product_id = p.id
  WHERE c.name = ANY ($1::text[])
  GROUP BY c.id
  ORDER BY array_position($1::text[], c.name)`;

export const CATEGORY_BY_ID =
  'SELECT id, name, kind FROM categories WHERE id = $1';

// De los lugares donde se vende algo de "offers", los que sirven
const NEARBY_GROUPS = `nearby_groups AS (
    SELECT g.id, min(n.chain_id) AS chain_id
    FROM (SELECT DISTINCT group_id FROM offers) o
    JOIN store_groups g ON g.id = o.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    WHERE n.is_online OR n.km <= $4::float8
    GROUP BY g.id
  )`;

// Qué conviene de lo que se consume: por kilo, litro, unidad o metro.
// $1: categoría; $5: el producto que se mira, o vacío. Solo se comparan los
// que se miden igual: como ese producto o, si no hay, como la mayoría. Los
// que salen menos del 25% de lo normal no son una ganga: son una caja de 20
// con el precio de un paquete, o un envase vacío.
export const COMPARE_CONSUMABLES = `
  WITH nearby AS MATERIALIZED (${NEARBY_STORES}), offers AS MATERIALIZED (
    SELECT p.id, p.content_amount, p.content_unit, p.category_is_estimated,
      r.final_cents, r.group_id
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    JOIN current_prices r ON r.product_id = p.id
    WHERE p.category_id = $1 AND p.content_amount IS NOT NULL
      AND ${LOOKS_RIGHT}
  ), ${NEARBY_GROUPS}, best AS (
    SELECT DISTINCT ON (o.id) o.*, g.chain_id,
      round(o.final_cents / o.content_amount * CASE
        WHEN o.content_unit IN ('ml', 'g') THEN 1000 ELSE 1 END) AS per_unit
    FROM offers o JOIN nearby_groups g ON g.id = o.group_id
    ORDER BY o.id, o.final_cents
  ), chosen AS (
    SELECT content_unit AS unit,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY per_unit) AS normal
    FROM best GROUP BY content_unit
    ORDER BY bool_or(id = $5::bigint) DESC NULLS LAST, count(*) DESC LIMIT 1
  ), ranked AS (
    SELECT b.*, row_number() OVER (ORDER BY b.per_unit, b.id) AS rank,
      count(*) OVER () AS total
    FROM best b JOIN chosen c ON c.unit = b.content_unit
    WHERE b.id = $5::bigint OR b.per_unit >= c.normal * 0.25
  ), middle AS (
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY per_unit) AS per_unit
    FROM ranked
  )
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    x.final_cents::float8 AS cents,
    x.category_is_estimated AS "categoryIsEstimated", x.rank::int AS rank,
    x.content_amount::float8 AS "contentAmount",
    x.per_unit::float8 AS "centsPerUnit", h.name AS chain,
    x.content_unit AS unit, x.total::int AS total,
    round(m.per_unit)::float8 AS typical
  FROM ranked x
  CROSS JOIN middle m
  JOIN products p ON p.id = x.id
  JOIN chains h ON h.id = x.chain_id
  LEFT JOIN brands b ON b.id = p.brand_id
  WHERE x.rank <= 50 OR x.id = $5::bigint
  ORDER BY x.rank`;

// El grupo de tamaño de un producto: 0 es el más chico, y lo que es otro
// aparato va al final. Vacío si el nombre no lo dice o la categoría no se
// separa por tamaño.
const sizeGroup = (pattern: string, limits: string, other: string) => `
  CASE WHEN search_text(p.name) ~ ${other}::text
    THEN cardinality(${limits}::numeric[])
    WHEN ${pattern}::text IS NULL AND ${limits}::numeric[] IS NOT NULL THEN 0
    ELSE width_bucket(replace(substring(
      search_text(p.name) FROM ${pattern}::text), ',', '.')::numeric,
      ${limits}::numeric[]) - 1 END`;

// Lo que dura de una categoría ($1), con lo que sale menos cerca y online. El
// producto que se mira ($5, o vacío) está siempre: si ahí no lo vende nadie, con
// el precio más bajo del país y sin cadena.
const PRICED_DURABLES = `
  nearby AS MATERIALIZED (${NEARBY_STORES}), offers AS MATERIALIZED (
    SELECT p.id, r.final_cents, r.group_id
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    JOIN current_prices r ON r.product_id = p.id
    WHERE p.category_id = $1 AND ${LOOKS_RIGHT}
  ), ${NEARBY_GROUPS}, here AS (
    SELECT DISTINCT ON (o.id) o.id, o.final_cents AS cents, g.chain_id
    FROM offers o JOIN nearby_groups g ON g.id = o.group_id
    ORDER BY o.id, o.final_cents, g.chain_id
  ), priced AS (
    SELECT * FROM here
    UNION ALL
    SELECT product_id, cents, NULL FROM product_summaries
    WHERE product_id = $5::bigint
      AND NOT EXISTS (SELECT 1 FROM here WHERE id = $5::bigint)
  )`;

// Cuántos productos hay de cada tamaño, y cuál es el del que se mira.
// $6 a $8: la regla de tamaño
export const SIZE_GROUPS = `
  WITH ${PRICED_DURABLES}
  SELECT size, count(*)::int AS products,
    COALESCE(bool_or(id = $5::bigint), false) AS "isViewed"
  FROM (
    SELECT p.id, ${sizeGroup('$6', '$7', '$8')} AS size
    FROM products p JOIN priced x ON x.id = p.id
    WHERE p.category_id = $1
  ) sized
  WHERE size IS NOT NULL GROUP BY size ORDER BY size`;

// Qué conviene de lo que dura: por año de uso. Sin años, solo por precio.
// $1: categoría; $5: el producto que se mira, o vacío; $6 a $8: la regla de
// tamaño, o vacías; $9: el grupo de tamaño, o vacío para compararlos todos. Trae
// siempre el primero del que hay datos de su marca. Con un producto, también el
// que más conviene entre los que salen la mitad o más, algo de un nivel parecido,
// con datos de su marca y sin ellos.
// Los años de una marca y los de otra tienen que venir del mismo estudio: si
// hay datos por marca, las que no tienen usan el promedio de ese estudio.
// Entre tamaños parecidos, menos del 25% de lo normal es un precio mal cargado
// o un accesorio. Sin tamaños no: hay notebooks que salen eso de verdad. Y en
// lo que solo se separa por tipo, menos del 10%: hay caloventores baratos.
export const COMPARE_DURABLES = `
  WITH ${PRICED_DURABLES}, sized AS (
    SELECT p.id, p.brand_id, p.category_is_estimated, x.cents, x.chain_id,
      ${sizeGroup('$6', '$7', '$8')} AS size
    FROM products p JOIN priced x ON x.id = p.id
    WHERE p.category_id = $1
  ), best AS (
    SELECT * FROM sized WHERE $9::int IS NULL OR size = $9::int
  ), normal AS (
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY cents) AS cents FROM best
  ), by_brand AS (
    SELECT brand_id, avg(years) AS years, sum(sample_size) AS people,
      bool_and(s.kind <> 'lifespan') AS is_estimate,
      string_agg(s.name, ' + ' ORDER BY s.name) AS sources
    FROM lifespans l JOIN sources s ON s.id = l.source_id
    WHERE l.category_id = $1 AND l.brand_id IS NOT NULL
    GROUP BY brand_id
  ), typical AS (
    SELECT COALESCE(
        (SELECT sum(years * COALESCE(people, 1)) / sum(COALESCE(people, 1))
         FROM by_brand WHERE NOT is_estimate),
        avg(l.years)) AS years,
      COALESCE((SELECT min(sources) FROM by_brand WHERE NOT is_estimate),
        string_agg(s.name, ' + ' ORDER BY s.name)) AS sources
    FROM lifespans l JOIN sources s ON s.id = l.source_id
    WHERE l.category_id = $1 AND l.brand_id IS NULL
  ), scores AS (
    SELECT brand_id, round(avg(score), 1) AS score
    FROM durability_scores WHERE category_id = $1 GROUP BY brand_id
  ), ranked AS (
    SELECT best.*, round(COALESCE(bb.years, t.years), 1) AS years,
      bb.years IS NOT NULL AS is_brand_data,
      COALESCE(bb.is_estimate, false) AS is_estimate,
      COALESCE(bb.sources, t.sources) AS sources,
      row_number() OVER (ORDER BY
        best.cents / COALESCE(bb.years, t.years, 1), best.id) AS rank,
      count(*) OVER () AS total
    FROM best
    CROSS JOIN normal n
    CROSS JOIN typical t
    LEFT JOIN by_brand bb ON bb.brand_id = best.brand_id
    WHERE best.id = $5::bigint OR best.cents >= n.cents * 0.25
      OR ($9::int IS NULL AND NOT best.category_is_estimated)
      OR ($6::text IS NULL AND best.cents >= n.cents * 0.1)
  ), middle AS (
    SELECT percentile_cont(0.5) WITHIN GROUP
      (ORDER BY cents / COALESCE(years, 1)) AS cents FROM ranked
  )
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    x.cents::float8 AS cents, h.name AS chain,
    x.category_is_estimated AS "categoryIsEstimated", x.rank::int AS rank,
    x.years::float8 AS years, x.is_brand_data AS "isBrandData",
    x.is_estimate AS "isEstimate",
    x.sources, round(x.cents / x.years)::float8 AS "centsPerYear",
    sc.score::float8 AS "durabilityScore", x.total::int AS total,
    round(m.cents)::float8 AS typical
  FROM ranked x
  CROSS JOIN middle m
  JOIN products p ON p.id = x.id
  LEFT JOIN brands b ON b.id = p.brand_id
  LEFT JOIN chains h ON h.id = x.chain_id
  LEFT JOIN scores sc ON sc.brand_id = p.brand_id
  WHERE x.rank <= 50 OR x.id = $5::bigint
    OR x.rank = (SELECT min(rank) FROM ranked WHERE is_brand_data)
    OR x.rank IN (
      SELECT min(near.rank) FROM ranked near
      JOIN ranked viewed ON viewed.id = $5::bigint
      WHERE near.cents >= viewed.cents * 0.5
      GROUP BY near.is_brand_data)
  ORDER BY x.rank`;

// Qué se rompe y cuánto se pudo arreglar. $1: categoría
export const REPAIRS = `
  SELECT fault, sum(cases)::int AS cases,
    round(100.0 * sum(repaired) / sum(cases))::int AS "repairedPercent"
  FROM failures
  WHERE category_id = $1 AND brand_id IS NULL
  GROUP BY fault ORDER BY cases DESC LIMIT 5`;
