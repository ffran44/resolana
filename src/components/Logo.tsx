// Logo de Resolana: un Sol de Mayo (32 rayos rectos y flamígeros, con rostro),
// en el oro y el marrón del sol de la bandera. La geometría vive en
// src/lib/sunGeometry.ts, compartida con el generador de íconos.

import { sunShapes, type Shape } from "@/lib/sunGeometry";

const SHAPES = sunShapes();
const pts = (p: [number, number][]) => p.map(([x, y]) => `${x},${y}`).join(" ");

function render(s: Shape, i: number) {
  switch (s.type) {
    case "polygon":
      return <polygon key={i} points={pts(s.points)} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinejoin="round" />;
    case "circle":
      return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />;
    case "ellipse":
      return <ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={s.fill} stroke={s.stroke} strokeWidth={s.strokeWidth} />;
    case "polyline":
      return (
        <polyline key={i} points={pts(s.points)} fill="none" stroke={s.stroke} strokeWidth={s.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      );
  }
}

/** Solo el sol (sin el nombre). Decorativo: el nombre va al lado en texto. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      {SHAPES.map(render)}
    </svg>
  );
}

/** Logo completo: sol + nombre en Instrument Serif. */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <LogoMark size={size * 1.25} />
      <span className="font-display leading-none" style={{ fontSize: size * 0.95 }}>
        Resolana
      </span>
    </span>
  );
}
