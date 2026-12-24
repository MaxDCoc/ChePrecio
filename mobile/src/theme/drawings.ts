// Los dibujos de las camisetas, hechos con cuentas: son caminos de SVG

const f = (n: number) => n.toFixed(1);

// El sol de la bandera: 32 rayos, uno recto y uno ondulado
export function sunRays(
  center: number,
  inner: number,
  outer: number,
  base = 0.47,
): string {
  let path = '';
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const half = inner * Math.sin(Math.PI / 16) * base;
    const at = (r: number, side: number) =>
      `${f(center + r * sin + side * cos)} ${f(center - r * cos + side * sin)}`;
    if (i % 2 === 0) {
      path += `M${at(inner - 1, -half)}L${at(outer, 0)}L${at(inner - 1, half)}Z`;
      continue;
    }
    const left: string[] = [];
    const right: string[] = [];
    const length = (outer - inner) * 0.95;
    for (let k = 0; k <= 9; k++) {
      const t = k / 9;
      const wave = half * 0.85 * Math.sin(t * Math.PI * 2) * (0.35 + 0.65 * t);
      const width = half * (1 - t) ** 0.75;
      left.push(at(inner - 1 + length * t, wave - width));
      right.unshift(at(inner - 1 + length * t, wave + width));
    }
    path += `M${left.join('L')}L${right.join('L')}Z`;
  }
  return path;
}

// El mismo sol, enorme, para el fondo: los rayos salen del centro
export function sunBeams(radius: number): string {
  let path = '';
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16;
    const half = Math.PI / 66;
    const at = (r: number, a: number) =>
      `${f(radius + r * Math.sin(a))} ${f(radius - r * Math.cos(a))}`;
    if (i % 2 === 0) {
      path += `M${at(0, 0)}L${at(radius, angle - half)}L${at(radius, angle + half)}Z`;
      continue;
    }
    const left: string[] = [];
    const right: string[] = [];
    for (let k = 0; k <= 40; k++) {
      const r = (radius * k) / 40;
      const wave = 0.03 * Math.sin((k * 750) / 40 / 48);
      left.push(at(r, angle - half + wave));
      right.unshift(at(r, angle + half + wave));
    }
    path += `M${left.join('L')}L${right.join('L')}Z`;
  }
  return path;
}

// Los costados de 2006: una curva que entra y se abre abajo
export function sideCurves(
  width: number,
  height: number,
  // En porcentaje del ancho: arriba, el medio y abajo
  [top, middle, bottom]: [number, number, number],
) {
  const x = (percent: number) => f((percent * width) / 100);
  const y = (percent: number) => f((percent * height) / 100);
  const curve = (at: (percent: number) => string) =>
    `M${at(top)} 0C${at(top + (middle - top) * 0.95)} ${y(14)} ${at(middle + 0.3)} ${y(30)} ${at(middle)} ${y(48)}C${at(middle - 0.4)} ${y(66)} ${at((middle + bottom) / 2)} ${y(84)} ${at(bottom)} ${y(100)}`;
  const mirror = (percent: number) => x(100 - percent);
  return {
    lines: [curve(x), curve(mirror)],
    sides: [`${curve(x)}H0V0Z`, `${curve(mirror)}H${f(width)}V0Z`],
  };
}

function random(seed: number) {
  let state = seed;
  return () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
}

export interface Stroke {
  path: string;
  color: string;
}

