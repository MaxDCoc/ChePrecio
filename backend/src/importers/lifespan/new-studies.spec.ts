import {
  chooseStudies,
  describeStudies,
  isAboutLifespan,
  type Study,
} from './new-studies';

const study = (title: string, date = '2026-11-24'): Study => ({
  title,
  date,
  url: 'https://doi.org/10.1/x',
  catalog: 'OpenAlex',
});

describe('isAboutLifespan', () => {
  it.each([
    'Inferring First and Second Use Lifespan Indicators for Household Appliances from Peruvian Survey Data',
    'US Appliance Lifespan by State, Brand and Common Issue',
    'Indice de durabilité - Téléviseur (XIAOMI TECHNOLOGY FRANCE)',
    'Vida útil de electrodomésticos en América Latina',
  ])('sirve: %s', (title) => expect(isAboutLifespan(title)).toBe(true));

  it.each([
    'Household Appliance Seals as Niches for Fungal Growth',
    'Viewing distance and character size across the lifespan',
    'Lifetime Homes',
  ])('no sirve: %s', (title) => expect(isAboutLifespan(title)).toBe(false));
});

describe('chooseStudies', () => {
  it('saca los repetidos y los viejos, primero el más nuevo', () => {
    const chosen = chooseStudies(
      [
        study('Appliance lifespan in Peru', '2026-10-01'),
        study('Appliance Lifespan in Peru.', '2026-10-05'),
        study('Smartphone durability', '2026-12-01'),
        study('Laptop lifetime', '2020-01-01'),
      ],
      '2026-09-15',
    );
    expect(chosen.map((s) => s.title)).toEqual([
      'Smartphone durability',
      'Appliance lifespan in Peru',
    ]);
  });
});

describe('estudios ya revisados', () => {
  it('no se vuelven a avisar', () => {
    const chosen = chooseStudies(
      [
        study('Lifespan of Appliances from Peruvian Survey Data'),
        study('US Appliance Lifespan by State, Brand and Common Issue'),
        study('Indice de durabilité - Téléviseur (XIAOMI)'),
        study('Laptop lifetime'),
      ],
      '2026-09-15',
    );
    expect(chosen.map((s) => s.title)).toEqual(['Laptop lifetime']);
  });
});

describe('describeStudies', () => {
  it('un título no puede romper el aviso ni nombrar a nadie', () => {
    const text = describeStudies(
      [study('Laptop [draft]\n lifetime @someone')],
      [],
    );
    expect(text).toContain('[Laptop draft lifetime someone](https://doi.org');
    expect(text).not.toContain('No respondieron');
  });

  it('dice qué catálogo no respondió', () => {
    expect(describeStudies([], ['Zenodo: 503'])).toContain('- Zenodo: 503');
  });
});
