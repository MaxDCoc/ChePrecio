import type { ComparedConsumable, ComparedDurable } from '@/api/types';
import { judge } from '../verdict';

const yerba = {
  id: '1',
  usualCents: 430_000,
  category: {
    id: 7,
    name: 'Yerba',
    kind: 'consumable' as const,
    isEstimated: false,
  },
};

const consumable = (
  id: string,
  cents: number,
  contentAmount: number,
): ComparedConsumable => ({
  id,
  name: `YERBA ${id}`,
  brand: null,
  imageUrl: null,
  cents,
  categoryIsEstimated: false,
  rank: 1,
  contentAmount,
  centsPerUnit: (cents * 1000) / contentAmount,
  chain: 'Día',
});

const yerbas = (typicalCents: number, ...items: ComparedConsumable[]) => ({
  kind: 'consumable' as const,
  category: { id: 7, name: 'Yerba' },
  total: items.length,
  typicalCents,
  unit: 'kg' as const,
  items,
});

const durable = (
  id: string,
  cents: number,
  years: number | null,
  isBrandData = true,
): ComparedDurable => ({
  id,
  name: `Heladera ${id}`,
  brand: null,
  imageUrl: null,
  cents,
  chain: 'Vea',
  categoryIsEstimated: false,
  rank: 1,
  years,
  isBrandData,
  isEstimate: false,
  isReference: false,
  sources: null,
  centsPerYear: years && cents / years,
  durabilityScore: null,
  repairAge: null,
});

const fridges = (typicalCents: number, ...items: ComparedDurable[]) => ({
  kind: 'durable' as const,
  category: { id: 9, name: 'Heladeras' },
  total: items.length,
  typicalCents,
  sizes: [],
  size: null,
  items,
  repairs: [],
});

const fridge = {
  id: '1',
  usualCents: 50_000_000,
  category: {
    id: 9,
    name: 'Heladeras',
    kind: 'durable' as const,
    isEstimated: false,
  },
};

