// Los tipos son los del backend: si cambia una respuesta, acá deja de compilar
export type * from '../../../backend/src/account/account.types';
export type * from '../../../backend/src/catalog/catalog.types';
export type * from '../../../backend/src/items/items.types';
export type * from '../../../backend/src/photos/photos.types';

import type {
  ListedProduct,
  ProductResult,
} from '../../../backend/src/catalog/catalog.types';

// Un producto con el precio de un lugar, si se sabe
export type PricedProduct = ProductResult &
  Partial<Pick<ListedProduct, 'here'>>;
