// src/items/items.queries.ts

// $1: la persona; $2: hoy
export const MY_ITEMS = `
  SELECT i.id,
    json_build_object('id', c.id, 'name', c.name) AS category,
    CASE WHEN b.id IS NOT NULL THEN
      json_build_object('id', b.id, 'name', b.name) END AS brand,
    CASE WHEN p.id IS NOT NULL THEN
      json_build_object('id', p.id::text, 'name', p.name) END AS product,
    COALESCE(p.image_url, photo.image_url) AS "imageUrl",
    (extract(year FROM used.time) * 12 + extract(month FROM used.time))::int
      AS months,
    CASE WHEN i.ended_on IS NOT NULL THEN json_build_object(
      'year', extract(year FROM i.ended_on)::int, 'reason', i.end_reason)
      END AS "end",
    usual.years::float8 AS "usualYears"
  FROM owned_items i
  JOIN categories c ON c.id = i.category_id
  LEFT JOIN brands b ON b.id = i.brand_id
  LEFT JOIN products p ON p.id = i.product_id
  CROSS JOIN LATERAL (
    SELECT age(COALESCE(i.ended_on, $2::date), i.bought_on) AS time
  ) used
  LEFT JOIN LATERAL (
    SELECT q.image_url FROM products q
    JOIN product_summaries s ON s.product_id = q.id
    WHERE q.category_id = i.category_id AND q.image_url IS NOT NULL
      AND NOT q.category_is_estimated
    ORDER BY (q.brand_id = i.brand_id) DESC NULLS LAST, s.places DESC, q.id
    LIMIT 1
  ) photo ON p.image_url IS NULL
  CROSS JOIN LATERAL (
    SELECT round(COALESCE(
      avg(l.years) FILTER (WHERE l.brand_id = i.brand_id),
      avg(l.years) FILTER (WHERE l.brand_id IS NULL)), 1) AS years
    FROM lifespans l WHERE l.category_id = i.category_id
  ) usual
  WHERE i.user_id = $1
  ORDER BY i.ended_on IS NOT NULL, i.ended_on DESC, i.bought_on, i.id`;

// Qué es y de qué marca. $1: producto; $2: categoría; $3: marca. Con el
// producto, valen las suyas.
export const FIND_KIND = `
  SELECT c.id AS "categoryId", COALESCE(p.brand_id, b.id) AS "brandId",
    c.kind
  FROM (SELECT $1::bigint AS product_id) asked
  LEFT JOIN products p ON p.id = asked.product_id
  JOIN categories c ON c.id = COALESCE(p.category_id, $2::int)
  LEFT JOIN brands b ON b.id = $3::int
  WHERE (asked.product_id IS NULL OR p.id IS NOT NULL)
    AND ($3::int IS NULL OR b.id IS NOT NULL)`;

// Lo que se guarda son fechas: así, lo que sigue andando cuenta solo.
// $1: la persona; $2: hoy; $3: meses; $4: el año en que terminó, o vacío. De
// un año que pasó no se sabe el día: va la mitad.
const DATES = `
  SELECT ended.on_date,
    (COALESCE(ended.on_date, $2::date) - make_interval(months => $3::int))::date
      AS bought_on
  FROM (SELECT CASE
    WHEN $4::int IS NULL THEN NULL
    WHEN $4::int = extract(year FROM $2::date) THEN $2::date
    ELSE make_date($4::int, 6, 30) END AS on_date) ended`;

// Cada uno carga hasta $9 cosas
export const ADD_ITEM = `
  INSERT INTO owned_items (user_id, bought_on, ended_on, end_reason,
    product_id, category_id, brand_id)
  SELECT $1::uuid, d.bought_on, d.on_date, $5, $6::bigint, $7::int, $8::int
  FROM (${DATES}) d
  WHERE (SELECT count(*) FROM owned_items WHERE user_id = $1::uuid) < $9::int
  RETURNING id`;

// $9: cuál
export const CHANGE_ITEM = `
  UPDATE owned_items SET bought_on = d.bought_on, ended_on = d.on_date,
    end_reason = $5, product_id = $6::bigint, category_id = $7::int,
    brand_id = $8::int
  FROM (${DATES}) d
  WHERE id = $9::uuid AND user_id = $1::uuid
  RETURNING id`;

export const REMOVE_ITEM =
  'DELETE FROM owned_items WHERE id = $1 AND user_id = $2 RETURNING id';

// $1: producto; $2: desde cuántas personas se muestra. De cada una
// cuenta una sola cosa, la primera que compró: nadie puede inflar una marca
// cargando diez veces lo mismo.
export const EXPERIENCE = `
  WITH mine AS (
    SELECT DISTINCT ON (i.user_id) i.*
    FROM owned_items i
    JOIN products p ON p.category_id = i.category_id AND p.brand_id = i.brand_id
    WHERE p.id = $1
    ORDER BY i.user_id, i.bought_on, i.id
  )
  SELECT count(*)::int AS people,
    (count(*) FILTER (WHERE ended_on IS NULL))::int AS working,
    (count(*) FILTER (WHERE end_reason = 'broken'))::int AS broken,
    round((percentile_cont(0.5) WITHIN GROUP (ORDER BY ended_on - bought_on)
      FILTER (WHERE end_reason = 'broken') / 365.25)::numeric, 1)::float8
      AS "brokenYears"
  FROM mine
  HAVING count(*) >= $2::int`;

// Las marcas de una categoría, primero las que se venden en más lugares. También las que ya no
// se venden pero están en los estudios.
export const CATEGORY_BRANDS = `
  SELECT b.id, b.name
  FROM (
    SELECT p.brand_id, sum(COALESCE(s.places, 0)) AS places
    FROM products p LEFT JOIN product_summaries s ON s.product_id = p.id
    WHERE p.category_id = $1 AND p.brand_id IS NOT NULL GROUP BY p.brand_id
    UNION ALL
    SELECT brand_id, 0 FROM lifespans
    WHERE category_id = $1 AND brand_id IS NOT NULL
    UNION ALL
    SELECT brand_id, 0 FROM durability_scores WHERE category_id = $1
  ) found
  JOIN brands b ON b.id = found.brand_id
  GROUP BY b.id
  ORDER BY sum(found.places) DESC, b.name
  LIMIT 200`;
