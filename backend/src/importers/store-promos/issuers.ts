// src/importers/store-promos/issuers.ts
import { CLUBS } from '../../catalog/clubs';
import type { CardKind } from '../shared/promos';

export interface Issuer {
  name: string;
  kind: CardKind;
}

const club = ({ name }: { name: string }): Issuer => ({ name, kind: 'club' });
const bank = (name: string): Issuer => ({ name, kind: 'credit' });
const wallet = (name: string): Issuer => ({ name, kind: 'wallet' });

export const MAS_CLUB = club(CLUBS.masClub);

// Quién hace la promo, según su título y su logo. En orden: "Pagando con MODO o
// BNA+" es del Banco Nación, no de cualquiera que tenga MODO.
// Con los mismos nombres que usan MODO y Cuenta DNI, para no repetirlos.
const ISSUERS: [pattern: RegExp, issuer: Issuer][] = [
  [/anses/i, club(CLUBS.seniors)],
  [/club[_ -]*la[_ -]*naci[oó]n/i, club(CLUBS.laNacion)],
  [
    /cuenta[_ -]*digital|carrefour[_ -]*(banco|credito)/i,
    bank('Carrefour Banco'),
  ],
  [/mercado[_ -]*pago/i, wallet('Mercado Pago')],
  [/cuenta[_ -]*dni/i, wallet('Cuenta DNI')],
  [/naranja/i, bank('Naranja X')],
  [/patagonia/i, bank('Banco Patagonia')],
  [/bco ?prov|banco[_ -]*provincia/i, bank('Banco Provincia')],
  [/\bicbc\b/i, bank('ICBC')],
  [/galicia/i, bank('Banco Galicia')],
  [/comafi/i, bank('Banco Comafi')],
  [/hipotecario/i, bank('Banco Hipotecario')],
  [/supervielle/i, bank('Banco Supervielle')],
  [/bancor|cordobesa/i, bank('Bancor')],
  [/columbia/i, bank('Banco Columbia')],
  [/credicoop|\bcabal\b/i, bank('Banco Credicoop')],
  [/\byoy/i, bank('Yoy')],
  [/\btuya\b/i, bank('Tuya')],
  [/buepp|banco[_ -]*ciudad/i, bank('Banco Ciudad')],
  [/bna|banco[_ -]*naci[oó]n/i, bank('Banco Nación')],
  [/billeteras ?virtuales/i, wallet('Cualquier billetera con QR')],
  [/\bmodo/i, wallet('MODO')],
];

// Las de empleados públicos quedan afuera: no hay cómo saber a quién le sirven
const ONLY_FOR_SOME = /emplead[oa]/i;

// Vale el primer texto que lo dice: el título manda sobre el dibujo
export function findIssuer(texts: string[]): Issuer | null {
  if (texts.some((text) => ONLY_FOR_SOME.test(text))) return null;
  for (const text of texts) {
    // Los nombres de archivo usan guiones bajos: "club_lanacion - 1.webp"
    const plain = text.replace(/_/g, ' ');
    const found = ISSUERS.find(([pattern]) => pattern.test(plain));
    if (found) return found[1];
  }
  return null;
}
