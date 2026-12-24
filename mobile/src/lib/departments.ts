import type { Department } from '@/api/types';
import type { IconName } from '@/components/Icon';

// Los rubros, con el nombre y el dibujo que se muestran
export const DEPARTMENTS: { id: Department; name: string; icon: IconName }[] = [
  { id: 'almacen', name: 'Almacén', icon: 'food-croissant' },
  { id: 'frescos', name: 'Frescos y lácteos', icon: 'cheese' },
  { id: 'bebidas', name: 'Bebidas', icon: 'bottle-soda-classic-outline' },
  { id: 'limpieza', name: 'Limpieza', icon: 'spray-bottle' },
  { id: 'perfumeria', name: 'Perfumería', icon: 'lotion-outline' },
  { id: 'farmacia', name: 'Farmacia', icon: 'pill' },
  { id: 'bebes', name: 'Bebés', icon: 'baby-bottle-outline' },
  { id: 'mascotas', name: 'Mascotas', icon: 'paw' },
  { id: 'electro', name: 'Electro', icon: 'washing-machine' },
  { id: 'tecnologia', name: 'Tecnología', icon: 'cellphone' },
  { id: 'hogar', name: 'Hogar', icon: 'sofa-outline' },
  { id: 'herramientas', name: 'Herramientas', icon: 'hammer-wrench' },
  { id: 'juguetes', name: 'Juguetes', icon: 'teddy-bear' },
  { id: 'ropa', name: 'Ropa', icon: 'tshirt-crew-outline' },
  { id: 'deportes', name: 'Deportes', icon: 'soccer' },
];

export const departmentName = (id: Department) =>
  DEPARTMENTS.find((one) => one.id === id)?.name ?? id;
