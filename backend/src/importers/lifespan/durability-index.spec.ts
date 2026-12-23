import { readScores } from './durability-index';

const HEADER =
  'nom_modele,categorie_produit,nom_metteur_sur_le_marche,note_id,note_fiabilite,note_reparabilite';
const read = (lines: string[], header = HEADER) =>
  readScores(Buffer.from([header, ...lines].join('\n')));

describe('Índice de durabilidad', () => {
  it('lee el puntaje y limpia el código del modelo', () => {
    expect(
      read([
        'W0M11WADSFR_859993363430,Lave-linge,WHIRLPOOL,8.9,7.8,9.4',
        'WWB 100 WCS - 12420180,Lave-linge,Miele & Cie. KG,8.6,7.9,9.1',
      ]),
    ).toEqual([
      {
        category: 'Lavarropas',
        brand: 'Whirlpool',
        model: 'W0M11WADSFR',
        score: 8.9,
        reliability: 7.8,
        repairability: 9.4,
      },
      expect.objectContaining({ brand: 'Miele', model: 'WWB 100 WCS' }),
    ]);
  });

  it('lee el archivo de LG: punto y coma, coma decimal y sin UTF-8', () => {
    const file = Buffer.from(
      `${HEADER.replaceAll(',', ';')}\nOLED55G54LW.AEU;Téléviseur;LG Electronics France;8,0;7.7;8.3`,
      'latin1',
    );
    expect(readScores(file)).toMatchObject([
      { category: 'Televisor', brand: 'LG', score: 8, reliability: 7.7 },
    ]);
  });

  it('separa las marcas que una empresa publica juntas', () => {
    const rows = read([
      '31020257 - CS 1411TXME/FR,Lave-linge,HAIER FRANCE,8.5,7.8,9.1',
      'HW90-B14959,Lave-linge,HAIER FRANCE,8.5,7.8,9.1',
      'EW7F9493OP,Lave-linge,ELECTROLUX,8.2,8,8.5',
      'LFR8W8140BI,Lave-linge,ELECTROLUX,8.2,8,8.5',
    ]);
    expect(rows.map((row) => [row.brand, row.model])).toEqual([
      ['Candy', 'CS 1411TXME/FR'],
      ['Electrolux', 'EW7F9493OP'],
      ['AEG', 'LFR8W8140BI'],
    ]);
  });

  it('saltea marcas que acá son de otra empresa y puntajes rotos', () => {
    expect(
      read([
        '50QV1563DG,Téléviseur,TOSHIBA,5.6,5.4,5.7',
        'QN90F,Téléviseur,SAMSUNG,,7.9,7.4',
        'QN85F,Téléviseur,SAMSUNG,77,7.9,7.4',
      ]),
    ).toEqual([]);
  });

  it('si un modelo está repetido, vale el más nuevo', () => {
    const rows = read(
      [
        '2026-03-01,QN90F,Téléviseur,SAMSUNG,8.2,7.9,7.4',
        '2025-01-08,QN90F,Téléviseur,SAMSUNG,7.1,7.9,7.4',
      ],
      `date_calcul,${HEADER}`,
    );
    expect(rows.map((row) => row.score)).toEqual([8.2]);
  });
});
