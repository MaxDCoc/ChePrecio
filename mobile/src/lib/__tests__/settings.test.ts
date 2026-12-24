import {
  fill,
  isAppearance,
  joinFavorites,
  joinItems,
  joinNames,
} from '../settings';

const favorite = (id: string, savedAt: string, targetCents = 0) => ({
  id,
  cents: 100,
  savedAt,
  targetCents: targetCents || null,
});

test('junta sin repetir, primero lo de la cuenta', () => {
  expect(joinNames(['MODO', 'BICA'], ['Naranja X', 'MODO'])).toEqual([
    'Naranja X',
    'MODO',
    'BICA',
  ]);
});

test('de un favorito repetido vale el último que se guardó', () => {
  const joined = joinFavorites(
    [favorite('1', '2026-12-20', 50), favorite('2', '2026-12-24')],
    [favorite('1', '2026-12-10')],
  );
  expect(joined.map(({ id }) => id)).toEqual(['2', '1']);
  expect(joined[1].targetCents).toBe(50);
});

test('la lista no suma dos veces lo mismo', () => {
  expect(
    joinItems([{ id: '1', quantity: 2 }], [{ id: '1', quantity: 3 }]),
  ).toEqual([{ id: '1', quantity: 3 }]);
});

test('pide solo los productos que no conoce y saltea los que ya no están', async () => {
  const load = jest.fn(async () => [{ id: '2', name: 'Yerba' }]);
  const filled = await fill(
    [
      { id: '1', quantity: 1 },
      { id: '2', quantity: 4 },
      { id: '3', quantity: 1 },
    ],
    [{ id: '1', name: 'Leche' }],
    load,
  );
  expect(load).toHaveBeenCalledWith(['2', '3']);
  expect(filled).toEqual([
    { id: '1', name: 'Leche', quantity: 1 },
    { id: '2', name: 'Yerba', quantity: 4 },
  ]);
});

test('no acepta un tema que no existe', () => {
  const themes = { claro: { isDark: false }, oscuro: { isDark: true } };
  const saved = { mode: 'auto', light: 'claro', dark: 'oscuro' } as const;
  expect(isAppearance(saved, themes)).toBe(true);
  expect(isAppearance({ ...saved, light: 'h10' }, themes)).toBe(false);
  expect(isAppearance({ ...saved, light: 'oscuro' }, themes)).toBe(false);
});
