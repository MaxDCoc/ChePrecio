// src/catalog/live-lookup.ts
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { saveFoundOffers } from '../importers/online/online-importer';
import type { OnlineOffer } from '../importers/online/offer';
import { ONLINE_STORES, type OnlineStore } from '../importers/online/stores';
import { fetchOneCode } from '../importers/online/vtex';
import { isUniversalCode } from '../importers/shared/product-code';
import { todayInArgentina } from './dates';

// Cuánto se espera a cada tienda: hay una persona mirando la pantalla
const TIMEOUT_MS = 4_000;
// Un código que nadie tiene no se vuelve a preguntar por un rato
const FORGET_MS = 60 * 60 * 1000;
const MAX_REMEMBERED = 5_000;
// Para que nadie use la app para saturar a las tiendas
const MAX_AT_ONCE = 5;

// Cuando un código de barras no está en la base, se pregunta en el momento a
// las tiendas online. Si alguna lo vende, queda guardado para la próxima.
@Injectable()
export class LiveLookup {
  private readonly logger = new Logger(LiveLookup.name);
  private readonly running = new Map<string, Promise<boolean>>();
  private readonly missing = new Map<string, number>();

  constructor(private readonly db: DataSource) {}

  // ¿Apareció? Si es así, ya se puede leer de la base
  async find(code: string): Promise<boolean> {
    if (!isUniversalCode(code) || this.isMissing(code)) return false;
    const current = this.running.get(code);
    if (current) return current;
    if (this.running.size >= MAX_AT_ONCE) return false;

    const search = this.askStores(code).finally(() =>
      this.running.delete(code),
    );
    this.running.set(code, search);
    return search;
  }

  private async askStores(code: string): Promise<boolean> {
    const answers = await Promise.all(
      ONLINE_STORES.map((store) => this.askStore(store, code)),
    );
    const found = answers.filter(({ offers }) => offers.length > 0);
    if (found.length === 0) {
      // Si una tienda no contestó, quizás lo tenía: no se da por perdido
      if (answers.every(({ answered }) => answered)) this.remember(code);
      return false;
    }
    await saveFoundOffers(this.db, code, found, todayInArgentina());
    return true;
  }

  private async askStore(
    store: OnlineStore,
    code: string,
  ): Promise<{ store: OnlineStore; offers: OnlineOffer[]; answered: boolean }> {
    if (!store.host) return { store, offers: [], answered: true };
    try {
      const offers = await fetchOneCode(
        store.host,
        code,
        TIMEOUT_MS,
        store.checksStock,
      );
      return { store, offers, answered: true };
    } catch (error) {
      this.logger.warn(`${store.name} no contestó: ${String(error)}`);
      return { store, offers: [], answered: false };
    }
  }

  private isMissing(code: string): boolean {
    const since = this.missing.get(code);
    return since !== undefined && Date.now() - since < FORGET_MS;
  }

  private remember(code: string): void {
    if (this.missing.size >= MAX_REMEMBERED) this.missing.clear();
    this.missing.set(code, Date.now());
  }
}
