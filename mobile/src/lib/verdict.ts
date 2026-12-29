import type { Comparison, ProductDetail } from '@/api/types';
import {
  formatContent,
  formatMoney,
  formatYears,
  tidy,
  unitName,
} from './format';

export type Level = 'good' | 'fair' | 'bad';

export interface Reason {
  level: Level | 'info';
  text: string;
}

export interface Alternative {
  id: string;
  name: string;
  imageUrl: string | null;
  cents: number;
  // "Te conviene más este: 20% menos por kilo"
  title: string;
}

export interface Verdict {
  level: Level;
  title: string;
  summary: string;
  // La cuenta que une el precio con lo que trae o lo que dura
  equation: {
    price: string;
    divider: { label: string; value: string };
    result: string;
    per: string;
  } | null;
  // Dónde cae entre barato (0) y caro (1)
  position: number;
  // Dónde termina lo barato y dónde empieza lo caro, en ese mismo dibujo
  bounds: [number, number];
  // Qué es "lo normal" en ese dibujo
  typical: string | null;
  reasons: Reason[];
  alternative: Alternative | null;
}

// Hasta 10 % menos que lo normal es normal, y hacia arriba se perdona más:
// adentro de una categoría hay calidades distintas
const GOOD = 0.9;
const BAD = 1.25;
// Desde acá ya se nota: no es "casi lo mismo"
const NOTICEABLE = 1.1;
// Contra el mismo producto en otros lugares no hay calidades: se perdona menos
const CHEAP = 0.9;
const EXPENSIVE = 1.15;

// Lo que sale menos de la mitad no es una opción mejor: es otra clase de cosa
const SIMILAR = 0.5;

const levelOf = (ratio: number, good: number, bad: number): Level =>
  ratio <= good ? 'good' : ratio >= bad ? 'bad' : 'fair';

const percent = (ratio: number) => `${Math.round(Math.abs(1 - ratio) * 100)}%`;

// La mitad de lo normal, a la izquierda de todo; el doble, a la derecha
const positionOf = (ratio: number) =>
  Math.min(1, Math.max(0, (Math.log2(ratio) + 1) / 2));

const UNITS = { kg: 'g', l: 'ml', unit: 'unit', m: 'm' } as const;

interface Cost {
  cents: number;
  typicalCents: number;
  // "por kilo", "por año"
  per: string;
  divider: { label: string; value: string };
  alternative: Alternative | null;
  isDurable: boolean;
  // ¿Sabemos cuánto dura esta marca? Si no, solo se puede hablar del precio
  isBrandData: boolean;
  isEstimate: boolean;
  // Los años son de una tabla por tipo de producto, no de un estudio
  isReference: boolean;
}

// Lo que cuesta usarlo: por kilo, por litro o por año. Se calcula con el precio
// que la persona va a pagar, así la cuenta cierra con lo que ve al lado.
function costOf(
  comparison: Comparison | undefined,
  productId: string,
  cents: number,
): Cost | null {
  if (!comparison?.typicalCents) return null;
  const { typicalCents } = comparison;

  if (comparison.kind === 'consumable') {
    const { unit, items } = comparison;
    const current = items.find((item) => item.id === productId);
    if (!current || !unit) return null;
    const cost = (current.centsPerUnit * cents) / current.cents;
    const [best] = items;
    return {
      cents: cost,
      typicalCents,
      per: unitName(unit),
      divider: {
        label: 'Trae',
        value: formatContent(current.contentAmount, UNITS[unit]),
      },
      alternative: alternativeTo(
        cost,
        best && { ...best, cost: best.centsPerUnit },
        productId,
        (off) => `Te conviene más este: ${off} menos ${unitName(unit)}`,
      ),
      isDurable: false,
      isBrandData: true,
      isEstimate: false,
      isReference: false,
    };
  }

  const current = comparison.items.find((item) => item.id === productId);
  if (!current?.years) return null;
  const cost = cents / current.years;
  const similar = comparison.items.filter(
    (item) => item.centsPerYear !== null && item.cents >= cents * SIMILAR,
  );
  const suggest = (
    best: (typeof similar)[number] | undefined,
    describe: (off: string) => string,
  ) =>
    alternativeTo(
      cost,
      best && { ...best, cost: best.centsPerYear ?? 0 },
      productId,
      describe,
    );
  return {
    cents: cost,
    typicalCents,
    per: 'por año',
    divider: {
      label: current.isBrandData && !current.isEstimate ? 'Dura' : 'Dura unos',
      value: formatYears(current.years),
    },
    // Solo se recomienda una marca de la que se sabe cuánto dura
    alternative:
      suggest(
        similar.find((item) => item.isBrandData),
        (off) => `Te conviene más este: ${off} menos por año`,
      ) ??
      suggest(similar[0], (off) =>
        current.isBrandData
          ? `Hay uno ${off} más barato por año, sin datos de su marca`
          : `Hay uno parecido por ${off} menos`,
      ),
    isDurable: true,
    isBrandData: current.isBrandData,
    isEstimate: current.isEstimate,
    isReference: current.isReference,
  };
}

