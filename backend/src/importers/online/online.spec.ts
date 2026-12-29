import { classify, translateCategories } from './categories';
import { readCotoRecord } from './coto';
import {
  checkDevice,
  findDurableBranches,
  findDurableCategory,
  findModel,
  sectionKind,
} from './durables';
import { readVtexProduct, type VtexProduct } from './vtex';

function vtexProduct(
  prices: [price: number, list: number, available: number][],
  changes: Partial<VtexProduct> = {},
): VtexProduct {
  return {
    productName: 'Arroz  largo fino Gallo 1 kg',
    brand: 'Gallo',
    categories: ['/Almacén/Arroz/', '/Almacén/'],
    link: 'https://tienda/arroz/p',
    items: [
      {
        itemId: '77',
        ean: '7790070411716',
        images: [{ imageUrl: 'https://tienda/arroz.jpg' }],
        sellers: prices.map(([Price, ListPrice, AvailableQuantity]) => ({
          sellerId: '1',
          commertialOffer: { Price, ListPrice, AvailableQuantity },
        })),
      },
    ],
    ...changes,
  };
}

describe('tiendas VTEX', () => {
  it('lee un producto con descuento', () => {
    expect(readVtexProduct(vtexProduct([[900, 1000, 5]]))).toEqual([
      {
        barcode: '7790070411716',
        storeCode: '77',
        name: 'Arroz largo fino Gallo 1 kg',
        brand: 'Gallo',
        modelField: null,
        path: ['Almacén', 'Arroz'],
        imageUrl: 'https://tienda/arroz.jpg',
        url: 'https://tienda/arroz/p',
        listCents: 100_000,
        promo1Cents: 90_000,
        promo1Text: 'Oferta online',
        promo2Cents: null,
        promo2Text: null,
      },
    ]);
  });

  it('elige el vendedor más barato que tenga stock', () => {
    const [offer] = readVtexProduct(
      vtexProduct([
        [500, 500, 0],
        [0, 0, 10],
        [800, 800, 3],
        [700, 700, 1],
      ]),
    );
    expect(offer.listCents).toBe(70_000);
  });

  it('ignora un precio anterior disparatado', () => {
    const [offer] = readVtexProduct(vtexProduct([[4650, 384298, 1]]));
    expect(offer).toMatchObject({ listCents: 465_000, promo1Cents: null });
  });

  it('un aparato sin código ni modelo no se puede identificar', () => {
    const [read] = readVtexProduct(vtexProduct([[500, 500, 1]]));
    const loose = { ...read, barcode: null };
    expect(classify(loose)).not.toBeNull();
    const device = {
      ...loose,
      name: 'Lavarropas Philco',
      path: ['Lavado', 'Lavarropas'],
    };
    expect(classify(device)).toBeNull();
    expect(classify({ ...device, modelField: 'PHLF64BN' })).not.toBeNull();
  });

  it('una funda en la categoría Lavarropas queda sin categoría', () => {
    const [read] = readVtexProduct(vtexProduct([[500, 500, 1]]));
    const path = ['Lavado', 'Lavarropas'];
    const cover = { ...read, path, name: 'Funda para lavarropas 8 kg' };
    expect(classify(cover)).toMatchObject({
      category: '',
      kind: 'durable',
      isOwnCategory: false,
      model: null,
    });
  });

  it('sin stock no hay oferta', () => {
    expect(readVtexProduct(vtexProduct([[500, 500, 0]]))).toEqual([]);
  });

  it('un electrodoméstico lleva nuestra categoría y su modelo', () => {
    const [offer] = readVtexProduct(
      vtexProduct([[589999, 739999, 1]], {
        productName: 'LAV.PHILCO PHLF64BN 6KG BCO',
        brand: 'Philco',
        categories: ['/Lavado/Lavarropas/'],
      }),
    );
    expect(classify(offer)).toMatchObject({
      category: 'Lavarropas',
      kind: 'durable',
      isOwnCategory: true,
      model: 'PHLF64BN',
    });
  });

  it.each([
    [['Almacén', 'Arroz'], 'Arroz', 'consumable'],
    [['Bebidas', 'Jugos', 'Listos'], 'Jugos: listos', 'consumable'],
    [['Limpieza', 'Lavavajillas'], 'Limpieza: lavavajillas', 'consumable'],
    // Con el mismo nombre estaban el desodorante y el aromatizante de ambientes
    [
      ['Perfumería', 'Desodorantes', 'En aerosol'],
      'Desodorantes: en aerosol',
      'consumable',
    ],
    [
      ['Limpieza', 'Desodorantes de ambiente', 'En aerosol'],
      'Desodorantes de ambiente: en aerosol',
      'consumable',
    ],
    // La gama y la presentación no dicen qué es la cosa
    [
      ['Perfumería', 'Maquillaje', 'Premium', 'Labiales', 'Regular'],
      'Labiales',
      'consumable',
    ],
    [
      ['Perfumería', 'Tratamiento', 'Low Cost', 'Rostro', 'General', 'Regular'],
      'Tratamiento: rostro',
      'consumable',
    ],
    [['Bazar', 'Cafeteras'], 'Bazar: cafeteras', 'durable'],
  ])('clasifica %j', (path, category, kind) => {
    const [offer] = readVtexProduct(vtexProduct([[500, 500, 1]]));
    expect(classify({ ...offer, path })).toMatchObject({
      category,
      kind,
      isOwnCategory: false,
      model: null,
    });
  });
});

