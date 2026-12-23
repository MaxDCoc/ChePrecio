# ChePrecio

App para comprar mejor en Argentina. Buscás un producto por su nombre o por su
código de barras y te contesta dos preguntas:

- **¿Dónde está más barato?** Las sucursales cerca tuyo, las tiendas online y las
  promos de hoy con tarjetas y billeteras.
- **¿Cuál me conviene?** Lo que se consume, por kilo o por litro. Lo que dura, por
  año de uso: un lavarropas más caro puede salir menos si dura más.

## Stack

- **Backend:** NestJS + TypeORM + Supabase (PostgreSQL)
- **Mobile:** React Native + Expo
- **IA:** Claude Vision API
- **Datos:** SEPA / Precios Claros, tiendas online, MODO y estudios de vida útil
  (el detalle, en [docs/base-de-datos.md](docs/base-de-datos.md))
- **CI/CD:** GitHub Actions + Railway

## Estructura

cheprecio/
├── backend/   → API REST en NestJS
└── mobile/    → App React Native con Expo

## Cómo correr en desarrollo

### Backend
cd backend
npm run start:dev

### Mobile
cd mobile
npx expo start

La app busca el backend en la misma computadora, en el puerto 3000. Para usar
otro: `EXPO_PUBLIC_API_URL=https://…/api npx expo start`. Con `w` se abre en el
navegador, donde el código de barras se escribe en vez de leerse con la cámara.
