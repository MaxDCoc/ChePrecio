import { thumbnail } from '../image';

it('pide la foto chica a las tiendas que saben achicarla', () => {
  expect(
    thumbnail('https://x.vteximg.com.br/arquivos/ids/94/7793_02.jpg?v=1', 240),
  ).toBe('https://x.vteximg.com.br/arquivos/ids/94-240-240/7793_02.jpg?v=1');
  const other = 'https://otra.com/foto.jpg';
  expect(thumbnail(other, 240)).toBe(other);
});
