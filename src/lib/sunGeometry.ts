// Geometría del logo de Resolana: un Sol de Mayo dibujado desde cero (32 rayos,
// alternando rectos y flamígeros, con rostro), en el oro y el marrón del sol de
// la bandera. Es la ÚNICA fuente del dibujo: la usan el componente Logo y el
// generador de íconos (scripts/make_icons.py, vía scripts/logo-geometry.mts).
//
// Grilla de 100 × 100, centro (50, 50). Solo formas simples (polígonos,
// círculos, elipses y polilíneas) para poder dibujarlas igual en SVG y en PNG.
//
// Nota legal: la Ley de Marcas 22.362 (art. 3, inc. e) no permite registrar
// como marca símbolos que usa la Nación. El sol se puede usar en la app, pero
// lo registrable es el nombre "Resolana".

export const SUN_GOLD = "#F6B40E";
export const SUN_BROWN = "#85340A";

export type Shape =
  | { type: "polygon"; points: [number, number][]; fill: string; stroke?: string; strokeWidth?: number }
  | { type: "circle"; cx: number; cy: number; r: number; fill: string; stroke?: string; strokeWidth?: number }
  | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number; fill: string; stroke?: string; strokeWidth?: number }
  | { type: "polyline"; points: [number, number][]; stroke: string; strokeWidth: number };

const C = 50;
const DISK_R = 19;
const r2 = (n: number) => Math.round(n * 100) / 100;
const pt = (x: number, y: number): [number, number] => [r2(x), r2(y)];

/** Punto a distancia r del centro en el ángulo a (radianes), corrido d en perpendicular. */
function along(a: number, r: number, d = 0): [number, number] {
  return pt(C + r * Math.cos(a) - d * Math.sin(a), C + r * Math.sin(a) + d * Math.cos(a));
}

/** Curva cuadrática muestreada como polilínea. */
function quad(p0: [number, number], c: [number, number], p1: [number, number], n = 8): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t ** 2 * p1[0];
    const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t ** 2 * p1[1];
    out.push(pt(x, y));
  }
  return out;
}

export function sunShapes(): Shape[] {
  const shapes: Shape[] = [];
  const stroke = SUN_BROWN;

  // 32 rayos: pares rectos (triángulos largos), impares flamígeros (ondulados).
  for (let i = 0; i < 32; i++) {
    const a = ((i * 360) / 32 - 90) * (Math.PI / 180);
    if (i % 2 === 0) {
      shapes.push({
        type: "polygon",
        points: [along(a, DISK_R - 1, -2.3), along(a, 47), along(a, DISK_R - 1, 2.3)],
        fill: SUN_GOLD,
        stroke,
        strokeWidth: 0.9,
      });
    } else {
      // Línea central ondulada de r=19 a r=42, con ancho que se afina hacia la punta.
      const n = 16;
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const r = DISK_R - 1 + t * 24;
        const wave = 2.1 * Math.sin(t * Math.PI * 2.5) * t;
        const half = 1.5 * (1 - t) + 0.25;
        left.push(along(a, r, wave - half));
        right.push(along(a, r, wave + half));
      }
      shapes.push({ type: "polygon", points: [...left, ...right.reverse()], fill: SUN_GOLD, stroke, strokeWidth: 0.9 });
    }
  }

  // Disco
  shapes.push({ type: "circle", cx: C, cy: C, r: DISK_R, fill: SUN_GOLD, stroke, strokeWidth: 1.3 });

  // Rostro: cejas, ojos, nariz y boca.
  const face = 0.9;
  shapes.push({ type: "polyline", points: quad([38.6, 43.2], [43, 39.6], [47.6, 42.6]), stroke, strokeWidth: face });
  shapes.push({ type: "polyline", points: quad([52.4, 42.6], [57, 39.6], [61.4, 43.2]), stroke, strokeWidth: face });
  shapes.push({ type: "ellipse", cx: 43.4, cy: 46, rx: 3.3, ry: 1.7, fill: "#FFFFFF", stroke, strokeWidth: face });
  shapes.push({ type: "ellipse", cx: 56.6, cy: 46, rx: 3.3, ry: 1.7, fill: "#FFFFFF", stroke, strokeWidth: face });
  shapes.push({ type: "circle", cx: 43.4, cy: 46, r: 1.15, fill: stroke });
  shapes.push({ type: "circle", cx: 56.6, cy: 46, r: 1.15, fill: stroke });
  // nariz: caída larga y aletas
  shapes.push({ type: "polyline", points: quad([49.2, 44], [48.2, 49], [48.6, 52.4]), stroke, strokeWidth: face });
  shapes.push({ type: "polyline", points: quad([47, 52.2], [50, 55], [53, 52.2]), stroke, strokeWidth: face });
  // boca: labio superior y labio inferior
  shapes.push({ type: "polyline", points: [pt(45.4, 58.2), pt(48, 57.2), pt(50, 57.7), pt(52, 57.2), pt(54.6, 58.2)], stroke, strokeWidth: face });
  shapes.push({ type: "polyline", points: quad([46.4, 58.6], [50, 61.6], [53.6, 58.6]), stroke, strokeWidth: face });

  return shapes;
}
