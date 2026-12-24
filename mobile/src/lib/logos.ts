import type { ImageSourcePropType } from 'react-native';
import { fold } from './format';

// El logo de cada banco, billetera, club y local. Un club lleva el de su
// supermercado. Va primero lo más específico: "Carrefour Banco" antes que
// "Carrefour".
const LOGOS: [name: RegExp, logo: ImageSourcePropType][] = [
  [/naranja/, require('../../assets/logos/naranja-x.webp')],
  [/galicia/, require('../../assets/logos/galicia.webp')],
  [/macro/, require('../../assets/logos/macro.webp')],
  [/^modo$/, require('../../assets/logos/modo.webp')],
  [/credicoop/, require('../../assets/logos/credicoop.webp')],
  [/comafi/, require('../../assets/logos/comafi.webp')],
  [/santa fe/, require('../../assets/logos/santa-fe.webp')],
  [/san juan/, require('../../assets/logos/san-juan.webp')],
  [/santa cruz/, require('../../assets/logos/santa-cruz.webp')],
  [/entre rios/, require('../../assets/logos/entre-rios.webp')],
  [/icbc/, require('../../assets/logos/icbc.webp')],
  [/cuenta dni/, require('../../assets/logos/cuenta-dni.webp')],
  [/carrefour banco/, require('../../assets/logos/carrefour-banco.webp')],
  [/hipotecario/, require('../../assets/logos/hipotecario.webp')],
  [/club la nacion/, require('../../assets/logos/club-la-nacion.webp')],
  [/banco nacion/, require('../../assets/logos/nacion.webp')],
  [/patagonia/, require('../../assets/logos/patagonia.webp')],
  [/mercado pago/, require('../../assets/logos/mercado-pago.webp')],
  [/supervielle/, require('../../assets/logos/supervielle.webp')],
  [/neuquen/, require('../../assets/logos/bpn.webp')],
  [/banco provincia/, require('../../assets/logos/provincia.webp')],
  [/banco ciudad/, require('../../assets/logos/ciudad.webp')],
  [/^yoy$/, require('../../assets/logos/yoy.webp')],
  [/anses/, require('../../assets/logos/anses.webp')],
  [/columbia/, require('../../assets/logos/columbia.webp')],
  [/santander/, require('../../assets/logos/santander.webp')],
  [/bbva/, require('../../assets/logos/bbva.webp')],
  [/corrientes/, require('../../assets/logos/corrientes.webp')],
  [/bancor/, require('../../assets/logos/bancor.webp')],
  [/carrefour/, require('../../assets/logos/carrefour.webp')],
  [/changomas|masclub/, require('../../assets/logos/changomas.webp')],
  [/\bdia\b/, require('../../assets/logos/dia.webp')],
  [/farmacity/, require('../../assets/logos/farmacity.webp')],
  [/anonima/, require('../../assets/logos/la-anonima.webp')],
  [/\bvea\b/, require('../../assets/logos/vea.webp')],
  [/cooperativa/, require('../../assets/logos/cooperativa-obrera.webp')],
  [/\bdisco\b/, require('../../assets/logos/disco.webp')],
  [/simplicity/, require('../../assets/logos/simplicity.webp')],
  [/axion/, require('../../assets/logos/axion.webp')],
  [/^full\b/, require('../../assets/logos/full.webp')],
  [/jumbo/, require('../../assets/logos/jumbo.webp')],
  [/toledo/, require('../../assets/logos/toledo.webp')],
  [/\bcoto\b/, require('../../assets/logos/coto.webp')],
  [/fravega/, require('../../assets/logos/fravega.webp')],
  [/naldo/, require('../../assets/logos/naldo.webp')],
  [/on city/, require('../../assets/logos/on-city.webp')],
  [/farmaplus/, require('../../assets/logos/farmaplus.webp')],
  [/farmaonline/, require('../../assets/logos/farmaonline.webp')],
  [/farmalife/, require('../../assets/logos/farmalife.webp')],
  [
    /farmacias del pueblo/,
    require('../../assets/logos/farmacias-del-pueblo.webp'),
  ],
  [/cordiez/, require('../../assets/logos/cordiez.webp')],
  [/josimar/, require('../../assets/logos/josimar.webp')],
  [/juleriaque/, require('../../assets/logos/juleriaque.webp')],
  [/california/, require('../../assets/logos/california.webp')],
  [
    /agricola regional/,
    require('../../assets/logos/la-agricola-regional.webp'),
  ],
];

export function findLogo(name: string): ImageSourcePropType | null {
  const plain = fold(name);
  return LOGOS.find(([pattern]) => pattern.test(plain))?.[1] ?? null;
}