describe('Coto', () => {
  const record = (changes: Record<string, string[]> = {}) => ({
    attributes: {
      'record.id': ['00024676-00024676-200'],
      'product.displayName': ['Flan Royal Vainilla  16g'],
      'product.MARCA': ['ROYAL'],
      'product.eanPrincipal': ['7622201705299'],
      'product.category': ['Flanes'],
      'product.LDEPAR': ['ALMACEN'],
      'sku.activePrice': ['1840.000000'],
      'product.dtoDescuentos': [
        JSON.stringify([
          { textoDescuento: '2x1', precioDesc: '920.00' },
          { textoDescuento: '35%Dto', precioDesc: '1196.00' },
        ]),
      ],
      ...changes,
    },
  });

  it('lee el precio y separa los descuentos con condiciones', () => {
    expect(readCotoRecord(record())).toMatchObject([
      {
        barcode: '7622201705299',
        name: 'Flan Royal Vainilla 16g',
        path: ['Almacen', 'Flanes'],
        listCents: 184_000,
        promo1Cents: 119_600,
        promo1Text: '35%Dto',
        promo2Cents: 92_000,
        promo2Text: '2x1',
      },
    ]);
  });

  it('el descuento de la comunidad es solo para sus socios', () => {
    const discount = {
      textoDescuento: '30%',
      precioDesc: '1288.00',
      imagenDescuento: '/img/comunidad.png',
    };
    const [offer] = readCotoRecord(
      record({ 'product.dtoDescuentos': [JSON.stringify([discount])] }),
    );
    expect(offer).toMatchObject({
      promo1Cents: null,
      promo2Cents: 128_800,
      promo2Text: 'Comunidad Coto: 30% de descuento',
    });
  });

  it('un código interno no se toma como universal', () => {
    const [offer] = readCotoRecord(
      record({ 'product.eanPrincipal': ['2800001916595'] }),
    );
    expect(offer).toMatchObject({ barcode: null, storeCode: '24676' });
  });

  it('sin precio no hay oferta', () => {
    expect(readCotoRecord(record({ 'sku.activePrice': ['0.000000'] }))).toEqual(
      [],
    );
  });
});