function alternativeTo(
  cost: number,
  best:
    | {
        id: string;
        name: string;
        imageUrl: string | null;
        cents: number;
        cost: number;
      }
    | undefined,
  productId: string,
  describe: (off: string) => string,
): Alternative | null {
  if (!best || best.id === productId || best.cost <= 0) return null;
  const ratio = best.cost / cost;
  // Por una diferencia chica no vale la pena cambiar
  if (ratio > GOOD) return null;
  return {
    id: best.id,
    name: tidy(best.name),
    imageUrl: best.imageUrl,
    cents: best.cents,
    title: describe(percent(ratio)),
  };
}

export function judge(
  product: Pick<ProductDetail, 'id' | 'usualCents' | 'category'>,
  // El mejor precio al que lo puede comprar
  cents: number,
  comparison?: Comparison,
): Verdict | null {
  const cost = costOf(comparison, product.id, cents);
  // Con los años de una tabla se muestra la cuenta, pero no se juzga: valen lo
  // mismo para una tostadora que para una freidora si están en el mismo grupo
  const judged = cost?.isReference ? null : cost;
  const priceRatio = product.usualCents ? cents / product.usualCents : null;
  if (!judged && priceRatio === null) return null;

  const price =
    priceRatio === null ? 'fair' : levelOf(priceRatio, CHEAP, EXPENSIVE);
  const reasons: Reason[] = [];
  if (judged) {
    const ratio = judged.cents / judged.typicalCents;
    const level = levelOf(ratio, GOOD, BAD);
    reasons.push({
      level,
      text:
        level === 'fair' && ratio < NOTICEABLE
          ? `Cuesta ${judged.per} casi lo mismo que los parecidos`
          : `Cuesta ${percent(ratio)} ${ratio < 1 ? 'menos' : 'más'} ${judged.per} que los parecidos`,
    });
  }
  if (priceRatio !== null) reasons.push(priceReason(priceRatio, price));
  if (cost?.isReference) {
    reasons.push({
      level: 'info',
      text: 'Lo que dura es una estimación para este tipo de producto, igual para todas las marcas',
    });
  }
  if (judged?.isDurable && !judged.isBrandData) {
    reasons.push({
      level: 'info',
      text: 'No sabemos cuánto dura esta marca: usamos lo que duran en promedio',
    });
  }
  if (judged?.isEstimate) {
    reasons.push({
      level: 'info',
      text: 'Lo que dura esta marca es una estimación, por la edad a la que se lleva a arreglar',
    });
  }
  const repairAge = repairAgeOf(comparison, product.id);
  if (repairAge) reasons.push({ level: 'info', text: repairAge });
  if (judged && product.category?.isEstimated) {
    reasons.push({
      level: 'info',
      text: `Lo comparamos con “${product.category.name}”, que dedujimos por el nombre`,
    });
  }
  if (!cost && product.category?.kind === 'durable') {
    reasons.push({
      level: 'info',
      text: 'Todavía no sabemos cuánto dura: miramos solo el precio',
    });
  }

  return {
    ...(judged
      ? answer(
          levelOf(judged.cents / judged.typicalCents, GOOD, BAD),
          price,
          judged,
        )
      : priceAnswer(price)),
    equation: cost && {
      price: formatMoney(cents),
      divider: cost.divider,
      result: formatMoney(Math.round(cost.cents)),
      per: cost.per,
    },
    position: positionOf(
      judged ? judged.cents / judged.typicalCents : (priceRatio ?? 1),
    ),
    bounds: judged
      ? [positionOf(GOOD), positionOf(BAD)]
      : [positionOf(CHEAP), positionOf(EXPENSIVE)],
    typical: judged
      ? `${formatMoney(judged.typicalCents)} ${judged.per}`
      : formatMoney(product.usualCents ?? cents),
    reasons,
    alternative: judged?.alternative ?? null,
  };
}

