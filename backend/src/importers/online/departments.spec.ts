import { findDepartment } from './departments';

const of = (...path: string[]) => findDepartment(path, null);

describe('findDepartment', () => {
  it('lleva las secciones de cada tienda a los mismos rubros', () => {
    expect(of('Almacén', 'Harinas')).toBe('almacen');
    expect(of('Desayunos y Meriendas', 'Yerbas')).toBe('almacen');
    expect(of('Bebidas c/alcohol', 'Vinos Tintos')).toBe('bebidas');
    expect(of('Lácteos y productos frescos', 'Quesos')).toBe('frescos');
    expect(of('Limpieza', 'Cocina')).toBe('limpieza');
    expect(of('Dermocosmética', 'Rostro')).toBe('perfumeria');
    expect(of('Venta Bajo Receta', 'Sistema Nervioso')).toBe('farmacia');
    expect(of('Mundo Bebé', 'Pañales')).toBe('bebes');
    expect(of('Textil dama', 'Bombachas')).toBe('ropa');
  });

  it('en una sección que mezcla de todo, manda la de adentro', () => {
    expect(of('Hogar', 'Limpieza y desinfección')).toBe('limpieza');
    expect(of('Hogar', 'Ferretería y construcción')).toBe('herramientas');
    expect(of('Electro y tecnología', 'Celulares')).toBe('tecnologia');
    expect(of('Electro y tecnología', 'Climatización')).toBe('electro');
    expect(of('Perfumería y farmacia', 'Farmacia y ortopedia')).toBe(
      'farmacia',
    );
    expect(of('Cuidado Personal', 'Bebés')).toBe('bebes');
    expect(of('Bebés y Niños', 'Juguetería')).toBe('juguetes');
    expect(of('Navidad', 'Turrones')).toBe('almacen');
  });

  it('no se confunde con palabras parecidas', () => {
    expect(of('Fiambreria autoservicio', 'Salame')).toBe('frescos');
    expect(of('Hogar y Alimentos', 'Alimentación Saludable')).toBe('almacen');
    expect(of('Cuidado de la ropa', 'Jabón en polvo')).toBe('limpieza');
  });

  it('un aparato va según lo que es, no según dónde lo pusieron', () => {
    expect(findDepartment(['Hogar', 'Electro'], 'Televisor')).toBe(
      'tecnologia',
    );
    expect(findDepartment(['Bazar'], 'Pava eléctrica')).toBe('electro');
  });

  it('si no se entiende, queda sin rubro', () => {
    expect(of('VARIOS', 'VARIOS')).toBeNull();
    expect(of()).toBeNull();
  });
});
