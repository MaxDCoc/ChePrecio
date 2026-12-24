// src/catalog/catalog.queries.ts
// Las consultas del catálogo. Las reglas para no mostrar disparates están
// explicadas en docs/base-de-datos.md.

// Un precio a menos del 25% de lo normal para ese producto está mal cargado
const LOOKS_RIGHT = 'r.final_cents >= s.usual_cents * 0.25';

// Los números de Postgres que no entran en un entero llegan como texto:
// ::float8 los trae como número. Los centavos entran exactos.

// $1: "leche%"; $2: ["% leche%", "% entera%"]; desde $3, cada palabra.
// Las palabras van sueltas y no en una lista para que use el índice.
// Primero lo que empieza con lo buscado: "Leche…" antes que "Bombones con
// leche"; después lo que se vende en más lugares.
export function searchProducts(words: number): string {
  const matches = Array.from(
    { length: words },
    (_, i) => `search_text(p.name) LIKE $${i + 3}`,
  );
  return `
    SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
      s.places, s.cents::float8 AS cents
    FROM products p
    JOIN product_summaries s ON s.product_id = p.id
    LEFT JOIN brands b ON b.id = p.brand_id
    WHERE ${matches.join(' AND ')}
    ORDER BY s.places * CASE
        WHEN search_text(p.name) LIKE $1 THEN 10
        WHEN ' ' || search_text(p.name) LIKE ALL ($2::text[]) THEN 3
        ELSE 1 END DESC, p.name
    LIMIT 30`;
}

const PRODUCT_DETAIL = `
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    p.content_amount::float8 AS "contentAmount",
    p.content_unit AS "contentUnit",
    COALESCE(s.places, 0) AS places, s.cents::float8 AS cents,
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

// Las sucursales cercanas y las tiendas online. $2 y $3: latitud y longitud,
// o vacías; $4: kilómetros. Las provincias de algunas sucursales vienen mal:
// vale solo la posición. Primero recorta un cuadrado, que usa el índice.
const NEARBY_STORES = `
  SELECT id, chain_id, address, locality, lat, lng, is_online,
    CASE WHEN NOT is_online THEN
      6371 * acos(least(1, sin(radians($2::float8)) * sin(radians(lat))
        + cos(radians($2::float8)) * cos(radians(lat))
          * cos(radians(lng - $3::float8))))
    END AS km
  FROM stores
  WHERE is_online
    OR (lat BETWEEN $2::float8 - $4::float8 / 111.0
          AND $2::float8 + $4::float8 / 111.0
      AND lng BETWEEN $3::float8 - $4::float8 / (111.0 * cos(radians($2::float8)))
        AND $3::float8 + $4::float8 / (111.0 * cos(radians($2::float8))))`;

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

// Lo más rebajado de cada categoría, para que no salgan treinta shampoos.
// $1: cadenas, o vacío para todas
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
      p.id, p.name, p.brand_id, p.image_url, s.places, d.cents, d.was_cents,
      d.percent, g.chain_id, g.is_online, g.address, g.locality, g.km
    FROM deals d
    JOIN nearby_groups g ON g.id = d.group_id
    JOIN products p ON p.id = d.product_id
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
  ORDER BY x.percent DESC, x.places DESC, x.id
  LIMIT 30`;

export const CHAINS = `
  SELECT h.id, h.name, bool_or(s.is_online) AS "isOnline",
    (count(*) FILTER (WHERE NOT s.is_online))::int AS branches
  FROM chains h JOIN stores s ON s.chain_id = h.id
  GROUP BY h.id ORDER BY h.id`;

// $1: cadenas, o vacío para todas; $2: fecha. Las promos sin cadena valen en "comercios
// adheridos", sin decir cuáles: no salen.
export const PROMOTIONS = `
  SELECT p.id, array_agg(DISTINCT pc.chain_id) AS "chainIds", p.title,
    p.percent_off::float8 AS "percentOff", p.installments,
    p.interest_free AS "interestFree", p.cap_cents::float8 AS "capCents",
    p.cap_period AS "capPeriod", p.min_cents::float8 AS "minCents",
    p.channel, p.url,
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
  ORDER BY p.percent_off DESC NULLS LAST, p.installments DESC NULLS LAST, p.id`;

const CATEGORY_PHOTO = `(array_agg(p.image_url ORDER BY s.places DESC, p.id)
    FILTER (WHERE p.image_url IS NOT NULL AND NOT p.category_is_estimated)
  )[1] AS "imageUrl"`;

// $1: las palabras buscadas, cada una entre %
export const SEARCH_CATEGORIES = `
  SELECT c.id, c.name, c.kind, count(*)::int AS products,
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
  SELECT c.id, c.name, c.kind, count(*)::int AS products,
    ${CATEGORY_PHOTO}
  FROM categories c
  JOIN products p ON p.category_id = c.id
  JOIN product_summaries s ON s.product_id = p.id
  WHERE c.name = ANY ($1::text[])
  GROUP BY c.id
  ORDER BY array_position($1::text[], c.name)`;

