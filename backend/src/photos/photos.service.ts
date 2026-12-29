// src/photos/photos.service.ts
import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AccountService } from '../account/account.service';
import {
  type PhotoType,
  type ProductReading,
  VisionService,
} from '../ai/vision.service';
import type { PlaceDto } from '../catalog/catalog.dto';
import { CatalogService } from '../catalog/catalog.service';
import { AppConfigService } from '../config/app.config';
import type { PhotoMatch } from './photos.types';

const NOTHING: PhotoMatch = { text: null, isSure: false, products: [] };

const START_OF_DAY = `date_trunc('day', now(), 'America/Argentina/Buenos_Aires')`;

// Una foto cuesta plata: hay un máximo por persona y uno entre todos.
// $1: la persona
const COUNT_TODAY = `
  SELECT count(*)::int AS everyone,
    (count(*) FILTER (WHERE user_id = $1))::int AS mine
  FROM scans WHERE entry = 'photo' AND scanned_at >= ${START_OF_DAY}`;

const ADD_SCAN = `
  INSERT INTO scans (user_id, entry) VALUES ($1, 'photo') RETURNING id`;

@Injectable()
export class PhotosService {
  constructor(
    private readonly db: DataSource,
    private readonly account: AccountService,
    private readonly vision: VisionService,
    private readonly catalog: CatalogService,
    private readonly config: AppConfigService,
  ) {}

  // La foto no se guarda: se lee y se descarta
  async findProduct(
    userId: string,
    photo: Buffer,
    place: PlaceDto,
  ): Promise<PhotoMatch> {
    const type = typeOf(photo);
    if (!type) throw new BadRequestException('Eso no es una foto');

    await this.account.ensureUser(userId);
    const scanId = await this.countPhoto(userId);
    let reading: ProductReading | null;
    try {
      reading = await this.vision.read(photo, type);
    } catch (error) {
      // Falló el servicio, no la persona: esta no le cuenta
      await this.db.query('DELETE FROM scans WHERE id = $1', [scanId]);
      throw error;
    }
    return reading ? this.findMatches(reading, place) : NOTHING;
  }

  // Suma una a las de hoy. De a una por vez: si no, diez pedidos juntos verían
  // todos el mismo lugar libre.
  private countPhoto(userId: string): Promise<string> {
    return this.db.transaction(async (db) => {
      await db.query(`SELECT pg_advisory_xact_lock(hashtext('photos'))`);
      const [today] = await db.query<{ everyone: number; mine: number }[]>(
        COUNT_TODAY,
        [userId],
      );
      if (today.mine >= this.config.photosPerPerson) {
        throw new HttpException(
          `Ya usaste las ${this.config.photosPerPerson} fotos de hoy. Mañana podés seguir; mientras tanto, buscalo por nombre o por el código de barras.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      if (today.everyone >= this.config.photosPerDay) {
        throw new HttpException(
          'Hoy se reconocieron muchas fotos y llegamos al máximo. Mañana vuelve a andar; mientras tanto, buscalo por nombre o por el código de barras.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      const [scan] = await db.query<{ id: string }[]>(ADD_SCAN, [userId]);
      return scan.id;
    });
  }

  private async findMatches(
    reading: ProductReading,
    place: PlaceDto,
  ): Promise<PhotoMatch> {
    const { name, brand, size, barcode } = reading;
    const text = join(brand, name);
    if (barcode) {
      const products = await this.catalog.findUniversalCode(barcode);
      if (products.length > 0) {
        return {
          text,
          isSure: true,
          products: await this.catalog.withPrices(products, place),
        };
      }
    }
    if (!text) return NOTHING;
    // De lo más preciso a lo más amplio. "400 g" junto: así también encuentra
    // los que lo escriben separado.
    const searches = [
      join(text, size?.replace(/\s+/g, '').toLowerCase()),
      text,
      join(brand, name?.split(' ')[0]),
      name,
    ].filter((search): search is string => Boolean(search));
    const found = await this.catalog.findClosest([...new Set(searches)], size);
    return {
      text,
      isSure: false,
      products: await this.catalog.withPrices(found, place),
    };
  }
}

const join = (...parts: (string | null | undefined)[]) =>
  parts.filter(Boolean).join(' ') || null;

// Por cómo empieza el archivo: el nombre y el tipo los pone quien lo manda
function typeOf(photo: Buffer): PhotoType | null {
  if (photo.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (photo.subarray(1, 4).toString('latin1') === 'PNG') return 'image/png';
  return photo.subarray(0, 4).toString('latin1') === 'RIFF' &&
    photo.subarray(8, 12).toString('latin1') === 'WEBP'
    ? 'image/webp'
    : null;
}
