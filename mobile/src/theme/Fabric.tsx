import { memo, type ReactElement, type ReactNode, useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Pattern,
  Rect,
  Stop,
} from 'react-native-svg';
import {
  brushStrokes,
  FILETEADO,
  type Scroll,
  scrolls,
  sideCurves,
} from './drawings';
import type { Band, ThemeKey } from './themes';

// La tela de cada camiseta, dibujada al tamaño justo de donde va: arriba, en
// las ofertas, y en la puerta "Para rato".

interface Box {
  width: number;
  height: number;
  // Los degradados y las tramas llevan un nombre que no se puede repetir
  id: string;
}

// Franjas verticales, en porcentaje del ancho
const stripes = ({ width, height }: Box, color: string, at: number[][]) =>
  at.map(([from, to]) => (
    <Rect
      key={`${color}${from}`}
      x={(from * width) / 100}
      width={((to - from) * width) / 100}
      height={height}
      fill={color}
    />
  ));

// Vivos finos en los dos costados, en puntos desde el borde
const edges = (
  { width, height }: Box,
  at: [color: string, from: number, to: number][],
) =>
  at.flatMap(([color, from, to]) => [
    <Rect
      key={`l${from}`}
      x={from}
      width={to - from}
      height={height}
      fill={color}
    />,
    <Rect
      key={`r${from}`}
      x={width - to}
      width={to - from}
      height={height}
      fill={color}
    />,
  ]);

// Rayas iguales que se repiten cada tantos puntos
function pinstripes(
  { width, height }: Box,
  color: string,
  period: number,
  from: number,
) {
  const count = Math.ceil(width / period);
  let path = '';
  for (let i = 0; i < count; i++) {
    path += `M${i * period + from} 0h${period - from}v${height}h${from - period}Z`;
  }
  return <Path d={path} fill={color} />;
}

const dots = ({ width, height, id }: Box, color: string) => (
  <>
    <Defs>
      <Pattern id={`${id}d`} width={9} height={9} patternUnits="userSpaceOnUse">
        <Circle cx={4.5} cy={4.5} r={1.6} fill={color} />
      </Pattern>
    </Defs>
    <Rect width={width} height={height} fill={`url(#${id}d)`} />
  </>
);

// Rombos en columnas, pegados al borde derecho
function diamonds(
  { width, height }: Box,
  color: string,
  w: number,
  h: number,
  columns: number,
) {
  let path = '';
  for (let c = 0; c < columns; c++) {
    for (let y = 0; y < height; y += h) {
      path += `M${width - c * w - w / 2} ${y}l${w / 2} ${h / 2}l${-w / 2} ${h / 2}l${-w / 2} ${-h / 2}Z`;
    }
  }
  return <Path d={path} fill={color} />;
}

// Un color que se va apagando hacia la derecha: deja ver el dibujo de ese lado
const fade = (
  { width, height, id }: Box,
  color: string,
  stops: [at: number, opacity: number][],
) => (
  <>
    <Defs>
      <LinearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="0">
        {stops.map(([at, opacity]) => (
          <Stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />
        ))}
      </LinearGradient>
    </Defs>
    <Rect width={width} height={height} fill={`url(#${id}f)`} />
  </>
);

// Las tres franjas de 2026: tres celestes y un borde azul marino
const shaded = (
  { width, height, id }: Box,
  at: number[][],
  [border, dark, pale]: [string, string, string],
) => (
  <>
    <Defs>
      <LinearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2="0">
        <Stop offset={0} stopColor={dark} />
        <Stop offset={0.5} stopColor={pale} />
        <Stop offset={1} stopColor={dark} />
      </LinearGradient>
    </Defs>
    {at.map(([from, to]) => {
      const x = (from * width) / 100;
      const w = ((to - from) * width) / 100;
      const edge = w * 0.05;
      return (
        <G key={from}>
          <Rect x={x} width={w} height={height} fill={border} />
          <Rect
            x={x + edge}
            width={w - edge * 2}
            height={height}
            fill={`url(#${id}t)`}
          />
        </G>
      );
    })}
  </>
);

const curves = (
  { width, height }: Box,
  at: [number, number, number],
  side: string,
  lines: [color: string, width: number][],
) => {
  const { sides, lines: paths } = sideCurves(width, height, at);
  return (
    <>
      <Path d={sides.join('')} fill={side} />
      {lines.map(([color, w]) => (
        <Path
          key={color}
          d={paths.join('')}
          fill="none"
          stroke={color}
          strokeWidth={w}
        />
      ))}
    </>
  );
};

// Una sola curva del lado derecho, para la puerta
const rightCurve = (
  { width, height }: Box,
  lines: [color: string, width: number, x: number][],
) =>
  lines.map(([color, w, x]) => {
    const at = (percent: number) => ((x + percent) * width) / 100;
    return (
      <Path
        key={color}
        d={`M${at(-8)} 0C${at(-2)} ${height * 0.2} ${at(0.5)} ${height * 0.46} ${at(-2)} ${height * 0.68}C${at(-3.5)} ${height * 0.82} ${at(-2)} ${height * 0.92} ${at(2)} ${height}`}
        fill="none"
        stroke={color}
        strokeWidth={w}
      />
    );
  });

