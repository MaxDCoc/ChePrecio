// src/items/items.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountService } from '../account/account.service';
import { todayInArgentina } from '../catalog/dates';
import * as queries from './items.queries';
import type {
  Experience,
  ItemInput,
  NamedItem,
  OwnedItem,
} from './items.types';

const MAX_ITEMS = 100;
const MIN_PEOPLE = 5;
const NOBODY: Experience = {
  people: 0,
  working: 0,
  broken: 0,
  brokenYears: null,
};

interface Kind {
  categoryId: number;
  brandId: number | null;
  kind: string;
}

// "Mis cosas": cuánto le duró a cada uno lo que compró
@Injectable()
export class ItemsService {
  constructor(
    private readonly db: DataSource,
    private readonly account: AccountService,
  ) {}

  findMine(userId: string, today = todayInArgentina()): Promise<OwnedItem[]> {
    return this.db.query<OwnedItem[]>(queries.MY_ITEMS, [userId, today]);
  }

  async add(userId: string, item: ItemInput): Promise<OwnedItem[]> {
    const values = await this.toValues(userId, item);
    await this.account.ensureUser(userId);
    const added = await this.db.query<unknown[]>(queries.ADD_ITEM, [
      ...values,
      MAX_ITEMS,
    ]);
    if (added.length === 0) {
      throw new ConflictException(
        `Ya cargaste ${MAX_ITEMS} cosas, que es el máximo. Borrá alguna para sumar otra.`,
      );
    }
    return this.findMine(userId);
  }

  async change(
    userId: string,
    id: string,
    item: ItemInput,
  ): Promise<OwnedItem[]> {
    const values = await this.toValues(userId, item);
    await this.expectFound(queries.CHANGE_ITEM, [...values, id]);
    return this.findMine(userId);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.expectFound(queries.REMOVE_ITEM, [id, userId]);
  }

  // Lo que contó la gente de esa marca
  async findExperience(productId: string): Promise<Experience> {
    const [found] = await this.db.query<Experience[]>(queries.EXPERIENCE, [
      productId,
      MIN_PEOPLE,
    ]);
    return found ?? NOBODY;
  }

  findBrands(categoryId: number): Promise<NamedItem[]> {
    return this.db.query<NamedItem[]>(queries.CATEGORY_BRANDS, [categoryId]);
  }

  // Al modificar o borrar, TypeORM devuelve las filas y cuántas fueron
  private async expectFound(sql: string, values: unknown[]) {
    const [, count] = await this.db.query<[unknown[], number]>(sql, values);
    if (count === 0) {
      throw new NotFoundException('Eso ya no está entre tus cosas.');
    }
  }

  private async toValues(
    userId: string,
    { productId, categoryId, brandId, months, end }: ItemInput,
  ) {
    const today = todayInArgentina();
    if (end && end.year > Number(today.slice(0, 4))) {
      throw new BadRequestException('Ese año todavía no llegó');
    }
    const [found] = await this.db.query<Kind[]>(queries.FIND_KIND, [
      productId ?? null,
      categoryId ?? null,
      brandId ?? null,
    ]);
    if (found?.kind !== 'durable') {
      throw new BadRequestException('Eso no es algo que dure años');
    }
    return [
      userId,
      today,
      months,
      end?.year ?? null,
      end?.reason ?? null,
      productId ?? null,
      found.categoryId,
      found.brandId,
    ];
  }
}
