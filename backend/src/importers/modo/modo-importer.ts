// src/importers/modo/modo-importer.ts
import type { DataSource } from 'typeorm';
import { fetchText, inParallel } from '../shared/http';
import { type PromoResult, savePromos } from '../shared/promos';
import { MODO_PROMOS, parsePromoPage } from './modo-page';
import { isWorthReading } from './modo-slugs';

const PAGES_AT_ONCE = 4;

export async function importModo(db: DataSource): Promise<PromoResult> {
  const slugs = await findSlugs(new Date());
  const promos = await inParallel(slugs, PAGES_AT_ONCE, async (slug) => {
    const html = await fetchText(`${MODO_PROMOS}/${slug}`);
    return html === null ? null : parsePromoPage(html);
  });
  return savePromos(
    db,
    { name: 'MODO', url: MODO_PROMOS },
    promos.filter((promo) => promo !== null),
    new Date().toISOString().slice(0, 10),
  );
}

// Las destacadas de la portada más las de nuestras cadenas
async function findSlugs(today: Date): Promise<string[]> {
  const [sitemap, home] = await Promise.all([
    fetchText('https://www.modo.com.ar/sitemap.xml'),
    fetchText(MODO_PROMOS),
  ]);
  const slugs = (text: string | null) =>
    [...(text ?? '').matchAll(/\/promos\/([\w-]+)/g)].map(([, slug]) => slug);
  const found = slugs(sitemap).filter((slug) => isWorthReading(slug, today));
  if (found.length === 0) throw new Error('MODO no devolvió ninguna promo');
  return [...new Set([...slugs(home), ...found])];
}