describe('productos durables', () => {
  it.each([
    [['Electro y tecnología', 'TV y soportes', 'Smart TV'], 'Televisor'],
    [['Electro y Tecno', 'Limpieza Del Hogar', 'Aspiradoras'], 'Aspiradora'],
    [['Climatización', 'Aires Acondicionados', 'Split'], 'Aire acondicionado'],
    [['Informática', 'Impresoras', 'Impresoras Láser'], 'Impresora'],
    [['Informática', 'Impresoras', 'Toners'], null],
    [['Celulares', 'Celulares', 'Cargadores y cables'], null],
    [['Hogar', 'Bazar', 'Cafeteras'], null],
    [['Almacén', 'Arroz'], null],
  ])('%j → %s', (path, category) => {
    expect(findDurableCategory(path)).toBe(category);
  });

  it('elige la rama más específica del árbol', () => {
    const leaf = (id: number, name: string) => ({ id, name, children: [] });
    const tree = [
      {
        id: 1,
        name: 'Celulares',
        children: [leaf(2, 'Celulares libres'), leaf(3, 'Fundas')],
      },
      { id: 4, name: 'Lavado', children: [leaf(5, 'Lavarropas')] },
    ];
    expect(findDurableBranches(tree)).toEqual(['/1/2/', '/4/5/']);
  });

  it.each([
    ['LAV.SMARTLIFE SL-WM26I065 6,5K', 'SLWM26I065'],
    ['Lavarropas Lg Wt11wvtb 10.5 Blanco', 'WT11WVTB'],
    ['Lavarropas 9kg 1400RPM Blanco Inverter', null],
    ['Heladera 340LTS 220V', null],
  ])('modelo de "%s"', (name, model) => {
    expect(findModel(name)).toBe(model);
  });

  it.each([
    ['Almacén', 'consumable'],
    ['Hogar y Alimentos', 'consumable'],
    ['Medicamentos Venta Libre', 'consumable'],
    ['PEQUEÑOS ELECTRODOMESTICOS', 'durable'],
    ['LINEA BLANCA', 'durable'],
  ])('la sección "%s" es de algo %s', (section, kind) => {
    expect(sectionKind(section)).toBe(kind);
  });
});

describe('remedios', () => {
  const [offer] = readVtexProduct(vtexProduct([[500, 500, 1]]));
  it.each([
    [['Venta Bajo Receta', 'Sistema Nervioso'], 'Medicamentos con receta'],
    [
      ['Salud y Farmacia', 'Medicamentos Venta Libre', 'Digestivos'],
      'Medicamentos de venta libre',
    ],
  ])('%j → %s', (path, category) => {
    const name = 'Ibuprofeno 600 mg x 10 comprimidos';
    expect(classify({ ...offer, name, path })).toMatchObject({
      category,
      isMedicine: true,
    });
  });

  it('una crema de farmacia no es un remedio', () => {
    const path = ['Dermocosmética', 'Cremas'];
    expect(classify({ ...offer, path })?.isMedicine).toBe(false);
  });
});

describe('checkDevice', () => {
  it.each([
    ['Lavarropas', 'LAV.PHILCO PHLF64BN 6KG BCO', 'device'],
    ['Aire acondicionado', 'A.A.SP HYUNDAI HY11INV-3200FC', 'device'],
    ['Heladera', 'HELA.MIDEA MDRT645MTE46ADW 470L INOX.', 'device'],
    ['Celular', 'Honor Magic 6 Lite 8+256GB', 'device'],
    ['Celular', 'Bicicleta Todo Terreno Rodado 29', 'something else'],
    ['Celular', 'Notebook Lenovo 8GB 512GB', 'something else'],
    ['Lavarropas', 'Funda para Lavarropas Electrolux', 'something else'],
    ['Aspiradora', 'Tubo extensible Aspiradora Samsung', 'something else'],
    ['Aspiradora', 'Carcasa roja Aspiradora Samsung', 'something else'],
    ['Aspiradora', 'Depósito de Residuos De Aspiradora', 'something else'],
    ['Aspiradora', 'Cepillo Barre Alfombras Aspiradora', 'something else'],
    ['Secador de pelo', 'Cepillo Secador Revlon 800W', 'device'],
    ['Tablet', 'Teclado Logitech para Tablet', 'something else'],
    ['Calefactor', 'CALEFÓN PHILCO 14 L TIRO FORZADO', 'something else'],
    ['Televisor', 'Combo Smart TV RCA 55" + Soporte', 'not comparable'],
    ['Monitor', 'Reacondicionado Dell E2011HC', 'not comparable'],
  ])('%s: "%s" → %s', (category, name, expected) => {
    expect(checkDevice(category, name)).toBe(expected);
  });
});