describe('judge', () => {
  it('conviene si sale menos por kilo que lo normal', () => {
    const verdict = judge(
      yerba,
      400_000,
      yerbas(1_000_000, consumable('1', 400_000, 500)),
    );
    expect(verdict).toMatchObject({
      level: 'good',
      title: 'Te conviene',
      equation: {
        price: '$\u00a04.000',
        divider: { label: 'Trae', value: '500 g' },
        result: '$\u00a08.000',
        per: 'por kilo',
      },
      typical: '$\u00a010.000 por kilo',
      alternative: null,
    });
    expect(verdict?.reasons[0].text).toBe(
      'Cuesta 20% menos por kilo que los parecidos',
    );
  });

  it('hace la cuenta con el precio que se va a pagar', () => {
    // Lo más barato del país son $4.000, pero cerca está a $6.000
    const verdict = judge(
      yerba,
      600_000,
      yerbas(1_000_000, consumable('1', 400_000, 500)),
    );
    expect(verdict?.equation?.result).toBe('$\u00a012.000');
    expect(verdict?.level).toBe('bad');
  });

  it('muestra una opción mejor solo si la diferencia vale la pena', () => {
    const with2nd = (cents: number) =>
      judge(
        yerba,
        400_000,
        yerbas(
          800_000,
          consumable('2', cents, 1000),
          consumable('1', 400_000, 500),
        ),
      );
    expect(with2nd(600_000)?.alternative).toMatchObject({
      id: '2',
      title: 'Te conviene más este: 25% menos por kilo',
    });
    expect(with2nd(780_000)?.alternative).toBeNull();
  });

  it('junta el precio y la duración en una sola cuenta', () => {
    const verdict = judge(
      fridge,
      48_000_000,
      fridges(6_000_000, durable('1', 48_000_000, 12)),
    );
    expect(verdict).toMatchObject({
      level: 'good',
      equation: {
        price: '$\u00a0480.000',
        divider: { label: 'Dura', value: '12 años' },
        result: '$\u00a040.000',
        per: 'por año',
      },
    });
  });

  it('dice cuánto más sale, aunque siga estando bien', () => {
    const at = (years: number) =>
      judge(
        fridge,
        50_000_000,
        fridges(5_000_000, durable('1', 50_000_000, years)),
      );
    // $ 60.000 por año contra $ 50.000
    expect(at(8.3)).toMatchObject({
      title: 'Está bien',
      summary: 'Sale algo más que lo normal por lo que dura.',
      reasons: [
        { text: 'Cuesta 20% más por año que los parecidos' },
        { text: 'Está al precio que se cobra en casi todos lados' },
      ],
    });
    expect(at(9.8)?.reasons[0].text).toBe(
      'Cuesta por año casi lo mismo que los parecidos',
    );
  });

  it('solo recomienda algo de un nivel parecido', () => {
    const other = (cents: number, years: number, isBrandData: boolean) =>
      judge(
        fridge,
        60_000_000,
        fridges(
          6_000_000,
          durable('2', 14_000_000, 10),
          durable('3', cents, years, isBrandData),
          durable('1', 60_000_000, 10, isBrandData),
        ),
      )?.alternative;
    // La 2 sale la cuarta parte: es otra clase de heladera
    expect(other(40_000_000, 10, true)).toMatchObject({
      id: '3',
      title: 'Te conviene más este: 33% menos por año',
    });
    // Sin datos de las marcas, lo único que se sabe es que sale menos
    expect(other(40_000_000, 10, false)?.title).toBe(
      'Hay uno parecido por 33% menos',
    );
    expect(other(58_000_000, 10, true)).toBeNull();
  });

  it('avisa si está barato pero dura poco', () => {
    const verdict = judge(
      fridge,
      40_000_000,
      fridges(5_000_000, durable('1', 40_000_000, 4)),
    );
    expect(verdict).toMatchObject({
      level: 'bad',
      title: 'Hay mejores opciones',
      summary: 'Está a buen precio, pero por lo que dura terminás pagando más.',
    });
    expect(verdict?.reasons.map((reason) => reason.level)).toEqual([
      'bad',
      'good',
    ]);
  });

  it('sin datos de la marca no dice que conviene, solo si es barato', () => {
    const at = (typicalCents: number) =>
      judge(
        fridge,
        50_000_000,
        fridges(typicalCents, durable('1', 50_000_000, 10, false)),
      );
    expect(at(8_000_000)).toMatchObject({
      level: 'good',
      title: 'Es de los baratos',
    });
    expect(at(3_000_000)).toMatchObject({
      level: 'fair',
      title: 'Es de los caros',
    });
    expect(at(8_000_000)?.reasons.at(-1)?.text).toMatch(
      /No sabemos cuánto dura/,
    );
  });

  it('cuenta a qué edad piden arreglarlo, sin cambiar la respuesta', () => {
    const at = (repairAge: ComparedDurable['repairAge']) =>
      judge(
        fridge,
        48_000_000,
        fridges(4_000_000, { ...durable('1', 48_000_000, 12), repairAge }),
      );
    const verdict = at({ years: 8.4, cases: 61 });
    const extra = verdict?.reasons.filter((r) => /YoReparo/.test(r.text));
    expect(extra).toHaveLength(1);
    expect(extra?.[0]).toMatchObject({ level: 'info' });
    expect(extra?.[0].text).toMatch(/a los 8 años en promedio \(61 casos\)/);
    const plain = at(null);
    expect({ ...verdict, reasons: null }).toEqual({ ...plain, reasons: null });
    expect(plain?.reasons).toHaveLength((verdict?.reasons.length ?? 0) - 1);
  });

  it('recomienda el primero con datos de su marca, no el más barato', () => {
    const verdict = judge(
      fridge,
      60_000_000,
      fridges(
        6_000_000,
        durable('2', 31_000_000, 10, false),
        durable('3', 40_000_000, 10),
        durable('1', 60_000_000, 10),
      ),
    );
    expect(verdict?.alternative).toMatchObject({
      id: '3',
      title: 'Te conviene más este: 33% menos por año',
    });
  });

  it('avisa cuando los años de la marca son una estimación', () => {
    const item = { ...durable('1', 48_000_000, 12), isEstimate: true };
    const verdict = judge(fridge, 48_000_000, fridges(6_000_000, item));
    expect(verdict?.equation?.divider.label).toBe('Dura unos');
    expect(verdict?.reasons.at(-1)?.text).toMatch(/estimación/);
  });

  it('con los años de una tabla muestra la cuenta y juzga solo el precio', () => {
    const item = { ...durable('1', 48_000_000, 10, false), isReference: true };
    const verdict = judge(
      { ...fridge, usualCents: 48_000_000 },
      48_000_000,
      fridges(1_000_000, item, {
        ...durable('2', 30_000_000, 10, false),
        isReference: true,
      }),
    );
    expect(verdict).toMatchObject({
      title: 'Precio normal',
      summary: 'Es lo que se cobra en casi todos lados.',
      equation: { divider: { label: 'Dura unos' } },
      alternative: null,
    });
    expect(verdict?.reasons.map(({ text }) => text).join()).toMatch(
      /estimación para este tipo de producto/,
    );
  });

  it('una buena opción cobrada de más no es una buena compra', () => {
    const verdict = judge(
      fridge,
      60_000_000,
      fridges(6_000_000, durable('1', 48_000_000, 12)),
    );
    expect(verdict).toMatchObject({
      level: 'fair',
      title: 'Buena opción, mal precio',
    });
  });

  it('si no sabe cuánto dura, responde solo por el precio', () => {
    const verdict = judge(
      fridge,
      50_000_000,
      fridges(30_000_000, durable('1', 50_000_000, null)),
    );
    expect(verdict).toMatchObject({
      level: 'fair',
      title: 'Precio normal',
      equation: null,
      position: 0.5,
    });
    expect(verdict?.reasons.at(-1)?.text).toMatch(/no sabemos cuánto dura/);
  });

  it('sin categoría, compara con el precio de siempre', () => {
    const medicine = { ...yerba, category: null };
    expect(judge(medicine, 300_000)?.title).toBe('Buen precio');
    expect(judge(medicine, 430_000)?.title).toBe('Precio normal');
    expect(judge(medicine, 600_000)?.title).toBe('Está caro');
  });

  it('sin datos no opina', () => {
    expect(
      judge({ id: '1', usualCents: null, category: null }, 100_000),
    ).toBeNull();
  });

  it('el dibujo nunca se sale de los bordes', () => {
    const at = (cents: number) =>
      judge({ ...yerba, category: null }, cents)?.position;
    expect(at(100_000)).toBe(0);
    expect(at(430_000)).toBe(0.5);
    expect(at(4_300_000)).toBe(1);
  });
});
