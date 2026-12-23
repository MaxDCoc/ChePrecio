import { Readable } from 'stream';
import { countRepairs, repairCategory } from './repairs';

const HEADER =
  'id,partner_product_category,product_category,brand,repair_status,event_date,problem';
const read = (rows: string[]) =>
  countRepairs(Readable.from([[HEADER, ...rows].join('\n')]), 2);

describe('reparaciones', () => {
  it('cuenta arreglos por categoría y por marca', async () => {
    const { counts, rowsRead, lastDate } = await read([
      '1,x,Vacuum,Philips,Fixed,2026-01-02,"con, coma"',
      '2,x,Vacuum,Phillips,End of life,2026-03-04,',
      '3,x,Vacuum,Unknown,Fixed,2025-01-01,',
      // Sin resultado conocido: no cuenta
      '4,x,Vacuum,Philips,Unknown,2025-01-01,',
      // Una sola: no alcanza para hablar de la marca
      '5,x,Vacuum,Miele,Repairable,2025-01-01,',
    ]);
    expect(counts).toEqual([
      { category: 'Aspiradora', brand: null, cases: 4, repaired: 2 },
      { category: 'Aspiradora', brand: 'Philips', cases: 2, repaired: 1 },
    ]);
    expect(rowsRead).toBe(5);
    expect(lastDate).toBe('2026-03-04');
  });

  it('acepta cualquier nombre de marca', async () => {
    const { counts } = await read([
      '1,x,Kettle,Constructor,Fixed,2026-01-02,',
      '2,x,Kettle,constructor,Fixed,2026-01-02,',
    ]);
    expect(counts[1]).toMatchObject({ brand: 'Constructor', cases: 2 });
  });

  it.each([
    ['Large home electrical', 'Haushaltsgeräte ~ Mikrowelle', 'Microondas'],
    ['Large home electrical', 'four micro ondes', 'Microondas'],
    ['Large home electrical', 'Washing machine', 'Lavarropas'],
    ['Large home electrical', 'Fridge', 'Heladera'],
    ['Large home electrical', 'Electric lawnmower', null],
    ['Kettle', '', 'Pava eléctrica'],
    ['Watch/clock', '', null],
  ])('%s / %s → %s', (category, detail, expected) => {
    expect(repairCategory(category, detail)).toBe(expected);
  });
});
