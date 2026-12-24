import { type GeorefAnswer, placeSearchUrl, readPlaces } from '../georef';

const address = (
  street: string,
  town: string,
  province: string,
  lat: number | null = -32.95,
): NonNullable<GeorefAnswer['direcciones']>[number] => ({
  calle: { nombre: street },
  altura: { valor: 1234 },
  localidad_censal: { nombre: town },
  provincia: { nombre: province },
  ubicacion: { lat, lon: lat === null ? null : -60.64 },
});

describe('placeSearchUrl', () => {
  it('con número busca una dirección, y usa la ciudad de después de la coma', () => {
    const url = placeSearchUrl('Corrientes 1234, Rosario');
    expect(url).toContain('/direcciones?');
    expect(url).toContain('direccion=Corrientes%201234');
    expect(url).toContain('localidad_censal=Rosario');
  });

  it('entiende CABA', () => {
    expect(placeSearchUrl('Corrientes 1234, caba')).toContain(
      'provincia=Ciudad%20Aut%C3%B3noma',
    );
  });

  it('sin número busca una localidad', () => {
    expect(placeSearchUrl('Tandil')).toContain(
      '/localidades?max=6&nombre=Tandil',
    );
  });
});

describe('readPlaces', () => {
  it('muestra la calle prolija y de qué ciudad es', () => {
    const caba = 'Ciudad Autónoma de Buenos Aires';
    expect(
      readPlaces({ direcciones: [address('AV CORRIENTES', caba, caba)] }),
    ).toEqual([
      {
        point: { lat: -32.95, lng: -60.64, label: 'Av Corrientes 1234' },
        detail: 'CABA',
      },
    ]);
  });

  it('saca las repetidas y las que no se sabe dónde están', () => {
    const one = address('SAN MARTIN', 'Escobar', 'Buenos Aires');
    const lost = address('SAN LUIS', 'Escobar', 'Buenos Aires', null);
    expect(readPlaces({ direcciones: [one, one, lost] })).toHaveLength(1);
  });
});