describe('traducción de categorías', () => {
  const offers = (category: string, ...current: (string | null)[]) =>
    inSection(category, category, ...current);
  const inSection = (
    section: string,
    category: string,
    ...current: (string | null)[]
  ) =>
    current.map((name) => ({
      section,
      category,
      current: name,
      isOwnCategory: false,
    }));

  it('usa la categoría donde ya está la mayoría', () => {
    const mate = 'Yerba mate';
    const result = translateCategories(
      offers('Hierbas', mate, mate, mate, 'Té', null),
      [mate, 'Té'],
    );
    expect(result.get('Hierbas')).toBe(mate);
  });

  it('no repite una categoría por un plural o una mayúscula', () => {
    const result = translateCategories(
      [
        ...offers('Aerosol', null),
        ...offers('Aerosoles', null, null, null),
        ...offers('Conservas De Pescados', null, null, null),
      ],
      ['Conservas de pescado'],
    );
    expect(Object.fromEntries(result)).toEqual({
      Aerosol: 'Aerosoles',
      Aerosoles: 'Aerosoles',
      'Conservas De Pescados': 'Conservas de pescado',
    });
  });

  it('no crea una categoría para uno o dos productos', () => {
    expect(translateCategories(offers('Aceite dendé', null), []).size).toBe(0);
  });

  it('el helado en polvo no decide por los helados del freezer', () => {
    const powder = 'Postres y flanes en polvo';
    const result = translateCategories(
      [
        ...inSection('Repostería / Helados', 'Helados', powder, powder, powder),
        ...inSection('Congelados / Helados', 'Helados', null, null, null, null),
      ],
      [powder],
    );
    expect(Object.fromEntries(result)).toEqual({
      'Repostería / Helados': powder,
      'Congelados / Helados': 'Helados',
    });
  });

  it('tres productos no deciden por una sección de cien', () => {
    const unknown = Array<null>(97).fill(null);
    const result = translateCategories(
      offers('Estantería', 'Medias', 'Medias', 'Medias', ...unknown),
      ['Medias'],
    );
    expect(result.get('Estantería')).toBe('Estantería');
  });

  it('una sección muy chica sigue a las otras con el mismo nombre', () => {
    const result = translateCategories(
      [
        ...inSection('Bazar / Bolsas', 'Bolsas', null, null),
        ...inSection('Librería / Bolsas', 'Bolsas', null, null),
      ],
      [],
    );
    expect([...result.values()]).toEqual(['Bolsas', 'Bolsas']);
  });
});

describe('secciones que solo dicen para quién es', () => {
  const [offer] = readVtexProduct(vtexProduct([[500, 500, 1]]));
  it.each([
    ['Ojota Dama Havaianas Slim', 'Ojotas'],
    ['Media Soquete Dama Mj-8', 'Medias'],
    ['Soq.Caballero Liso', 'Medias'],
    ['Franciscana Niña', 'Calzado y marroquineria: dama'],
  ])('%s → %s', (name, category) => {
    const path = ['Calzado y marroquineria', 'Dama'];
    expect(classify({ ...offer, name, path })?.category).toBe(category);
  });
});