const VIOLETS = ['#4931BA', '#5B3DCB', '#6F4CDA', '#7F58E2'];
const LILACS = ['#BD97FF', '#D0B3FF', '#B78DFB'];

// Las pinceladas se repiten de a tramos, siempre pegadas abajo
function brush(
  { width, height }: Box,
  tile: number,
  count: number,
  colors: string[],
  reach: [number, number],
) {
  const strokes = brushStrokes(tile, height, count, colors, reach);
  return Array.from({ length: Math.ceil(width / tile) }, (_, i) => (
    <G key={i} x={i * tile}>
      {strokes.map((stroke, n) => (
        <Path key={n} d={stroke.path} fill={stroke.color} />
      ))}
    </G>
  ));
}

let cachedScrolls: Scroll[] | undefined;

function fileteado(
  { width, height }: Box,
  [a, b, light, d]: [string, string, string, string],
  zoom = 1,
) {
  cachedScrolls ??= scrolls();
  const scale =
    Math.max(width / FILETEADO.width, height / FILETEADO.height) * zoom;
  const x = (width - FILETEADO.width * scale) / 2;
  return (
    <G transform={`translate(${x} 0) scale(${scale})`}>
      {cachedScrolls.map((one, i) => {
        const main = i % 3 === 1 ? b : a;
        const leaf = i % 3 === 1 ? a : i % 2 ? d : b;
        return (
          <G key={i}>
            <Path d={one.leaves} fill={leaf} />
            <Path
              d={one.veins}
              fill="none"
              stroke={light}
              strokeOpacity={0.7}
              strokeWidth={one.size * 0.02}
              strokeLinecap="round"
            />
            <Path d={one.ribbon} fill={main} />
            <Circle
              cx={one.ball.x}
              cy={one.ball.y}
              r={one.ball.r}
              fill={main}
            />
            <Path
              d={one.shine}
              fill="none"
              stroke={light}
              strokeWidth={one.size * 0.028}
              strokeLinecap="round"
            />
          </G>
        );
      })}
    </G>
  );
}

type Draw = (box: Box) => ReactNode;

const CHESTS: Partial<Record<ThemeKey, Draw>> = {
  h78: (box) =>
    stripes(box, '#9CC7F8', [
      [27, 38],
      [62, 73],
    ]),
  h86: (box) => (
    <>
      {stripes(box, '#B3D9FC', [[0, 100]])}
      {stripes(box, '#D3E9FE', [
        [20, 38],
        [62, 80],
      ])}
      {dots(box, 'rgba(255, 255, 255, 0.95)')}
    </>
  ),
  h98: (box) => (
    <>
      {stripes(box, '#B5D9FA', [[0, 100]])}
      {stripes(box, '#74B6F6', [
        [16, 30],
        [42, 58],
        [70, 84],
      ])}
      {edges(box, [
        ['#FFFFFF', 0, 4],
        ['#74B6F6', 4, 8],
        ['#FFFFFF', 8, 11],
      ])}
    </>
  ),
  h06: (box) => (
    <>
      {stripes(box, '#FFF5DC', [[0, 100]])}
      {stripes(box, '#A6D0F4', [
        [9, 25],
        [41, 59],
        [75, 91],
      ])}
      {curves(box, [1.2, 3, 7], '#FFFFFF', [['#D29A1E', 5]])}
    </>
  ),
  h22: (box) =>
    stripes(box, '#A9D5FB', [
      [13, 30],
      [41.5, 58.5],
      [70, 87],
    ]),
  h26: (box) => (
    <>
      {stripes(box, '#E4F2FD', [[0, 100]])}
      {shaded(
        box,
        [
          [7, 30],
          [39, 61],
          [70, 93],
        ],
        ['#3E74BE', '#5BA6E6', '#B4DFF9'],
      )}
    </>
  ),
  a86: (box) => pinstripes(box, '#2F63F2', 52, 26),
  a94: (box) => (
    <>
      {diamonds(box, '#0B0D14', 28, 40, Math.ceil(box.width / 28))}
      {fade(box, '#1238D6', [
        [0.34, 1],
        [0.78, 0],
      ])}
    </>
  ),
  a98: (box) =>
    edges(box, [
      ['#FFFFFF', 0, 4],
      ['#8CC8F6', 4, 10],
    ]),
  a06: (box) => (
    <>
      {pinstripes(box, '#2E37A4', 15, 13)}
      {curves(box, [0.8, 2.3, 11], '#8CC8F6', [
        ['#FFFFFF', 9],
        ['#E5B23C', 5],
      ])}
    </>
  ),
  a22: (box) => brush(box, 400, 34, VIOLETS, [0.38, 0.88]),
  a26: (box) => (
    <>
      {fileteado(box, ['#3038C4', '#2272C0', '#74B2EC', '#5A3ABC'])}
      {fade(box, '#000000', [
        [0.12, 0.62],
        [0.46, 0.4],
        [0.86, 0],
      ])}
    </>
  ),
};

