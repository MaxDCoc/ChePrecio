# Base de datos de ChePrecio

PostgreSQL. Los precios van en centavos (`$1.500,50` es `150050`) y las fechas, en hora argentina.

## Qué hay en cada tabla

| Tabla | Qué guarda |
| --- | --- |
| `products` | Un producto: nombre, marca, categoría, modelo, foto y contenido (500 `g`, 1500 `ml`). `sepa_name` es cómo lo llama el SEPA, si es distinto |
| `product_codes` | Sus códigos. Con `chain_id` vacío es un código de barras universal; si no, vale solo en esa cadena |
| `brands`, `categories` | Marcas y categorías. `categories.kind` dice si se consume (`consumable`) o dura (`durable`) |
| `chains`, `stores` | Cadenas y sucursales con su ubicación. Las tiendas online tienen `is_online` |
| `store_groups` | Sucursales de una cadena que tienen el mismo precio en un producto. Evita guardar lo mismo miles de veces |
| `prices` | El precio de un producto en un grupo de sucursales. Vigente si `valid_to` está vacío; si no, es historial (un mes) |
| `current_prices` | Vista con los precios vigentes, lista para usar (ver abajo) |
| `promotions` | Promos de medios de pago. `promotion_chains` y `promotion_payment_methods` dicen dónde y con qué |
| `payment_methods` | Bancos, tarjetas y billeteras |
| `lifespans` | Años de vida útil por categoría y, a veces, por marca |
| `durability_scores` | Puntaje oficial de durabilidad de Francia, de 0 a 10, por modelo de televisor y lavarropas |
| `failures` | Cuántos aparatos rotos llegaron a un taller y cuántos se pudieron arreglar, por categoría y marca |
| `sources`, `import_runs` | De dónde salió cada dato y cómo terminó cada carga |
| `users`, `user_payment_methods`, `scans`, `owned_items`, `item_checks` | Lo que carga la gente en la app. Empiezan vacías |

### `current_prices`

- `final_cents`: lo que paga cualquiera que compra **una** unidad. Ya tiene los descuentos simples.
- `offer_cents` y `offer_text`: ofertas con condición ("2do al 50%", "Llevando 3"). Hay que mostrarlas con su texto, no como el precio.
- `list_cents`: el precio de lista, para mostrar tachado.

### Cinco reglas para no mostrar disparates

- De una sucursal hay que mostrar la dirección. El nombre que manda el SEPA es interno y confunde: "454 - PARQUE CHACABUCO" queda en Sarmiento 814, en el centro. Para saber dónde está, valen `lat` y `lng`: la provincia de algunas sucursales viene mal.
- Las tiendas a veces publican precios mal cargados. Las consultas de abajo ignoran los que están a menos del 25% de lo normal para ese producto.
- La vida útil es un promedio de la categoría, salvo que `is_brand_data` diga que es de la marca. Hay que aclararlo en pantalla, con la fuente.
- `durability_score` es un puntaje de 0 a 10, no años. Es el promedio de los modelos que esa marca vende en Francia, que no siempre son los de acá. Tampoco se comparan televisores con lavarropas: cada producto se puntúa con sus propias reglas.
- Si `category_is_estimated` es verdadero, la categoría no la dijo ninguna tienda: se dedujo del nombre, y 1 de cada 10 está mal. Hay que aclararlo en pantalla. Muchos de esos productos tienen además un precio viejo que la cadena nunca actualizó: por eso "¿Cuál me conviene?" ignora los que cuestan menos del 25% de lo normal en su categoría.

## Consultas

Están probadas en `backend/test/docs.db-spec.ts`, que las lee de este archivo.

### Producto por código de barras

`$1`: el código, sin ceros adelante.