// Lo que se sabe por los foros. No entra en la cuenta: no es cuánto dura.
function repairAgeOf(
  comparison: Comparison | undefined,
  productId: string,
): string | null {
  if (comparison?.kind !== 'durable') return null;
  const age = comparison.items.find((item) => item.id === productId)?.repairAge;
  if (!age) return null;
  return `En YoReparo, un foro de reparaciones, piden ayuda con esta marca a los ${formatYears(Math.round(age.years))} en promedio (${age.cases} casos). No es lo que dura: muchos se arreglan`;
}

function priceReason(ratio: number, level: Level): Reason {
  if (level === 'fair') {
    return { level, text: 'Está al precio que se cobra en casi todos lados' };
  }
  return {
    level,
    text:
      level === 'good'
        ? `Está ${percent(ratio)} más barato que en otros lugares`
        : `Está ${percent(ratio)} más caro que en otros lugares`,
  };
}

type Answer = Pick<Verdict, 'level' | 'title' | 'summary'>;

// Una sola respuesta para las dos preguntas: si rinde y si está a buen precio
function answer(value: Level, price: Level, cost: Cost): Answer {
  if (!cost.isBrandData) return cheapAnswer(value, price);
  const lasts = cost.isDurable ? 'por lo que dura' : 'por lo que trae';
  if (value === 'bad') {
    return {
      level: 'bad',
      title: 'Hay mejores opciones',
      summary:
        price === 'good'
          ? `Está a buen precio, pero ${lasts} terminás pagando más.`
          : `Sale caro ${lasts}.`,
    };
  }
  if (price === 'bad') {
    return {
      level: value === 'good' ? 'fair' : 'bad',
      title: value === 'good' ? 'Buena opción, mal precio' : 'Está caro',
      summary:
        value === 'good'
          ? 'Rinde bien, pero cerca tuyo lo cobran de más.'
          : 'Rinde como la mayoría y cerca tuyo lo cobran de más.',
    };
  }
  if (value === 'good') {
    return {
      level: 'good',
      title: 'Te conviene',
      summary:
        price === 'good'
          ? `Está a buen precio y sale barato ${lasts}.`
          : `Sale barato ${lasts}.`,
    };
  }
  const isMore = cost.cents / cost.typicalCents >= NOTICEABLE;
  return {
    level: 'fair',
    title: 'Está bien',
    summary:
      price === 'good'
        ? `Está a buen precio, y ${lasts} sale ${isMore ? 'algo más que' : 'como'} la mayoría.`
        : `Sale ${isMore ? 'algo más que lo normal' : 'lo normal'} ${lasts}.`,
  };
}

// Sin datos de la marca no se sabe si conviene: solo si es barato
function cheapAnswer(value: Level, price: Level): Answer {
  if (price === 'bad') return priceAnswer(price);
  const answers = {
    good: {
      title: 'Es de los baratos',
      summary: 'Sale menos que la mayoría de los parecidos.',
    },
    fair: {
      title: 'Precio normal',
      summary: 'Sale como la mayoría de los parecidos.',
    },
    bad: {
      title: 'Es de los caros',
      summary: 'Sale más que la mayoría, y no sabemos si dura más.',
    },
  };
  // Caro no es malo: puede durar más
  return { level: value === 'bad' ? 'fair' : value, ...answers[value] };
}

const priceAnswer = (price: Level): Answer =>
  ({
    good: {
      level: 'good',
      title: 'Buen precio',
      summary: 'Lo encontramos más barato que lo que se suele cobrar.',
    },
    fair: {
      level: 'fair',
      title: 'Precio normal',
      summary: 'Es lo que se cobra en casi todos lados.',
    },
    bad: {
      level: 'bad',
      title: 'Está caro',
      summary: 'En otros lugares se consigue por menos.',
    },
  })[price] as Answer;
