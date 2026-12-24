// src/importers/shared/audience.ts

const PREMIUM =
  /platinum|black|signature|infinite|\bicon\b|private bank|selecta/gi;
const ANY_LEVEL = /cl[aá]sic|classic|gold|internacional|nacional\b|regional/i;
const EXCEPTIONS = /\b(?:excepto|excluye|no incluye|no v[aá]lid)/i;
const NAMES: Record<string, string> = {
  platinum: 'Platinum',
  black: 'Black',
  signature: 'Signature',
  infinite: 'Infinite',
  icon: 'Icon',
};

interface PromoText {
  title: string;
  terms: string | null;
  percentOff: number | null;
}

// Para quién es la promo, cuando no alcanza con tener la tarjeta. Completa la
// frase "Solo...". Null si es para cualquiera que la tenga.
export function readAudience(promo: PromoText): string | null {
  const terms = (promo.terms ?? '').replace(/\s+/g, ' ');
  if (
    /(?<!si sos )jubilad/i.test(promo.title) ||
    /exclusiva para beneficiarios de anses/i.test(terms)
  ) {
    return 'jubilados';
  }
  if (/cuenta sueldo/i.test(promo.title) || isForSalaries(promo, terms)) {
    return 'si cobrás el sueldo ahí';
  }
  // En minúscula: lo escrito para la gente, no la letra chica
  const [, clients] =
    /[Ee]xclusiv[oa]s?(?: para)? clientes ([^.¿]{3,80})/.exec(terms) ?? [];
  if (clients) return `clientes ${clients.trim()}`;
  return readCardLevel(`${promo.title}. ${terms}`);
}

// La letra chica a veces junta dos promos: "20% con cualquier tarjeta... 30%
// si cobrás el sueldo". Vale la condición que sigue al porcentaje de esta.
function isForSalaries({ percentOff }: PromoText, terms: string): boolean {
  const condition =
    /exclusiv\w+ (?:para )?(?:clientes que depositen su sueldo|cartera payroll)/gi;
  return [...terms.matchAll(condition)].some((found) => {
    const last = [
      ...terms.slice(0, found.index).matchAll(/(\d+(?:[.,]\d+)?)\s?%/g),
    ].at(-1);
    return (
      !last || !percentOff || Number(last[1].replace(',', '.')) === percentOff
    );
  });
}

// "con las tarjetas de crédito Mastercard Black y Visa Signature"
function readCardLevel(text: string): string | null {
  if (/private bank/i.test(text)) return 'clientes Private Bank';
  if (/(?:con macro|servicio macro) selecta/i.test(text)) {
    return 'clientes Selecta';
  }
  const [, cards] = /con (?:tus|las) tarjetas ([^.¿]{0,170})/i.exec(text) ?? [];
  if (!cards || ANY_LEVEL.test(cards)) return null;
  const [included] = cards.split(EXCEPTIONS);
  const levels = [
    ...new Set(
      [...included.matchAll(PREMIUM)].flatMap(
        ([level]) => NAMES[level.toLowerCase()] ?? [],
      ),
    ),
  ];
  const last = levels.pop();
  if (!last) return null;
  const names = levels.length > 0 ? `${levels.join(', ')} o ${last}` : last;
  return `con tarjetas ${names}`;
}
