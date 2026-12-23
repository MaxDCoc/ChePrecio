// src/migrations/1798030000000-FullSchema.ts
import { MigrationInterface, QueryRunner } from 'typeorm';

// Tablas de la primera versión, de la que depende de otras a la que no
const OLD_TABLES = ['scans', 'products', 'users', 'sepa_prices'];

// Tablas nuevas, en el orden en que se crean
const TABLES = [
  'sources',
  'categories',
  'brands',
  'products',
  'chains',
  'stores',
  'import_runs',
  'product_codes',
  'store_groups',
  'prices',
  'payment_methods',
  'promotions',
  'promotion_chains',
  'promotion_payment_methods',
  'lifespans',
  'failures',
  'users',
  'user_payment_methods',
  'scans',
  'owned_items',
  'item_checks',
];

// Ofertas que piden algo a cambio: "Llevando 2 unidades", "3x2", "2do al
// 50%", "1 pago 20%", "socios del club"
const NEEDS_SOMETHING =
  'llevando|unidades|socio|club|comunidad|tarjeta|jubilad|' +
  '\\d ?x ?\\d|\\d ?(do|da|er|ra)\\M|\\d ?pago';

// La base completa de ChePrecio. Necesita PostgreSQL 15 o más nuevo.
// Los importes van en centavos y en bigint: con integer el tope sería
// de $21 millones.
export class FullSchema1798030000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.removeOldTables(queryRunner);

    // ── Fuentes y categorías ──────────────────────────────
    await queryRunner.query(`
      CREATE TABLE sources (
        id smallint GENERATED ALWAYS AS IDENTITY,
        name text NOT NULL,
        kind text NOT NULL,
        url text,
        license text,
        CONSTRAINT sources_pkey PRIMARY KEY (id),
        CONSTRAINT sources_name_key UNIQUE (name),
        CONSTRAINT sources_kind_check CHECK
          (kind IN ('prices','promos','lifespan','repairs','catalog','users'))
      )`);
    await queryRunner.query(`
      CREATE TABLE categories (
        id integer GENERATED ALWAYS AS IDENTITY,
        name text NOT NULL,
        kind text NOT NULL,
        CONSTRAINT categories_pkey PRIMARY KEY (id),
        CONSTRAINT categories_name_key UNIQUE (name),
        CONSTRAINT categories_kind_check CHECK (kind IN ('consumable','durable'))
      )`);

    // ── Productos ─────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE brands (
        id integer GENERATED ALWAYS AS IDENTITY,
        name text NOT NULL,
        key text NOT NULL,
        CONSTRAINT brands_pkey PRIMARY KEY (id),
        CONSTRAINT brands_key_key UNIQUE (key)
      )`);
    await queryRunner.query(`
      CREATE TABLE products (
        id bigint GENERATED ALWAYS AS IDENTITY,
        name text NOT NULL,
        brand_id integer,
        category_id integer,
        model text,
        content_amount numeric,
        content_unit text,
        image_url text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT products_pkey PRIMARY KEY (id),
        CONSTRAINT products_brand_id_fkey
          FOREIGN KEY (brand_id) REFERENCES brands (id),
        CONSTRAINT products_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES categories (id),
        CONSTRAINT products_content_amount_check CHECK (content_amount > 0),
        CONSTRAINT products_content_unit_check CHECK
          (content_unit IN ('ml','g','unit','m'))
      )`);
    await queryRunner.query(
      `CREATE INDEX products_category ON products (category_id, brand_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX products_brand ON products (brand_id)`,
    );
    // Para buscar por nombre sin importar acentos ni mayúsculas
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await queryRunner.query(
      `CREATE FUNCTION search_text(value text) RETURNS text
         LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
         RETURN lower(translate(value, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN'))`,
    );
    await queryRunner.query(
      `CREATE INDEX products_name_search
         ON products USING gin (search_text(name) gin_trgm_ops)`,
    );

    // ── Lugares ───────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE chains (
        id integer GENERATED ALWAYS AS IDENTITY,
        name text NOT NULL,
        sepa_comercio integer,
        sepa_bandera integer,
        CONSTRAINT chains_pkey PRIMARY KEY (id),
        CONSTRAINT chains_sepa_key UNIQUE (sepa_comercio, sepa_bandera)
      )`);
    await queryRunner.query(`
      CREATE TABLE stores (
        id integer GENERATED ALWAYS AS IDENTITY,
        chain_id integer NOT NULL,
        sepa_sucursal integer,
        name text NOT NULL,
        is_online boolean NOT NULL DEFAULT false,
        address text,
        locality text,
        province text,
        lat double precision,
        lng double precision,
        CONSTRAINT stores_pkey PRIMARY KEY (id),
        CONSTRAINT stores_sepa_key UNIQUE (chain_id, sepa_sucursal),
        CONSTRAINT stores_chain_id_fkey
          FOREIGN KEY (chain_id) REFERENCES chains (id),
        CONSTRAINT stores_lat_check CHECK (lat BETWEEN -90 AND 90),
        CONSTRAINT stores_lng_check CHECK (lng BETWEEN -180 AND 180)
      )`);
    await queryRunner.query(
      `CREATE INDEX stores_position ON stores (lat, lng)`,
    );

    // ── Registro de cargas ────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE import_runs (
        id bigint GENERATED ALWAYS AS IDENTITY,
        source_id smallint NOT NULL,
        chain_id integer,
        data_date date NOT NULL,
        status text NOT NULL DEFAULT 'running',
        rows_read bigint,
        rows_saved bigint,
        error text,
        started_at timestamptz NOT NULL DEFAULT now(),
        finished_at timestamptz,
        CONSTRAINT import_runs_pkey PRIMARY KEY (id),
        CONSTRAINT import_runs_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT import_runs_chain_id_fkey
          FOREIGN KEY (chain_id) REFERENCES chains (id),
        CONSTRAINT import_runs_status_check CHECK
          (status IN ('running','ok','failed'))
      )`);
    // La misma carga no puede terminar bien dos veces
    await queryRunner.query(`
      CREATE UNIQUE INDEX import_runs_once
        ON import_runs (source_id, chain_id, data_date)
        NULLS NOT DISTINCT WHERE status = 'ok'`);

    // ── Códigos de barras ─────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE product_codes (
        id bigint GENERATED ALWAYS AS IDENTITY,
        code text NOT NULL,
        chain_id integer,
        product_id bigint NOT NULL,
        CONSTRAINT product_codes_pkey PRIMARY KEY (id),
        CONSTRAINT product_codes_chain_id_fkey
          FOREIGN KEY (chain_id) REFERENCES chains (id),
        CONSTRAINT product_codes_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
      )`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX product_codes_code_key
        ON product_codes (code, chain_id) NULLS NOT DISTINCT`);
    await queryRunner.query(
      `CREATE INDEX product_codes_product ON product_codes (product_id)`,
    );

    // ── Precios ───────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE store_groups (
        id integer GENERATED ALWAYS AS IDENTITY,
        fingerprint uuid NOT NULL,
        store_ids integer[] NOT NULL,
        CONSTRAINT store_groups_pkey PRIMARY KEY (id),
        CONSTRAINT store_groups_fingerprint_key UNIQUE (fingerprint),
        CONSTRAINT store_groups_store_ids_check CHECK (cardinality(store_ids) > 0)
      )`);
    await queryRunner.query(`
      CREATE TABLE prices (
        id bigint GENERATED ALWAYS AS IDENTITY,
        product_id bigint NOT NULL,
        group_id integer NOT NULL,
        source_id smallint NOT NULL,
        list_cents bigint NOT NULL,
        promo1_cents bigint,
        promo1_text text,
        promo2_cents bigint,
        promo2_text text,
        url text,
        valid_from date NOT NULL,
        valid_to date,
        checked_at timestamptz,
        CONSTRAINT prices_pkey PRIMARY KEY (id),
        CONSTRAINT prices_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
        CONSTRAINT prices_group_id_fkey
          FOREIGN KEY (group_id) REFERENCES store_groups (id),
        CONSTRAINT prices_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT prices_list_cents_check CHECK (list_cents > 0),
        CONSTRAINT prices_promo1_cents_check CHECK (promo1_cents > 0),
        CONSTRAINT prices_promo2_cents_check CHECK (promo2_cents > 0),
        CONSTRAINT prices_dates_check CHECK (valid_to >= valid_from)
      )`);
    // Un producto tiene un solo precio vigente por grupo de sucursales
    await queryRunner.query(`
      CREATE UNIQUE INDEX prices_current
        ON prices (product_id, group_id, source_id) WHERE valid_to IS NULL`);
    await queryRunner.query(`
      CREATE INDEX prices_history
        ON prices (product_id, valid_from) WHERE valid_to IS NOT NULL`);

    // Para limpiar los grupos que ningún precio usa
    await queryRunner.query(`CREATE INDEX prices_group ON prices (group_id)`);

    // Los precios de hoy, ya resueltos. final_cents: lo que paga cualquiera
    // que compra uno. offer_cents: la oferta que pide algo a cambio.
    await queryRunner.query(`
      CREATE VIEW current_prices WITH (security_invoker = true) AS
      SELECT id, product_id, group_id, source_id, url, valid_from, list_cents,
        LEAST(list_cents,
          CASE WHEN promo1_text ~* '${NEEDS_SOMETHING}' THEN NULL
            ELSE promo1_cents END,
          CASE WHEN promo2_text ~* '${NEEDS_SOMETHING}' THEN NULL
            ELSE promo2_cents END) AS final_cents,
        CASE WHEN promo2_text ~* '${NEEDS_SOMETHING}' THEN promo2_cents
          WHEN promo1_text ~* '${NEEDS_SOMETHING}' THEN promo1_cents
          END AS offer_cents,
        CASE WHEN promo2_text ~* '${NEEDS_SOMETHING}' THEN promo2_text
          WHEN promo1_text ~* '${NEEDS_SOMETHING}' THEN promo1_text
          END AS offer_text
      FROM prices WHERE valid_to IS NULL`);

    // ── Medios de pago ────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE payment_methods (
        id integer GENERATED ALWAYS AS IDENTITY,
        issuer text NOT NULL,
        network text,
        kind text NOT NULL,
        CONSTRAINT payment_methods_pkey PRIMARY KEY (id),
        CONSTRAINT payment_methods_kind_check CHECK
          (kind IN ('credit','debit','wallet','cash'))
      )`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX payment_methods_key
        ON payment_methods (issuer, network, kind) NULLS NOT DISTINCT`);
    await queryRunner.query(`
      CREATE TABLE promotions (
        id bigint GENERATED ALWAYS AS IDENTITY,
        source_id smallint NOT NULL,
        external_id text NOT NULL,
        title text NOT NULL,
        percent_off numeric(5,2),
        installments smallint,
        interest_free boolean,
        cap_cents bigint,
        cap_period text,
        min_cents bigint,
        weekdays smallint[] NOT NULL DEFAULT '{1,2,3,4,5,6,7}',
        channel text NOT NULL DEFAULT 'both',
        valid_from date,
        valid_to date,
        url text,
        terms text,
        CONSTRAINT promotions_pkey PRIMARY KEY (id),
        CONSTRAINT promotions_external_key UNIQUE (source_id, external_id),
        CONSTRAINT promotions_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT promotions_percent_off_check CHECK
          (percent_off > 0 AND percent_off <= 100),
        CONSTRAINT promotions_installments_check CHECK (installments > 0),
        CONSTRAINT promotions_cap_cents_check CHECK (cap_cents > 0),
        CONSTRAINT promotions_min_cents_check CHECK (min_cents > 0),
        CONSTRAINT promotions_cap_period_check CHECK
          (cap_period IN ('purchase','day','week','month','total')),
        CONSTRAINT promotions_channel_check CHECK
          (channel IN ('store','online','both')),
        CONSTRAINT promotions_weekdays_check CHECK
          (cardinality(weekdays) > 0 AND weekdays <@ '{1,2,3,4,5,6,7}'),
        CONSTRAINT promotions_dates_check CHECK (valid_to >= valid_from),
        CONSTRAINT promotions_benefit_check CHECK
          (percent_off IS NOT NULL OR installments IS NOT NULL)
      )`);
    await this.createJoinTable(queryRunner, {
      name: 'promotion_chains',
      owner: ['promotion_id', 'bigint', 'promotions'],
      target: ['chain_id', 'integer', 'chains', 'chain_id'],
      indexes: [
        'IDX_919fcf12f86035dcd24909dfa4',
        'IDX_fa8635d33ea81b44191d6d43c9',
      ],
    });
    await this.createJoinTable(queryRunner, {
      name: 'promotion_payment_methods',
      owner: ['promotion_id', 'bigint', 'promotions'],
      target: ['payment_method_id', 'integer', 'payment_methods', 'method_id'],
      indexes: [
        'IDX_851ede0ee90cbe2766f80fc29e',
        'IDX_ca669ae6332fc2d48d9779b7ac',
      ],
    });

    // ── Duración y fallas ─────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE lifespans (
        id bigint GENERATED ALWAYS AS IDENTITY,
        source_id smallint NOT NULL,
        category_id integer NOT NULL,
        brand_id integer,
        model text,
        years numeric(4,1) NOT NULL,
        sample_size integer,
        region text,
        study_year smallint,
        notes text,
        CONSTRAINT lifespans_pkey PRIMARY KEY (id),
        CONSTRAINT lifespans_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT lifespans_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES categories (id),
        CONSTRAINT lifespans_brand_id_fkey
          FOREIGN KEY (brand_id) REFERENCES brands (id),
        CONSTRAINT lifespans_years_check CHECK (years > 0)
      )`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX lifespans_key
        ON lifespans (category_id, brand_id, model, source_id, study_year)
        NULLS NOT DISTINCT`);
    await queryRunner.query(`
      CREATE TABLE failures (
        id bigint GENERATED ALWAYS AS IDENTITY,
        source_id smallint NOT NULL,
        category_id integer NOT NULL,
        brand_id integer,
        fault text NOT NULL,
        cases integer NOT NULL,
        repaired integer NOT NULL,
        CONSTRAINT failures_pkey PRIMARY KEY (id),
        CONSTRAINT failures_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT failures_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES categories (id),
        CONSTRAINT failures_brand_id_fkey
          FOREIGN KEY (brand_id) REFERENCES brands (id),
        CONSTRAINT failures_cases_check CHECK (cases > 0),
        CONSTRAINT failures_repaired_check CHECK (repaired BETWEEN 0 AND cases)
      )`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX failures_key
        ON failures (category_id, brand_id, fault, source_id)
        NULLS NOT DISTINCT`);

    // ── Usuarios ──────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid NOT NULL,
        email text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT users_pkey PRIMARY KEY (id),
        CONSTRAINT users_email_key UNIQUE (email)
      )`);
    await this.createJoinTable(queryRunner, {
      name: 'user_payment_methods',
      owner: ['user_id', 'uuid', 'users'],
      target: ['payment_method_id', 'integer', 'payment_methods', 'method_id'],
      indexes: [
        'IDX_4cf12135613f4885223c930193',
        'IDX_01cc672cbe110a6619004e430b',
      ],
    });
    await queryRunner.query(`
      CREATE TABLE scans (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        user_id uuid,
        product_id bigint,
        store_id integer,
        entry text NOT NULL,
        price_cents bigint,
        image_path text,
        ai_reading jsonb,
        scanned_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT scans_pkey PRIMARY KEY (id),
        CONSTRAINT scans_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT scans_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL,
        CONSTRAINT scans_store_id_fkey
          FOREIGN KEY (store_id) REFERENCES stores (id),
        CONSTRAINT scans_entry_check CHECK
          (entry IN ('barcode','photo','search')),
        CONSTRAINT scans_price_cents_check CHECK (price_cents > 0)
      )`);
    await queryRunner.query(
      `CREATE INDEX scans_user ON scans (user_id, scanned_at)`,
    );
    await queryRunner.query(`
      CREATE TABLE owned_items (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL,
        product_id bigint NOT NULL,
        price_cents bigint,
        bought_on date NOT NULL,
        warranty_until date,
        receipt_path text,
        ended_on date,
        end_reason text,
        CONSTRAINT owned_items_pkey PRIMARY KEY (id),
        CONSTRAINT owned_items_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT owned_items_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id),
        CONSTRAINT owned_items_price_cents_check CHECK (price_cents > 0),
        CONSTRAINT owned_items_end_reason_check CHECK
          (end_reason IN ('broken','sold','given','lost','replaced')),
        CONSTRAINT owned_items_dates_check CHECK (ended_on >= bought_on),
        CONSTRAINT owned_items_ended_check CHECK
          ((ended_on IS NULL) = (end_reason IS NULL))
      )`);
    await queryRunner.query(
      `CREATE INDEX owned_items_user ON owned_items (user_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX owned_items_product ON owned_items (product_id)`,
    );
    await queryRunner.query(`
      CREATE TABLE item_checks (
        id bigint GENERATED ALWAYS AS IDENTITY,
        item_id uuid NOT NULL,
        status text NOT NULL,
        fault text,
        checked_on date NOT NULL DEFAULT now(),
        CONSTRAINT item_checks_pkey PRIMARY KEY (id),
        CONSTRAINT item_checks_item_id_fkey
          FOREIGN KEY (item_id) REFERENCES owned_items (id) ON DELETE CASCADE,
        CONSTRAINT item_checks_status_check CHECK
          (status IN ('ok','faulty','stopped'))
      )`);
    await queryRunner.query(
      `CREATE INDEX item_checks_item ON item_checks (item_id)`,
    );

    // ── Permisos ──────────────────────────────────────────
    // Supabase publica por internet las tablas del esquema public. Con la
    // protección activa y sin reglas, nadie entra directo: todo pasa por
    // el backend, que se conecta como dueño de las tablas.
    for (const table of [...TABLES, 'migrations']) {
      await queryRunner.query(
        `ALTER TABLE IF EXISTS ${table} ENABLE ROW LEVEL SECURITY`,
      );
    }
  }

  // No recupera las tablas de la primera versión: se vuelven a crear vacías
  // desde el historial de git si hicieran falta
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP VIEW current_prices');
    for (const table of [...TABLES].reverse()) {
      await queryRunner.dropTable(table);
    }
    await queryRunner.query('DROP FUNCTION search_text(text)');
  }

  private async removeOldTables(queryRunner: QueryRunner): Promise<void> {
    // Los precios y productos viejos se vuelven a bajar; las personas no
    for (const table of ['users', 'scans']) {
      if (!(await queryRunner.hasTable(table))) continue;
      const rows = (await queryRunner.query(
        `SELECT 1 FROM ${table} LIMIT 1`,
      )) as unknown[];
      if (rows.length > 0) {
        throw new Error(
          `La tabla vieja "${table}" tiene datos. Guardalos antes de migrar.`,
        );
      }
    }
    for (const table of OLD_TABLES) {
      await queryRunner.dropTable(table, true);
    }
  }

  // Tabla de unión: columna, tipo, tabla y nombre corto para la clave foránea.
  // Los índices llevan el nombre que TypeORM calcula solo: no se puede elegir.
  private async createJoinTable(
    queryRunner: QueryRunner,
    join: {
      name: string;
      owner: [string, string, string];
      target: [string, string, string, string];
      indexes: [string, string];
    },
  ): Promise<void> {
    const [ownerColumn, ownerType, ownerTable] = join.owner;
    const [targetColumn, targetType, targetTable, short] = join.target;
    await queryRunner.query(`
      CREATE TABLE ${join.name} (
        ${ownerColumn} ${ownerType} NOT NULL,
        ${targetColumn} ${targetType} NOT NULL,
        CONSTRAINT ${join.name}_pkey PRIMARY KEY (${ownerColumn}, ${targetColumn}),
        CONSTRAINT ${join.name}_${ownerColumn}_fkey
          FOREIGN KEY (${ownerColumn}) REFERENCES ${ownerTable} (id)
          ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT ${join.name}_${short}_fkey
          FOREIGN KEY (${targetColumn}) REFERENCES ${targetTable} (id)
          ON DELETE CASCADE ON UPDATE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "${join.indexes[0]}" ON ${join.name} (${ownerColumn})`,
    );
    await queryRunner.query(
      `CREATE INDEX "${join.indexes[1]}" ON ${join.name} (${targetColumn})`,
    );
  }
}
