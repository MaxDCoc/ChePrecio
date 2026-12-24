// src/catalog/promotions.ts
import type { PaymentKind, Promotion } from './catalog.types';

export interface IssuerRow {
  name: string;
  kinds: string[];
}

// MODO junta las tarjetas de muchos bancos, pero la gente la usa como billetera
const WALLETS = ['MODO'];

export function issuerKind({ name, kinds }: IssuerRow): PaymentKind {
  if (kinds.includes('club')) return 'club';
  return kinds.includes('wallet') || WALLETS.includes(name) ? 'wallet' : 'bank';
}

// La misma promo aparece en la página del banco y en la del supermercado.
// Vienen de la mejor a la peor: queda la primera.
export function removeRepeated(promotions: Promotion[]): Promotion[] {
  const kept: Promotion[] = [];
  for (const promotion of promotions) {
    const isRepeated = kept.some(
      (other) =>
        other.percentOff === promotion.percentOff &&
        other.installments === promotion.installments &&
        other.audience === promotion.audience &&
        promotion.issuers.every((issuer) => other.issuers.includes(issuer)) &&
        promotion.chainIds.some((id) => other.chainIds.includes(id)),
    );
    if (!isRepeated) kept.push(promotion);
  }
  return kept;
}
