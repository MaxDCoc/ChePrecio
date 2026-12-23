import { type RawBenefit, readBenefit } from './benefit';
import { findBenefitIds } from './cuenta-dni-importer';

function benefit(
  changes: Partial<RawBenefit['Beneficio']> = {},
  conditions: string[] = [],
): RawBenefit {
  return {
    Beneficio: {
      id: 1082,
      subtitulo: 'Los miércoles',
      porcentaje: 10,
      bajada: '<b>Tope de reintegro:</b> $5.000 por miércoles y por persona.',
      legal: 'Promoción válida todos los miércoles',
      // 1 y 31 de diciembre de 2026, a la medianoche argentina
      fecha_desde: '/Date(1796094000000)/',
      fecha_hasta: '/Date(1798686000000)/',
      url: 'laanonima',
      titulo_fecha: 'Miércoles',
      ...changes,
    },
    Condiciones: conditions.map((texto) => ({ texto })),
  };
}

describe('beneficios de Cuenta DNI', () => {
  it('lee un beneficio completo', () => {
    const conditions = [
      'Beneficio exclusivo para compras con dinero en cuenta.',
      'El beneficio aplicará para ventas iguales o superiores a $25.000.-',
    ];
    expect(readBenefit(benefit({}, conditions))).toMatchObject({
      id: '1082',
      merchant: 'laanonima',
      title: 'Cuenta DNI: 10% de ahorro (miércoles)',
      percentOff: 10,
      capCents: 500_000,
      capPeriod: 'week',
      minCents: 2_500_000,
      weekdays: [3],
      channel: 'store',
      validFrom: '2026-12-01',
      validTo: '2026-12-30',
      issuers: ['Cuenta DNI'],
      cards: [{ network: null, kind: 'wallet' }],
    });
  });

  it('sin tope queda vacío', () => {
    const promo = readBenefit(benefit({ bajada: '¡Sin tope de reintegro!' }));
    expect(promo).toMatchObject({ capCents: null, capPeriod: null });
  });

  it.each([
    ['Lunes a jueves', [1, 2, 3, 4]],
    ['Viernes y sábado', [5, 6]],
    ['Todos los días', [1, 2, 3, 4, 5, 6, 7]],
  ])('días de "%s"', (titulo_fecha, weekdays) => {
    expect(readBenefit(benefit({ titulo_fecha }))?.weekdays).toEqual(weekdays);
  });

  it('distingue si hay que pagar con la tarjeta del celular', () => {
    const phone = 'Activá NFC ahora: buscá tu tarjeta Visa crédito.';
    const cards = (account: string) =>
      readBenefit(benefit({ porcentaje: 20 }, [phone, account]))?.cards;
    const credit = { network: 'Visa', kind: 'credit' };
    const wallet = { network: null, kind: 'wallet' };
    expect(cards('Pagá con dinero en cuenta y ahorrá un 20%')).toEqual([
      credit,
      wallet,
    ]);
    // Con dinero en cuenta el descuento es menor: no es esta promo
    expect(cards('Un 10% de ahorro con dinero en cuenta')).toEqual([credit]);
  });

  it('saltea lo que vale solo en algunas sucursales', () => {
    const bajada = 'Exclusivo sucursales de Lobos y La Plata.';
    expect(readBenefit(benefit({ bajada }))).toBeNull();
  });

  it('encuentra los beneficios que muestra la página', () => {
    const html =
      '<div class="callModalCDNI vari" id="dia-1076" data-open="1"></div>' +
      '<div class="callModalCDNI" id="supermercados_martes-1083"></div>' +
      '<div id="otra-cosa-99"></div>';
    expect(findBenefitIds(html)).toEqual(['1076', '1083']);
  });
});
