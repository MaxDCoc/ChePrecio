// test/sepa-fixture.ts
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { buffer } from 'stream/consumers';
import { ZipFile } from 'yazl';

export interface FakeChain {
  comercio: number;
  banderas: [number, string][];
  updated: string;
  // [bandera, sucursal, latitud, longitud]
  stores: [number, string, string, string][];
  prices: string[];
}

// Una fila de productos.csv con lo mínimo
export function price(
  place: string,
  code: string,
  list: string,
  extra: {
    ean?: 0 | 1;
    name?: string;
    brand?: string;
    promo?: [string, string];
  } = {},
): string {
  const { ean = 1, name = 'YERBA 500 GR', brand = 'MARCA' } = extra;
  const [promo, text] = extra.promo ?? ['', ''];
  return `${place}|${code}|${ean}|${name}|1|UNI|${brand}|${list}|${list}|1|UNI|${promo}|${text}||`;
}

// Arma un ZIP con la misma forma que el del SEPA: un ZIP por cadena adentro
export async function sepaZip(date: string, chains: FakeChain[]) {
  const outer = new ZipFile();
  for (const chain of chains) {
    const inner = new ZipFile();
    const add = (name: string, header: string, rows: string[]) =>
      inner.addBuffer(
        Buffer.from(
          `\uFEFF${[header, ...rows].join('\r\n')}\r\n\r\nÚltima actualización: ${chain.updated}T03:00:00-03:00\r\n`,
        ),
        name,
      );
    add(
      'comercio.csv',
      'id_comercio|id_bandera|comercio_cuit|comercio_razon_social|comercio_bandera_nombre|comercio_bandera_url|comercio_ultima_actualizacion|comercio_version_sepa',
      chain.banderas.map(
        ([id, name]) =>
          `${chain.comercio}|${id}|30|S.A.|${name}|www|2017-01-01T00:00:00-03:00|1.0`,
      ),
    );
    add(
      'sucursales.csv',
      'id_comercio|id_bandera|id_sucursal|sucursales_nombre|sucursales_tipo|sucursales_calle|sucursales_numero|sucursales_latitud|sucursales_longitud|sucursales_observaciones|sucursales_barrio|sucursales_codigo_postal|sucursales_localidad|sucursales_provincia',
      chain.stores.map(
        ([bandera, id, lat, lng]) =>
          `${chain.comercio}|${bandera}|${id}|Local ${id}|Supermercado|Calle|1|${lat}|${lng}|||8000|Bahía Blanca|AR-B`,
      ),
    );
    add(
      'productos.csv',
      'id_comercio|id_bandera|id_sucursal|id_producto|productos_ean|productos_descripcion|productos_cantidad_presentacion|productos_unidad_medida_presentacion|productos_marca|productos_precio_lista|productos_precio_referencia|productos_cantidad_referencia|productos_unidad_medida_referencia|productos_precio_unitario_promo1|productos_leyenda_promo1|productos_precio_unitario_promo2|productos_leyenda_promo2',
      chain.prices.map((row) => `${chain.comercio}|${row}`),
    );
    inner.end();
    outer.addBuffer(
      await buffer(inner.outputStream),
      `${date}/sepa_1_comercio-sepa-${chain.comercio}_${date}_01-05-08.zip`,
    );
  }
  outer.end();
  const folder = await mkdtemp(join(tmpdir(), 'cheprecio-sepa-'));
  const path = join(folder, `sepa_${date}.zip`);
  await writeFile(path, await buffer(outer.outputStream));
  return { path, remove: () => rm(folder, { recursive: true }) };
}
