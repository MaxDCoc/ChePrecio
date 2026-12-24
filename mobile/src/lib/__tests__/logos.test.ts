import { findLogo } from '../logos';

describe('logos', () => {
  it.each([
    'Banco Provincia',
    'Banco Provincia del Neuquén',
    'Carrefour Express',
    'Mi Carrefour',
    'HiperChangomas',
    'MasClub',
    'Club Día',
    'Jumbo Prime',
    'La Anónima',
  ])('%s tiene logo', (name) => {
    expect(findLogo(name)).not.toBeNull();
  });

  it('el que no tenemos queda sin logo, no con el de otro', () => {
    expect(findLogo('Mariano Max')).toBeNull();
    expect(findLogo('Cualquier billetera con QR')).toBeNull();
    expect(findLogo('Tuya')).toBeNull();
  });
});
