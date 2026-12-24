import { emailProblem, isCode, passwordProblem, readCode } from '../account';

it('acepta un mail completo y una contraseña de 8 o más', () => {
  expect(emailProblem(' ana@mail.com ')).toBeNull();
  expect(emailProblem('ana@mail')).not.toBeNull();
  expect(emailProblem('')).not.toBeNull();
  expect(passwordProblem('12345678')).toBeNull();
  expect(passwordProblem('1234567')).not.toBeNull();
});

it('lee el código aunque se pegue con espacios', () => {
  expect(readCode(' 123 456\n')).toBe('123456');
  expect(isCode('12345')).toBe(false);
  expect(isCode('123456')).toBe(true);
});
