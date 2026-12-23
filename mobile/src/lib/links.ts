import { Linking } from 'react-native';
import type { Offer } from '@/api/types';

// Una tienda online se abre en el producto; una sucursal, en el mapa
export function openOffer(offer: Offer) {
  const url =
    offer.url ??
    `https://www.google.com/maps/search/?api=1&query=${offer.lat},${offer.lng}`;
  void Linking.openURL(url).catch(() => {});
}
