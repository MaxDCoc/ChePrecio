// src/importers/shared/products.ts
import { brandKey, cleanBrand } from './brand';
import type { Content } from './content';
import { type Database, select, sendRows } from './database';

export interface IncomingProduct {
  code: string;
  // Vacío = código universal. Si no, las cadenas donde vale ese código.
  chainIds: number[];
  name: string;
  // Solo el SEPA: su nombre se guarda aparte cuando no es el que se muestra
  sepaName?: string;
  brand: string;
  content: Content | null;
}

// Devuelve el id de cada marca según su clave
export async function saveBrands(
  db: Database,
  names: Iterable<string>,
): Promise<Map<string, number>> {
  const byKey = new Map<string, string>();
  for (const raw of names) {
    const name = cleanBrand(raw);
    if (name && !byKey.has(brandKey(name))) byKey.set(brandKey(name), name);
  }
  await sendRows(
    db,
    [...byKey],
    // "PHILIPS" pasa a "Philips" si alguien lo escribe así. Las siglas quedan.
    `INSERT INTO brands (key, name) SELECT * FROM unnest($1::text[], $2::text[])
     ON CONFLICT (key) DO UPDATE SET name = excluded.name
     WHERE brands.name = upper(brands.name)
       AND excluded.name <> upper(excluded.name) AND length(excluded.name) > 4`,
    (row) => row,
  );
  const saved = await select<{ id: number; key: string }>(
    db,
    'SELECT id, key FROM brands WHERE key = ANY ($1)',
    [[...byKey.keys()]],
  );
  return new Map(saved.map(({ id, key }) => [key, id]));
}

// Clave de un código: el universal no lleva cadena
function codeKey(code: string, chainId: number | null): string {
  return `${code}/${chainId ?? ''}`;
}

async function findCodes(
  db: Database,
  products: IncomingProduct[],
): Promise<Map<string, string>> {
  const found = await select<{
    code: string;
    chain_id: number | null;
    product_id: string;
  }>(
    db,
    `SELECT code, chain_id, product_id FROM product_codes
     WHERE code = ANY ($1) AND (chain_id IS NULL OR chain_id = ANY ($2))`,
    [
      products.map((product) => product.code),
      [...new Set(products.flatMap((product) => product.chainIds))],
    ],
  );
  return new Map(
    found.map((row) => [codeKey(row.code, row.chain_id), row.product_id]),
  );
}

// Guarda los productos que no estaban y devuelve el id de cada uno, en el
// mismo orden. Si ya existía, solo completa la marca, el contenido o el nombre
// del SEPA que falte: el nombre queda como lo cargó la primera fuente.
export async function saveProducts(
  db: Database,
  products: IncomingProduct[],
): Promise<string[]> {
  const brands = await saveBrands(
    db,
    products.map((product) => product.brand),
  );
  const brandOf = (product: IncomingProduct) =>
    brands.get(brandKey(product.brand)) ?? null;

  const known = await findCodes(db, products);
  const keysOf = (product: IncomingProduct) =>
    product.chainIds.length === 0
      ? [codeKey(product.code, null)]
      : product.chainIds.map((id) => codeKey(product.code, id));

  const ids = products.map((product) =>
    keysOf(product)
      .map((key) => known.get(key))
      .find((id) => id !== undefined),
  );

  const added = products.flatMap((product, i) =>
    ids[i] === undefined ? [{ product, i }] : [],
  );
  const newIds = await select<{ id: string }>(
    db,
    `SELECT nextval(pg_get_serial_sequence('products', 'id')) AS id
     FROM generate_series(1, $1)`,
    [added.length],
  );
  added.forEach(({ i }, n) => (ids[i] = newIds[n].id));
  const finalIds = ids as string[];

  await sendRows(
    db,
    added,
    `INSERT INTO products (id, name, brand_id, content_amount, content_unit)
     OVERRIDING SYSTEM VALUE
     SELECT * FROM unnest($1::bigint[], $2::text[], $3::int[], $4::numeric[], $5::text[])`,
    ({ product, i }) => [
      finalIds[i],
      product.name,
      brandOf(product),
      product.content?.amount ?? null,
      product.content?.unit ?? null,
    ],
  );
  await sendRows(
    db,
    products.map((product, i) => ({ product, id: finalIds[i] })),
    `UPDATE products p
     SET brand_id = COALESCE(p.brand_id, n.brand_id),
         content_amount = COALESCE(p.content_amount, n.amount),
         content_unit = COALESCE(p.content_unit, n.unit),
         sepa_name = COALESCE(p.sepa_name, NULLIF(n.sepa_name, p.name)),
         updated_at = now()
     FROM unnest($1::bigint[], $2::int[], $3::numeric[], $4::text[], $5::text[])
       AS n (id, brand_id, amount, unit, sepa_name)
     WHERE p.id = n.id
       AND ((p.brand_id IS NULL AND n.brand_id IS NOT NULL)
         OR (p.content_amount IS NULL AND n.amount IS NOT NULL)
         OR (p.sepa_name IS NULL AND n.sepa_name <> p.name))`,
    ({ product, id }) => [
      id,
      brandOf(product),
      product.content?.amount ?? null,
      product.content?.unit ?? null,
      product.sepaName ?? null,
    ],
  );
  await sendRows(
    db,
    products.flatMap((product, i) => {
      const chainIds: (number | null)[] =
        product.chainIds.length > 0 ? product.chainIds : [null];
      return chainIds.map((chainId) => ({
        code: product.code,
        chainId,
        id: finalIds[i],
      }));
    }),
    `INSERT INTO product_codes (code, chain_id, product_id)
     SELECT * FROM unnest($1::text[], $2::int[], $3::bigint[])
     ON CONFLICT DO NOTHING`,
    (row) => [row.code, row.chainId, row.id],
  );
  return finalIds;
}
