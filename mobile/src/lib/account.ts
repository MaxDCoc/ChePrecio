export const MIN_PASSWORD = 8;

export const isEmail = (text: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text.trim());

export const emailProblem = (text: string) =>
  isEmail(text) ? null : 'Escribí tu mail completo, como ana@mail.com.';

export const passwordProblem = (text: string) =>
  text.length >= MIN_PASSWORD
    ? null
    : `Tiene que tener ${MIN_PASSWORD} letras o números, o más.`;

// El código del mail se puede pegar con espacios
export const readCode = (text: string) => text.replace(/\D/g, '').slice(0, 10);
export const isCode = (code: string) => code.length >= 6;