// Las pinceladas violetas de Qatar, que suben desde abajo
export function brushStrokes(
  width: number,
  height: number,
  count: number,
  colors: string[],
  [min, max]: [number, number],
): Stroke[] {
  const next = random(77);
  return Array.from({ length: count }, (_, i) => {
    const x = ((i + 0.5) / count) * width + (next() - 0.5) * 9;
    const h = height * (min + (max - min) * next() ** 1.3);
    const w = (width / count) * (0.9 + next() * 1.1);
    return { x, h, w, color: colors[Math.floor(next() * colors.length)] };
  })
    .sort((a, b) => b.h - a.h)
    .map(({ x, h, w, color }) => {
      const y = height - h;
      const k = w / 2;
      return {
        color,
        path:
          `M${f(x - k)} ${f(height)}L${f(x - k)} ${f(y + h * 0.42)}` +
          `C${f(x - k)} ${f(y + h * 0.2)} ${f(x - k * 0.2)} ${f(y + h * 0.16)} ${f(x)} ${f(y)}` +
          `C${f(x + k * 0.5)} ${f(y + h * 0.22)} ${f(x + k)} ${f(y + h * 0.26)} ${f(x + k)} ${f(y + h * 0.5)}` +
          `L${f(x + k)} ${f(height)}Z`,
      };
    });
}

// Fileteado porteño: una voluta que se afina, con hojas
export interface Scroll {
  leaves: string;
  veins: string;
  ribbon: string;
  shine: string;
  ball: { x: number; y: number; r: number };
  size: number;
}

function scroll(
  cx: number,
  cy: number,
  size: number,
  turn: number,
  side: number,
): Scroll {
  const STEPS = 46;
  const at = (t: number) => {
    const angle = turn + side * t * 1.55 * 2 * Math.PI;
    const r = size * Math.exp(-1.75 * t);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle), angle };
  };
  const outer: string[] = [];
  const inner: string[] = [];
  const middle: string[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const { x, y, angle } = at(t);
    const w =
      size *
      0.13 *
      Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.03)) ** 0.7 *
      (1 - t * 0.55);
    outer.push(`${f(x + w * Math.cos(angle))} ${f(y + w * Math.sin(angle))}`);
    inner.unshift(
      `${f(x - w * Math.cos(angle))} ${f(y - w * Math.sin(angle))}`,
    );
    middle.push(`${f(x)} ${f(y)}`);
  }
  let leaves = '';
  let veins = '';
  for (let i = 0; i < 6; i++) {
    const t = 0.02 + (i / 6) * 0.62;
    const { x, y, angle } = at(t);
    const length = size * (0.98 - t * 0.85);
    const back = angle - side * (Math.PI / 2 - 0.1);
    const p = (l: number, open: number) =>
      `${f(x + length * l * Math.cos(back + side * open))} ${f(y + length * l * Math.sin(back + side * open))}`;
    leaves += `M${f(x)} ${f(y)}C${p(0.42, 1.25)} ${p(0.78, 0.95)} ${p(1, 0.62)}C${p(0.86, 0.6)} ${p(0.6, 0.2)} ${p(0.42, -0.1)}Z`;
    veins += `M${p(0.12, 0.6)}Q${p(0.5, 0.72)} ${p(0.86, 0.64)}`;
  }
  const end = at(1);
  return {
    leaves,
    veins,
    ribbon: `M${outer.join('L')}L${inner.join('L')}Z`,
    shine: `M${middle.slice(3, STEPS - 8).join('L')}`,
    ball: { x: end.x, y: end.y, r: size * 0.085 },
    size,
  };
}

// Dos volutas enfrentadas arman cada ramo, sobre un lienzo de 400 × 520
export const FILETEADO = { width: 400, height: 520 };
export const scrolls = (): Scroll[] =>
  (
    [
      [96, 92, 78, 2.5, 1],
      [214, 62, 56, 0.4, -1],
      [322, 128, 84, 3.6, -1],
      [58, 236, 62, 5.4, -1],
      [186, 216, 88, 1.2, 1],
      [352, 292, 66, 1.9, 1],
      [92, 372, 86, 3.9, 1],
      [246, 352, 72, 5.7, -1],
      [374, 432, 70, 3.1, -1],
      [178, 468, 74, 0.9, -1],
      [30, 492, 56, 2.2, 1],
      [292, 500, 58, 4.2, 1],
      [388, 36, 50, 1.4, 1],
      [18, 20, 48, 0.6, -1],
    ] as const
  ).map(([x, y, size, turn, side]) => scroll(x, y, size, turn, side));
