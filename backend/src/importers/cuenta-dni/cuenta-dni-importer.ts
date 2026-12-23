// src/importers/cuenta-dni/cuenta-dni-importer.ts
import type { DataSource } from 'typeorm';
import { fetchText, inParallel } from '../shared/http';
import { type PromoResult, savePromos } from '../shared/promos';
import {
  BENEFITS_PAGE,
  CUENTA_DNI,
  type RawBenefit,
  readBenefit,
} from './benefit';

const DETAIL =
  'https://www.bancoprovincia.com.ar/cuentadni/Home/GetBeneficioData2?idBeneficio=';

export async function importCuentaDni(db: DataSource): Promise<PromoResult> {
  const page = await fetchText(BENEFITS_PAGE);
  const ids = findBenefitIds(page ?? '');
  if (ids.length === 0) throw new Error('Cuenta DNI no mostró beneficios');
  const promos = await inParallel(ids, 2, async (id) => {
    const text = await fetchText(DETAIL + id);
    const { Entity } = JSON.parse(text ?? '{}') as { Entity?: RawBenefit };
    return Entity ? readBenefit(Entity) : null;
  });
  return savePromos(
    db,
    { name: CUENTA_DNI, url: BENEFITS_PAGE },
    promos.filter((promo) => promo !== null),
    new Date().toISOString().slice(0, 10),
  );
}

// La página muestra los beneficios de hoy: id="changomas-1073"
export function findBenefitIds(html: string): string[] {
  const ids = [...html.matchAll(/callModalCDNI[^>]*\bid="[^"]*-(\d+)"/g)];
  return [...new Set(ids.map(([, id]) => id))];
}
