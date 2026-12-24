import type { ProductResult } from '@/api/types';
import { findDrops } from '../alerts';

const product = (id: string, cents: number): ProductResult => ({
  id,
  cents,
  name: `Producto ${id}`,
  brand: null,
  imageUrl: null,
  places: 1,
});

it('avisa de lo que bajó desde que se guardó, primero lo que más bajó', () => {
  const saved = [
    product('1', 1000),
    product('2', 1000),
    product('3', 1000),
    product('4', 1000),
    product('5', 1000),
  ];
  const today = [
    product('1', 900),
    product('2', 600),
    // Subió
    product('3', 1500),
    // Una diferencia que no cambia nada
    product('4', 990),
    // El 5 hoy no lo vende nadie
  ];
  expect(
    findDrops(saved, today).map(({ id, percent, wasCents }) => [
      id,
      percent,
      wasCents,
    ]),
  ).toEqual([
    ['2', 40, 1000],
    ['1', 10, 1000],
  ]);
});