```sql
SELECT p.id, p.name, b.name AS brand, p.image_url, p.category_id,
  p.category_is_estimated, c.kind
FROM product_codes pc
JOIN products p ON p.id = pc.product_id
LEFT JOIN brands b ON b.id = p.brand_id
LEFT JOIN categories c ON c.id = p.category_id
WHERE pc.code = $1 AND pc.chain_id IS NULL
```

### Buscar por nombre

`$1`: las palabras buscadas, cada una entre `%` (`{%yerba%,%playadito%}`), en minúsculas y sin acentos. Primero sale lo que se vende en más lugares.

```sql
SELECT p.id, p.name, b.name AS brand, p.image_url
FROM products p
LEFT JOIN brands b ON b.id = p.brand_id
CROSS JOIN LATERAL (
  SELECT count(*) AS places FROM prices r
  WHERE r.product_id = p.id AND r.valid_to IS NULL
) sold
WHERE search_text(p.name) LIKE ALL ($1::text[])
ORDER BY sold.places DESC, p.name
LIMIT 20
```

### ¿Dónde está más barato?

`$1`: producto. `$2` y `$3`: latitud y longitud. `$4`: kilómetros a la redonda. Las tiendas online salen siempre.

```sql
WITH offers AS (
  SELECT s.id AS store_id, h.name AS chain, s.name AS store, s.address,
    s.locality, s.is_online, r.url, r.final_cents, r.list_cents,
    r.offer_cents, r.offer_text,
    CASE WHEN NOT s.is_online THEN
      6371 * acos(least(1, sin(radians($2)) * sin(radians(s.lat))
        + cos(radians($2)) * cos(radians(s.lat)) * cos(radians(s.lng - $3))))
    END AS km
  FROM current_prices r
  JOIN store_groups g ON g.id = r.group_id
  JOIN stores s ON s.id = ANY (g.store_ids)
  JOIN chains h ON h.id = s.chain_id
  WHERE r.product_id = $1
), usual AS (
  SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY final_cents) AS cents,
    count(DISTINCT chain) AS chains
  FROM offers
)
SELECT o.* FROM offers o, usual u
WHERE (o.is_online OR o.km <= $4)
  AND (u.chains < 3 OR o.final_cents >= u.cents * 0.25)
ORDER BY o.final_cents, o.km
LIMIT 50
```

### ¿Cuál me conviene? Para lo que se consume

Compara por kilo, litro o unidad. `$1`: categoría. `$2` y `$3`: latitud y longitud. `$4`: kilómetros a la redonda.

```sql
WITH nearby AS MATERIALIZED (
  SELECT id FROM stores
  WHERE is_online
    OR (lat BETWEEN $2 - $4 / 111.0 AND $2 + $4 / 111.0
      AND lng BETWEEN $3 - $4 / (111.0 * cos(radians($2)))
        AND $3 + $4 / (111.0 * cos(radians($2))))
), offers AS MATERIALIZED (
  SELECT p.id, p.name, p.image_url, p.category_is_estimated, p.content_amount,
    p.content_unit, r.final_cents, r.group_id
  FROM products p
  JOIN current_prices r ON r.product_id = p.id
  WHERE p.category_id = $1 AND p.content_amount IS NOT NULL
), usual AS (
  SELECT id, percentile_cont(0.5) WITHIN GROUP (ORDER BY final_cents) AS cents
  FROM offers GROUP BY id
), nearby_groups AS (
  SELECT DISTINCT g.id
  FROM (SELECT DISTINCT group_id FROM offers) o
  JOIN store_groups g ON g.id = o.group_id
  CROSS JOIN unnest(g.store_ids) AS store (id)
  JOIN nearby n ON n.id = store.id
), best AS (
  SELECT DISTINCT ON (o.id) o.*
  FROM offers o
  JOIN usual u ON u.id = o.id AND o.final_cents >= u.cents * 0.25
  JOIN nearby_groups g ON g.id = o.group_id
  ORDER BY o.id, o.final_cents
), compared AS (
  SELECT id, name, image_url, category_is_estimated, final_cents AS cents,
    content_amount, content_unit,
    round(final_cents / content_amount
      * CASE WHEN content_unit IN ('ml', 'g') THEN 1000 ELSE 1 END) AS cents_per_unit
  FROM best
), normal AS (
  SELECT content_unit AS unit,
    percentile_cont(0.5) WITHIN GROUP (ORDER BY cents_per_unit) AS cents
  FROM compared WHERE NOT category_is_estimated GROUP BY content_unit
)
SELECT c.*
FROM compared c LEFT JOIN normal n ON n.unit = c.content_unit
WHERE NOT c.category_is_estimated OR c.cents_per_unit >= n.cents * 0.25
ORDER BY count(*) OVER (PARTITION BY c.content_unit) DESC, c.cents_per_unit
LIMIT 50
```

