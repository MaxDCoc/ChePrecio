import { Linking } from 'react-native';

// Una tienda online se abre en el producto; una sucursal, en el mapa
interface Spot {
  url?: string | null;
  lat: number | null;
  lng: number | null;
}

export function openOffer(offer: Spot) {
  const url =
    offer.url ??
    `https://www.google.com/maps/search/?api=1&query=${offer.lat},${offer.lng}`;
  void Linking.openURL(url).catch(() => {});
}
