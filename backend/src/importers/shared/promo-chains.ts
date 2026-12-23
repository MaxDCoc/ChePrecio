// src/importers/shared/promo-chains.ts

// Cómo nombran las promos a cada cadena → cómo la llamamos nosotros
const CHAINS: [RegExp, string[]][] = [
  [/an[oó]nima/i, ['La Anónima']],
  [/\bvea\b/i, ['Vea']],
  [/\bdisco\b/i, ['Disco']],
  [/^jumbo\b/i, ['Jumbo']],
  [/cooperativa ?obrera|super ?coop/i, ['Cooperativa Obrera']],
  [/^(super(mercados?)? )?d[ií]a$/i, ['Día']],
  [/grupo farmacity/i, ['Farmacity', 'Simplicity']],
  [/farmacity/i, ['Farmacity']],
  [/simplicity/i, ['Simplicity']],
  [/chango\s?m[aá]s/i, ['Changomas', 'SuperChangomas', 'HiperChangomas']],
  [/(\b|supermercado)coto\b/i, ['Coto']],
  [/fr[aá]vega/i, ['Frávega']],
  [/\bnaldo\b/i, ['Naldo']],
  [/\bon ?city\b/i, ['On City']],
];

const CARREFOUR: [RegExp, string][] = [
  [/hiper/i, 'Carrefour Hipermercado'],
  [/market/i, 'Carrefour Market'],
  [/express/i, 'Carrefour Express'],
  [/maxi/i, 'Carrefour Maxi'],
];

// Promos que valen en muchos comercios, sin decir cuáles
const ANY_STORE =
  /adherid|^supermercados?( mayoristas?)?$|supermercados que acepten/i;

export function findPromoChains(merchant: string): string[] {
  const names = CHAINS.flatMap(([pattern, chains]) =>
    pattern.test(merchant) ? chains : [],
  );
  if (/carrefour/i.test(merchant)) {
    const formats = CARREFOUR.filter(([pattern]) => pattern.test(merchant));
    names.push(
      ...(formats.length > 0 ? formats : CARREFOUR).map(([, name]) => name),
    );
  }
  return [...new Set(names)];
}

export function isForAnyStore(merchant: string): boolean {
  return ANY_STORE.test(merchant);
}