### ¿Cuál me conviene? Para lo que dura

Compara por año de uso. `$1`: categoría.

```sql
WITH best AS (
  SELECT p.id AS product_id, p.category_is_estimated, min(r.final_cents) AS cents
  FROM products p JOIN current_prices r ON r.product_id = p.id
  WHERE p.category_id = $1
  GROUP BY p.id
), normal AS (
  SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY cents) AS cents
  FROM best WHERE NOT category_is_estimated
), typical AS (
  SELECT avg(years) AS years, string_agg(s.name, ' + ' ORDER BY s.name) AS sources
  FROM lifespans l JOIN sources s ON s.id = l.source_id
  WHERE l.category_id = $1 AND l.brand_id IS NULL
), by_brand AS (
  SELECT brand_id, avg(years) AS years, string_agg(s.name, ' + ') AS sources
  FROM lifespans l JOIN sources s ON s.id = l.source_id
  WHERE l.category_id = $1 AND l.brand_id IS NOT NULL
  GROUP BY brand_id
), scores AS (
  SELECT brand_id, round(avg(score), 1) AS score
  FROM durability_scores
  WHERE category_id = $1
  GROUP BY brand_id
)
SELECT p.id, p.name, b.name AS brand, best.category_is_estimated, best.cents,
  round(COALESCE(bb.years, t.years), 1) AS years,
  bb.years IS NOT NULL AS is_brand_data,
  COALESCE(bb.sources, t.sources) AS sources,
  round(best.cents / COALESCE(bb.years, t.years)) AS cents_per_year,
  sc.score AS durability_score
FROM best
JOIN products p ON p.id = best.product_id
LEFT JOIN brands b ON b.id = p.brand_id
CROSS JOIN normal n
CROSS JOIN typical t
LEFT JOIN by_brand bb ON bb.brand_id = p.brand_id
LEFT JOIN scores sc ON sc.brand_id = p.brand_id
WHERE NOT best.category_is_estimated OR best.cents >= n.cents * 0.25
ORDER BY cents_per_year
LIMIT 50
```

### Promos de hoy en una cadena

`$1`: cadena. `$2`: fecha.

Hay promos sin cadena: valen en "comercios adheridos", sin decir cuáles. No salen en esta consulta; si se muestran, tiene que ser aparte y con esa aclaración.

```sql
SELECT p.id, p.title, p.percent_off, p.installments, p.interest_free,
  p.cap_cents, p.cap_period, p.min_cents, p.channel, p.url,
  array_agg(DISTINCT m.issuer) FILTER (WHERE m.id IS NOT NULL) AS issuers
FROM promotions p
JOIN promotion_chains pc ON pc.promotion_id = p.id
LEFT JOIN promotion_payment_methods pm ON pm.promotion_id = p.id
LEFT JOIN payment_methods m ON m.id = pm.payment_method_id
WHERE pc.chain_id = $1
  AND extract(isodow FROM $2::date) = ANY (p.weekdays)
  AND (p.valid_from IS NULL OR p.valid_from <= $2::date)
  AND (p.valid_to IS NULL OR p.valid_to >= $2::date)
GROUP BY p.id
ORDER BY p.percent_off DESC NULLS LAST, p.installments DESC NULLS LAST
```

