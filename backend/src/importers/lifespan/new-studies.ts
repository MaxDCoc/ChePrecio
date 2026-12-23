// src/importers/lifespan/new-studies.ts
import { fetchText, inParallel } from '../shared/http';

// Busca estudios y datos nuevos sobre cuánto duran las cosas en catálogos
// públicos. No carga nada: arma una lista para que una persona la mire.

export interface Study {
  title: string;
  url: string;
  // Fecha de publicación: "2026-07-24"
  date: string;
  catalog: string;
}

interface Catalog {
  name: string;
  // Cada uno busca a su manera
  searches: string[];
  url(search: string, since: string): string;
  read(json: unknown): Omit<Study, 'catalog'>[];
}

const CATALOGS: Catalog[] = [
  {
    // Artículos científicos de todo el mundo
    name: 'OpenAlex',
    searches: [
      'household appliances lifespan',
      'product lifetime electronics',
      'smartphone laptop lifespan replacement',
      'appliance reliability repair rate brand',
      'durability index television washing machine',
      'vida útil electrodomésticos',
    ],
    url: (words, since) =>
      'https://api.openalex.org/works?per-page=50' +
      `&search=${encodeURIComponent(words)}` +
      `&filter=from_publication_date:${since}`,
    read: (json) =>
      (
        json as {
          results: {
            title: string | null;
            id: string;
            doi: string | null;
            publication_date: string;
          }[];
        }
      ).results.map((work) => ({
        title: work.title ?? '',
        url: work.doi ?? work.id,
        date: work.publication_date,
      })),
  },
  {
    // Bases de datos que suben los investigadores
    name: 'Zenodo',
    searches: ['appliance*', 'smartphone* OR laptop* OR television*'],
    url: (product, since) =>
      'https://zenodo.org/api/records?type=dataset&size=25&q=' +
      encodeURIComponent(
        `title:(${product}) AND publication_date:[${since} TO *] AND ` +
          'title:(lifetime* OR lifespan* OR durab* OR reliab* OR repair*)',
      ),
    read: (json) =>
      (
        json as {
          hits: {
            hits: {
              metadata: { title: string; publication_date: string };
              links: { self_html: string };
            }[];
          };
        }
      ).hits.hits.map(({ metadata, links }) => ({
        title: metadata.title,
        url: links.self_html,
        date: metadata.publication_date,
      })),
  },
  {
    // Francia obliga a cada fabricante a publicar qué nota sacan sus aparatos
    name: 'Unión Europea',
    searches: ['"indice de réparabilité"'],
    url: (words) =>
      'https://data.europa.eu/api/hub/search/search?filter=dataset&limit=50' +
      `&sort=issued%2Bdesc&q=${encodeURIComponent(words)}`,
    read: (json) =>
      (
        json as {
          result: {
            results: {
              id: string;
              issued?: string;
              title: Record<string, string>;
            }[];
          };
        }
      ).result.results.map((dataset) => ({
        title: dataset.title.fr ?? Object.values(dataset.title)[0],
        url: `https://data.europa.eu/data/datasets/${dataset.id}`,
        date: (dataset.issued ?? '').slice(0, 10),
      })),
  },
];

const PRODUCT =
  /appliance|electronics?\b|electrodom[eé]stic|washing machine|washer|lavarropas|lavadora|dishwasher|lavavajillas|refrigerator|fridge|heladera|frigor[ií]fico|smartphone|mobile phone|tel[eé]fono|laptop|notebook|port[aá]til|television|televisor|vacuum cleaner|aspiradora|air conditioner|printer|impresora/i;
const LASTS =
  /life ?spans?\b|life ?times?\b|service life|useful life|durabil|longevity|obsolescen|reparabil|repairab|repair rate|reliability rank|vida [uú]til|replacement (cycle|age|behaviou?r)/i;

// Los que ya miramos. El índice de durabilidad y la encuesta de Perú están
// cargados. El de EE.UU. no: su ficha aclara que no son mediciones.
const REVIEWED =
  /indice de durabilit|peruvian survey data|appliance lifespan by state/i;

const FRENCH_INDEX = /indice de (durabilit|r[ée]parabilit)/i;

// Tiene que hablar de un aparato y de cuánto dura. El buscador devuelve
// también lo que solo se parece.
export function isAboutLifespan(title: string): boolean {
  return FRENCH_INDEX.test(title) || (PRODUCT.test(title) && LASTS.test(title));
}

export function chooseStudies(studies: Study[], since: string): Study[] {
  const byTitle = new Map<string, Study>();
  for (const study of studies) {
    const key = study.title
      .toLowerCase()
      .replace(/[^\p{L}\d]+/gu, ' ')
      .trim();
    if (study.date < since || REVIEWED.test(study.title)) continue;
    if (!isAboutLifespan(study.title)) continue;
    if (!byTitle.has(key)) byTitle.set(key, study);
  }
  return [...byTitle.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// Si un catálogo no responde se sigue con los demás, y se avisa cuál fue
export async function findNewStudies(
  since: string,
): Promise<{ studies: Study[]; failed: string[] }> {
  const failed: string[] = [];
  const found = await Promise.all(
    CATALOGS.map(async (catalog) => {
      try {
        const pages = await inParallel(catalog.searches, 2, async (search) => {
          const text = await fetchText(catalog.url(search, since));
          return catalog.read(JSON.parse(text ?? 'null'));
        });
        return pages.flat().map((s) => ({ ...s, catalog: catalog.name }));
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        failed.push(`${catalog.name}: ${reason}`);
        return [];
      }
    }),
  );
  return { studies: chooseStudies(found.flat(), since), failed };
}

// El texto del aviso que queda en GitHub
export function describeStudies(studies: Study[], failed: string[]): string {
  const lines = studies.map(({ title, url, date, catalog }) => {
    const text = title.replace(/\s+/g, ' ').replace(/[[\]<>@]/g, '');
    return `- [ ] [${text}](${url}) (${catalog}, ${date})`;
  });
  return [
    'Estudios y datos nuevos sobre cuánto duran los aparatos. Son candidatos:',
    'los eligió una búsqueda por título y ninguno está cargado.',
    '',
    ...lines,
    ...(failed.length > 0 ? ['', 'No respondieron:', ''] : []),
    ...failed.map((reason) => `- ${reason}`),
    '',
  ].join('\n');
}
