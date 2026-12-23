import { findLatestZip } from './latest-file';

const zip = (day: string, last_modified: string) => ({
  format: 'ZIP',
  url: `https://sepa/${day}.zip`,
  last_modified,
});

describe('findLatestZip', () => {
  it('elige el último publicado, no el del día de hoy', () => {
    const latest = findLatestZip([
      zip('miercoles', '2026-12-16T16:20:04'),
      zip('martes', '2026-12-22T16:19:11'),
      zip('lunes', '2026-12-21T16:19:42'),
      {
        format: 'PDF',
        url: 'https://sepa/anexo.pdf',
        last_modified: '2026-12-23T10:00:00',
      },
    ]);
    expect(latest?.url).toBe('https://sepa/martes.zip');
  });

  it('sin archivos no devuelve nada', () => {
    expect(findLatestZip([])).toBeUndefined();
  });
});
