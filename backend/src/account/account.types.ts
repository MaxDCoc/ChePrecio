import type { Department } from '../catalog/catalog.types';

// Lo que la app necesita para que alguien se registre o ingrese. Son datos
// públicos: con ellos nadie puede leer nada de nadie.
export interface PublicConfig {
  authUrl: string;
  authKey: string;
  // ¿Se pueden reconocer productos por foto?
  hasPhotos: boolean;
}

export interface SavedFavorite {
  id: string;
  // Lo que salía al guardarlo
  cents: number;
  savedAt: string;
  // Avisar recién cuando salga esto o menos
  targetCents: number | null;
}

export interface SavedItem {
  id: string;
  quantity: number;
}

export interface SavedAppearance {
  mode: 'light' | 'dark' | 'auto';
  light: string;
  dark: string;
}

// Lo que cada uno eligió, para tenerlo igual en todos sus dispositivos. La
// ubicación no está a propósito: queda solo en el teléfono.
export interface UserSettings {
  payments?: string[];
  interests?: Department[];
  favorites?: SavedFavorite[];
  basket?: SavedItem[];
  appearance?: SavedAppearance;
}
