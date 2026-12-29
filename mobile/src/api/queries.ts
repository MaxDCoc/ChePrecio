import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  QueryClient,
} from '@tanstack/react-query';
import type { Place } from '@/lib/place';
import { type Filters, toParams } from '@/lib/search';
import { ApiError, get } from './client';
import type {
  BasketShop,
  Branch,
  CategoryResult,
  Comparison,
  Deal,
  Department,
  Experience,
  IssuerPromotions,
  ListedProduct,
  NamedItem,
  PaymentOptions,
  ProductDetail,
  ProductOffers,
  ProductResult,
  PublicConfig,
  SearchOptions,
  SearchPage,
  ShopBrand,
} from './types';

const MINUTE = 60_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Los precios se cargan una vez por día
      staleTime: 10 * MINUTE,
      gcTime: 60 * MINUTE,
      // Si no existe, insistir no sirve
      retry: (count, error) =>
        count < 2 && !(error instanceof ApiError && error.status >= 400),
    },
  },
});

// Tres decimales son unos 100 metros: alcanza para saber qué queda cerca y no
// le cuenta a nadie dónde vive cada uno
export const near = (place: Place) => ({
  lat: place.point && Number(place.point.lat.toFixed(3)),
  lng: place.point && Number(place.point.lng.toFixed(3)),
  km: place.km,
});

export const searchQuery = (text: string, place: Place) =>
  queryOptions({
    queryKey: ['search', text, near(place)],
    queryFn: ({ signal }) =>
      get<ListedProduct[]>(
        '/products',
        { search: text, ...near(place) },
        signal,
      ),
    enabled: text.length >= 2,
    // Mientras busca, quedan los resultados anteriores: no parpadea
    placeholderData: keepPreviousData,
  });

export const categoriesQuery = (search?: string) =>
  queryOptions({
    queryKey: ['categories', search ?? null],
    queryFn: ({ signal }) =>
      get<CategoryResult[]>('/categories', { search }, signal),
    enabled: search === undefined || search.length >= 2,
    placeholderData: search === undefined ? undefined : keepPreviousData,
  });

export const productQuery = (id: string) =>
  queryOptions({
    queryKey: ['product', id],
    queryFn: ({ signal }) => get<ProductDetail>(`/products/${id}`, {}, signal),
  });

// Qué tiene activado el servidor
export const configQuery = queryOptions({
  queryKey: ['config'],
  queryFn: ({ signal }) => get<PublicConfig>('/config', {}, signal),
  staleTime: 60 * MINUTE,
});

export const fetchByBarcode = (code: string) =>
  get<ProductDetail>(`/products/barcode/${code}`);

export const offersQuery = (id: string, place: Place) =>
  queryOptions({
    queryKey: ['offers', id, near(place)],
    queryFn: ({ signal }) =>
      get<ProductOffers>(`/products/${id}/offers`, near(place), signal),
    placeholderData: keepPreviousData,
  });

export const comparisonQuery = (
  categoryId: number,
  place: Place,
  productId?: string,
  size?: number,
) =>
  queryOptions({
    queryKey: ['comparison', categoryId, near(place), productId, size],
    queryFn: ({ signal }) =>
      get<Comparison>(
        `/categories/${categoryId}/comparison`,
        { ...near(place), productId, size },
        signal,
      ),
    placeholderData: keepPreviousData,
  });

// La búsqueda avanzada, de a páginas
export const foundQuery = (filters: Filters, place: Place) => {
  const params = { ...toParams(filters), ...near(place) };
  return infiniteQueryOptions({
    queryKey: ['found', params],
    queryFn: ({ pageParam, signal }) =>
      get<SearchPage>('/search', { ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ total }, pages) =>
      pages.reduce((sum, { items }) => sum + items.length, 0) < total
        ? pages.length + 1
        : undefined,
    placeholderData: keepPreviousData,
  });
};

// Con qué se puede seguir filtrando
export const searchOptionsQuery = (filters: Filters) => {
  const { search, department, categories, brands } = toParams(filters);
  const params = { search, department, categories, brands };
  return queryOptions({
    queryKey: ['search-options', params],
    queryFn: ({ signal }) =>
      get<SearchOptions>('/search/options', params, signal),
    placeholderData: keepPreviousData,
  });
};

// Las sucursales de cerca, o las que están en la calle que se escribió
export const branchesQuery = (
  place: Place,
  chainIds: number[],
  search?: string,
) => {
  const params = {
    ...near(place),
    chains: chainIds.join(',') || undefined,
    search,
  };
  return queryOptions({
    queryKey: ['branches', params],
    queryFn: ({ signal }) => get<Branch[]>('/branches', params, signal),
    placeholderData: keepPreviousData,
  });
};

// Las que ya se eligieron, para saber cómo se llaman
export const chosenBranchesQuery = (ids: number[], place: Place) =>
  queryOptions({
    queryKey: ['chosen-branches', ids, near(place)],
    queryFn: ({ signal }) =>
      get<Branch[]>(
        '/branches',
        { ...near(place), ids: ids.join(',') },
        signal,
      ),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });

// Lo más rebajado, cerca y online. Con "chainIds", solo en esos locales.
// Los rubros elegidos van primero.
export const dealsQuery = (
  place: Place,
  interests: Department[],
  chainIds?: number[],
) => {
  const chains = chainIds?.join(',');
  const departments = [...interests].sort().join(',') || undefined;
  return queryOptions({
    queryKey: ['deals', near(place), chains, departments],
    queryFn: ({ signal }) =>
      get<Deal[]>('/deals', { ...near(place), chains, departments }, signal),
    placeholderData: keepPreviousData,
  });
};

export const shopsQuery = (place: Place) =>
  queryOptions({
    queryKey: ['shops', near(place)],
    queryFn: ({ signal }) => get<ShopBrand[]>('/shops', near(place), signal),
    placeholderData: keepPreviousData,
  });

export const promotionsQuery = () =>
  queryOptions({
    queryKey: ['promotions'],
    queryFn: ({ signal }) =>
      get<IssuerPromotions[]>('/promotions/today', {}, signal),
  });

export const paymentOptionsQuery = () =>
  queryOptions({
    queryKey: ['payment-options'],
    queryFn: ({ signal }) =>
      get<PaymentOptions>('/payment-options', {}, signal),
  });

// Lo que sale la lista entera en cada lugar. "items" es "12:2,34:1".
export const basketQuery = (items: string, place: Place) =>
  queryOptions({
    queryKey: ['basket', items, near(place)],
    queryFn: ({ signal }) =>
      get<BasketShop[]>('/basket', { items, ...near(place) }, signal),
    enabled: items !== '',
    placeholderData: keepPreviousData,
  });

// Lo que contó la gente de los que son de esa marca
export const experienceQuery = (productId: string) =>
  queryOptions({
    queryKey: ['experience', productId],
    queryFn: ({ signal }) =>
      get<Experience>(`/products/${productId}/experience`, {}, signal),
  });

export const brandsQuery = (categoryId: number) =>
  queryOptions({
    queryKey: ['brands', categoryId],
    queryFn: ({ signal }) =>
      get<NamedItem[]>(`/categories/${categoryId}/brands`, {}, signal),
  });

// Lo que ya se ve en la lista alcanza para abrir el producto al instante,
// mientras llega el resto
export function rememberPreview(product: ProductResult) {
  queryClient.setQueryData(['preview', product.id], product);
}

export const findPreview = (id: string) =>
  queryClient.getQueryData<ProductResult>(['preview', id]);
