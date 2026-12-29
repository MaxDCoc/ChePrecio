// test/test-database.ts
import { randomBytes } from 'crypto';
import { DataSource } from 'typeorm';
import { ENTITIES } from '../src/entities';
import { FullSchema1798030000000 } from '../src/migrations/1798030000000-FullSchema';
import { DurabilityScores1798060000000 } from '../src/migrations/1798060000000-DurabilityScores';
import { EstimatedCategories1798070000000 } from '../src/migrations/1798070000000-EstimatedCategories';
import { ProductSummaries1798080000000 } from '../src/migrations/1798080000000-ProductSummaries';
import { Deals1798090000000 } from '../src/migrations/1798090000000-Deals';
import { Clubs1798100000000 } from '../src/migrations/1798100000000-Clubs';
import { VagueCategories1798110000000 } from '../src/migrations/1798110000000-VagueCategories';
import { DeliveryAreas1798120000000 } from '../src/migrations/1798120000000-DeliveryAreas';
import { PromoAudience1798130000000 } from '../src/migrations/1798130000000-PromoAudience';
import { Departments1798140000000 } from '../src/migrations/1798140000000-Departments';
import { Accounts1798150000000 } from '../src/migrations/1798150000000-Accounts';
import { FasterPrices1798160000000 } from '../src/migrations/1798160000000-FasterPrices';
import { AppErrors1798170000000 } from '../src/migrations/1798170000000-AppErrors';
import { SpareParts1798180000000 } from '../src/migrations/1798180000000-SpareParts';
import { BranchShortages1798190000000 } from '../src/migrations/1798190000000-BranchShortages';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

// Cada archivo de tests usa su propia base temporal, que se borra al final.
// Solo acepta un Postgres local: así nunca corre contra Supabase por error.
export async function createTestDatabase(options = { migrate: true }) {
  const adminUrl = process.env.TEST_DATABASE_URL;
  if (!adminUrl) throw new Error('Falta TEST_DATABASE_URL (Postgres local)');
  if (!LOCAL_HOSTS.includes(new URL(adminUrl).hostname)) {
    throw new Error('TEST_DATABASE_URL tiene que ser un Postgres local');
  }

  const name = `cheprecio_test_${randomBytes(6).toString('hex')}`;
  const admin = new DataSource({ type: 'postgres', url: adminUrl });
  await admin.initialize();
  await admin.query(`CREATE DATABASE "${name}"`);

  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const db = new DataSource({
    type: 'postgres',
    url: url.toString(),
    entities: ENTITIES,
    migrations: [
      FullSchema1798030000000,
      DurabilityScores1798060000000,
      EstimatedCategories1798070000000,
      ProductSummaries1798080000000,
      Deals1798090000000,
      Clubs1798100000000,
      VagueCategories1798110000000,
      DeliveryAreas1798120000000,
      PromoAudience1798130000000,
      Departments1798140000000,
      Accounts1798150000000,
      FasterPrices1798160000000,
      AppErrors1798170000000,
      SpareParts1798180000000,
      BranchShortages1798190000000,
    ],
  });
  await db.initialize();
  if (options.migrate) await db.runMigrations();

  const destroy = async () => {
    await db.destroy();
    await admin.query(`DROP DATABASE "${name}"`);
    await admin.destroy();
  };
  return { db, url: url.toString(), destroy };
}