### Cuánto se arregla

`$1`: categoría.

```sql
SELECT f.fault, sum(f.cases) AS cases,
  round(100.0 * sum(f.repaired) / sum(f.cases)) AS repaired_percent
FROM failures f
WHERE f.category_id = $1 AND f.brand_id IS NULL
GROUP BY f.fault
ORDER BY cases DESC
LIMIT 10
```

## Cómo se mantiene al día

Casi todo corre solo en GitHub. Si algo falla, GitHub manda un mail y los datos que ya estaban quedan como estaban.

| Pipeline | Cuándo | Qué hace |
| --- | --- | --- |
| [Actualizar precios](../.github/workflows/actualizar-precios.yml) | Todos los días, 17:40 | SEPA, tiendas online, Cuenta DNI y categorías estimadas |
| [Revisar vida útil](../.github/workflows/revisar-vida-util.yml) | Cada tres meses | Carga la última edición de reparaciones y de puntajes de durabilidad, y anota en un issue los estudios nuevos que encuentra |
| [Monitor de la base](../.github/workflows/base-de-datos.yml) | Cuatro veces por día | Evita que Supabase la pause. Avisa si no responde, si se está llenando o si una fuente dejó de actualizarse |
| Copia de la base | Todas las noches | Corre en un repositorio privado, porque las copias tienen datos de usuarios |

**Frávega y MODO no aceptan pedidos desde los servidores de GitHub.** Se cargan desde una computadora, con una tarea programada de Windows que corre todos los días a las 13. Si a esa hora está apagada, corre al prenderla. Son estos dos comandos:

```bash
npm run import:online -- --solo "Frávega"
npm run import:modo
```

**Casi la mitad de los productos no está en ninguna tienda online**, así que nadie dice su categoría. `estimate:categories` la deduce del nombre y la marca, comparando con los que ya están clasificados. Si no está claro, queda vacía. Se calcula de nuevo todos los días, y cuando una tienda empieza a vender el producto, vale la de la tienda. Medido con 6.698 productos de categoría conocida: acierta el 90%.

Los estudios de vida útil no se cargan solos: hay que leerlos para saber si el dato sirve y de qué país es. Los que ya se miraron están en `REVIEWED`, en `new-studies.ts`, para que no se avisen de nuevo.

El plan gratis de Supabase deja bajar 5 GB por mes. Por eso los precios se comparan adentro de la base y solo se trae lo que cambió.

## Cargar datos a mano

Desde `backend`, con `DATABASE_URL` en el `.env`. Se pueden repetir: no duplican nada. Este es el orden:

| Comando | Qué trae | De dónde |
| --- | --- | --- |
| `npm run migration:run` | Crea las tablas | |
| `npm run import:sepa` | Precios por sucursal, el último día publicado | [SEPA](https://datos.produccion.gob.ar/dataset/sepa-precios) |
| `npm run import:lifespan` | Vida útil y arreglos | PROMPT, ONU, HOP, encuesta de Perú, índice de durabilidad de Francia, Open Repair |
| `npm run import:online` | Tiendas online: precio, foto y categoría | 12 tiendas |
| `npm run import:modo` | Promos de bancos y billeteras | MODO |
| `npm run import:cuenta-dni` | Promos de Cuenta DNI | Banco Provincia |
| `npm run estimate:categories` | Deduce la categoría de los productos que ninguna tienda clasificó | Los nombres ya cargados |
| `npm run find:studies` | Muestra estudios nuevos sobre vida útil. No carga nada | OpenAlex, Zenodo, Unión Europea |
| `npm run db:check` | Dice si la base está bien, cuánto ocupa y si hay datos viejos | |

`import:sepa` e `import:lifespan` también aceptan un archivo ya bajado: `npm run import:sepa -- archivo.zip`.
