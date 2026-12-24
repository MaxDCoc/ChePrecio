import { fold } from './format';

// El color de cada cadena, para reconocerla de un vistazo. Alcanza con que el
// nombre la contenga: "Carrefour Express", "HiperChangomas".
const COLORS: [name: string, color: string][] = [
  ['carrefour', '#1D54B8'],
  ['changomas', '#12823B'],
  ['farmacity', '#0067B1'],
  ['simplicity', '#8E2A8B'],
  ['cooperativa', '#0B5FA5'],
  ['anonima', '#23408F'],
  ['jumbo', '#0A7A3D'],
  ['disco', '#B3122B'],
  ['vea', '#C8102E'],
  ['coto', '#C4161C'],
  ['fravega', '#5B2A86'],
  ['naldo', '#0B4DA2'],
  ['on city', '#1F1F28'],
  ['toledo', '#B5121B'],
  ['cordiez', '#A8461A'],
  ['axion', '#6D1F7E'],
  ['dia', '#D3142A'],
];
const OTHERS = ['#3A4A7A', '#1F6B5C', '#7A3E63', '#5A5321', '#2F5D86'];

export function brandColor(name: string): string {
  const plain = fold(name);
  const known = COLORS.find(([brand]) =>
    brand === 'dia' ? /\bdia\b/.test(plain) : plain.includes(brand),
  );
  if (known) return known[1];
  const sum = [...plain].reduce((total, c) => total + c.charCodeAt(0), 0);
  return OTHERS[sum % OTHERS.length];
}