export const CATEGORY_BY_ID =
  'SELECT id, name, kind FROM categories WHERE id = $1';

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
  ), nearby_groups AS (
    SELECT g.id, min(n.chain_id) AS chain_id
    FROM (SELECT DISTINCT group_id FROM offers) o
    JOIN store_groups g ON g.id = o.group_id
    CROSS JOIN unnest(g.store_ids) AS store (id)
    JOIN nearby n ON n.id = store.id
    WHERE n.is_online OR n.km <= $4::float8
    GROUP BY g.id
  ), best AS (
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
  )
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    x.final_cents::float8 AS cents,
    x.category_is_estimated AS "categoryIsEstimated", x.rank::int AS rank,
    x.content_amount::float8 AS "contentAmount",
    x.per_unit::float8 AS "centsPerUnit", h.name AS chain,
    x.content_unit AS unit, x.total::int AS total
  FROM ranked x
  JOIN products p ON p.id = x.id
  JOIN chains h ON h.id = x.chain_id
  LEFT JOIN brands b ON b.id = p.brand_id
  WHERE x.rank <= 50 OR x.id = $5::bigint
  ORDER BY x.rank`;

// El grupo de tamaño de un producto: 0 es el más chico. Vacío si el nombre
// no lo dice o la categoría no se separa por tamaño.
const sizeGroup = (pattern: string, limits: string) => `
  width_bucket(replace(substring(search_text(p.name) FROM ${pattern}::text),
    ',', '.')::numeric, ${limits}::numeric[]) - 1`;

// Cuántos productos hay de cada tamaño, y cuál es el del que se mira.
// $1: categoría; $2: el producto, o vacío; $3 y $4: la regla de tamaño
export const SIZE_GROUPS = `
  SELECT size, count(*)::int AS products,
    COALESCE(bool_or(id = $2::bigint), false) AS "isViewed"
  FROM (
    SELECT p.id, ${sizeGroup('$3', '$4')} AS size
    FROM products p JOIN product_summaries s ON s.product_id = p.id
    WHERE p.category_id = $1
  ) sized
  WHERE size IS NOT NULL GROUP BY size ORDER BY size`;

// Qué conviene de lo que dura: por año de uso. Sin años, solo por precio.
// $1: categoría; $2: el producto que se mira, o vacío; $3 y $4: la regla de
// tamaño, o vacías; $5: el grupo de tamaño, o vacío para compararlos todos.
// Los años de una marca y los de otra tienen que venir del mismo estudio: si
// hay datos por marca, las que no tienen usan el promedio de ese estudio.
// Entre tamaños parecidos, menos del 25% de lo normal es un precio mal cargado
// o un accesorio. Sin tamaños no: hay notebooks que salen eso de verdad.
export const COMPARE_DURABLES = `
  WITH sized AS (
    SELECT p.id, p.brand_id, p.category_is_estimated, s.cents,
      ${sizeGroup('$3', '$4')} AS size
    FROM products p JOIN product_summaries s ON s.product_id = p.id
    WHERE p.category_id = $1
  ), best AS (
    SELECT * FROM sized WHERE $5::int IS NULL OR size = $5::int
  ), normal AS (
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY cents) AS cents FROM best
  ), by_brand AS (
    SELECT brand_id, avg(years) AS years, sum(sample_size) AS people,
      string_agg(s.name, ' + ' ORDER BY s.name) AS sources
    FROM lifespans l JOIN sources s ON s.id = l.source_id
    WHERE l.category_id = $1 AND l.brand_id IS NOT NULL
    GROUP BY brand_id
  ), typical AS (
    SELECT COALESCE(
        (SELECT sum(years * COALESCE(people, 1)) / sum(COALESCE(people, 1))
         FROM by_brand),
        avg(l.years)) AS years,
      COALESCE((SELECT min(sources) FROM by_brand),
        string_agg(s.name, ' + ' ORDER BY s.name)) AS sources
    FROM lifespans l JOIN sources s ON s.id = l.source_id
    WHERE l.category_id = $1 AND l.brand_id IS NULL
  ), scores AS (
    SELECT brand_id, round(avg(score), 1) AS score
    FROM durability_scores WHERE category_id = $1 GROUP BY brand_id
  ), ranked AS (
    SELECT best.*, COALESCE(bb.years, t.years) AS years,
      bb.years IS NOT NULL AS is_brand_data,
      COALESCE(bb.sources, t.sources) AS sources,
      row_number() OVER (ORDER BY
        best.cents / COALESCE(bb.years, t.years, 1), best.id) AS rank,
      count(*) OVER () AS total
    FROM best
    CROSS JOIN normal n
    CROSS JOIN typical t
    LEFT JOIN by_brand bb ON bb.brand_id = best.brand_id
    WHERE best.id = $2::bigint OR best.cents >= n.cents * 0.25
      OR ($5::int IS NULL AND NOT best.category_is_estimated)
  )
  SELECT p.id, p.name, b.name AS brand, p.image_url AS "imageUrl",
    x.cents::float8 AS cents,
    x.category_is_estimated AS "categoryIsEstimated", x.rank::int AS rank,
    round(x.years, 1)::float8 AS years, x.is_brand_data AS "isBrandData",
    x.sources, round(x.cents / x.years)::float8 AS "centsPerYear",
    sc.score::float8 AS "durabilityScore", x.total::int AS total
  FROM ranked x
  JOIN products p ON p.id = x.id
  LEFT JOIN brands b ON b.id = p.brand_id
  LEFT JOIN scores sc ON sc.brand_id = p.brand_id
  WHERE x.rank <= 50 OR x.id = $2::bigint
  ORDER BY x.rank`;

// Qué se rompe y cuánto se pudo arreglar. $1: categoría
export const REPAIRS = `
  SELECT fault, sum(cases)::int AS cases,
    round(100.0 * sum(repaired) / sum(cases))::int AS "repairedPercent"
  FROM failures
  WHERE category_id = $1 AND brand_id IS NULL
  GROUP BY fault ORDER BY cases DESC LIMIT 5`;