const DOORS: Partial<Record<ThemeKey, Draw>> = {
  h78: (box) => stripes(box, '#8CBDF6', [[40, 60]]),
  h86: (box) => dots(box, '#D9ECFE'),
  h06: (box) =>
    rightCurve(box, [
      ['#D9A93A', 3, 96],
      ['#7A5E1C', 2, 92],
    ]),
  h22: (box) => stripes(box, '#DDEEFE', [[36, 64]]),
  h26: (box) => shaded(box, [[58, 94]], ['#30509A', '#2A478F', '#3A64B0']),
  a86: (box) => pinstripes(box, '#E3EBFF', 36, 18),
  a94: (box) => diamonds(box, '#081B78', 20, 28, 1),
  a98: ({ width, height }) => (
    <>
      <Rect x={width - 13} width={6} height={height} fill="#0A0B47" />
      <Rect x={width - 7} width={7} height={height} fill="#FFFFFF" />
    </>
  ),
  a06: (box) => (
    <>
      {pinstripes(box, '#28309A', 15, 13)}
      {rightCurve(box, [
        ['#E5B23C', 4, 97],
        ['#8CC8F6', 2.5, 93],
      ])}
    </>
  ),
  a22: (box) => brush(box, 200, 14, LILACS, [0.4, 1]),
  a26: (box) => (
    <>
      {fileteado(box, ['#4A52F2', '#46A0F6', '#D2ECFF', '#7D55E8'], 1.5)}
      {fade(box, '#000000', [
        [0.4, 1],
        [0.8, 0.3],
      ])}
    </>
  ),
};

// El encabezado de otro color, con su punta: el cuello de la camiseta
const HEADS: Partial<
  Record<ThemeKey, (width: number, head: number) => ReactElement>
> = {
  h98: (width, head) => (
    <>
      <Path
        d={`M0 ${head}H${width}L${width / 2} ${head + 19}Z`}
        fill="#D9A93A"
      />
      <Path
        d={`M0 0H${width}V${head}L${width / 2} ${head + 15}L0 ${head}Z`}
        fill="#15171E"
      />
    </>
  ),
  a86: (width, head) => (
    <Path
      d={`M0 ${head}L${width / 2} ${head + 14}L${width} ${head}V${head + 9}L${width / 2} ${head + 25}L0 ${head + 9}Z`}
      fill="#FFFFFF"
    />
  ),
  a94: (width, head) => {
    let teeth = `M0 0H${width}V${head}H0Z`;
    for (let x = width; x > -28; x -= 28) {
      teeth += `M${x - 28} ${head - 0.5}H${x}L${x - 14} ${head + 20}Z`;
    }
    return <Path d={teeth} fill="#0B0D14" />;
  },
};

// Lo que baja la punta: las ofertas empiezan más abajo
export const HEAD_POINT: Partial<Record<ThemeKey, number>> = {
  h98: 12,
  a86: 20,
  a94: 22,
};

export const hasFabric = (key: ThemeKey) => key in CHESTS;

interface Props {
  theme: ThemeKey;
  part: 'chest' | 'door';
  width: number;
  height: number;
  // El alto del encabezado, si se dibuja el cuello
  head?: number;
}

export const Fabric = memo(function Fabric({
  theme,
  part,
  width,
  height,
  head = 0,
}: Props) {
  const id = useId().replace(/\W/g, '');
  const draw = (part === 'chest' ? CHESTS : DOORS)[theme];
  if (!draw || width === 0 || height === 0) return null;
  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      aria-hidden
    >
      {draw({ width, height, id })}
      {head > 0 && HEADS[theme]?.(width, head)}
    </Svg>
  );
});

// La cinta que cierra las ofertas: el puño de la camiseta
export const Ribbon = memo(function Ribbon({
  theme,
  width,
  height,
  bands,
}: {
  theme: ThemeKey;
  width: number;
  height: number;
  bands: Band[];
}) {
  if (width === 0) return null;
  let teeth = '';
  if (theme === 'a94') {
    const count = Math.ceil(width / 28 / 2) * 2 + 1;
    for (let i = 0; i < count; i++) {
      const x = width / 2 + (i - count / 2) * 28;
      for (let y = 0; y < height; y += 20) {
        teeth += `M${x + 14} ${y}l14 10l-14 10l-14 -10Z`;
      }
    }
  }
  return (
    <Svg width={width} height={height} pointerEvents="none" aria-hidden>
      {bands.map(([color, from, to]) => (
        <Rect
          key={from}
          y={(from * height) / 100}
          width={width}
          height={((to - from) * height) / 100}
          fill={color}
        />
      ))}
      {teeth !== '' && <Path d={teeth} fill="#0B0D14" />}
    </Svg>
  );
});
