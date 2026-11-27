import { useId } from "react";
import { TONE_VAR, type Tone } from "./status";

// "El reloj de la hora": la hora de trabajo como la esfera de un reloj de 60
// minutos. El tramo de trabajo va lleno con el color del estado, desde las
// "12" en sentido horario; el de descanso, rayado. En el centro, la hora.
// Es el régimen trabajo–descanso de la norma (Anexo §9.1) hecho objeto.

interface Props {
  /** Minutos de trabajo (0–60). null = no se puede trabajar. undefined = sin dato. */
  workMinutes: number | null | undefined;
  tone: Tone;
  size?: "lg" | "sm";
  /** Texto del centro (solo en el grande), p. ej. "13 h". */
  center?: string;
}

/** Punto en la esfera: minuto 0 arriba, sentido horario. */
function point(cx: number, cy: number, r: number, minute: number) {
  const a = ((minute / 60) * 360 - 90) * (Math.PI / 180);
  // Redondeo a 2 decimales: el servidor (Node) y el navegador pueden diferir en
  // el último dígito de cos/sin, y React marcaría un error de hidratación.
  return { x: Math.round((cx + r * Math.cos(a)) * 100) / 100, y: Math.round((cy + r * Math.sin(a)) * 100) / 100 };
}

/** Arco de la esfera entre dos minutos (para trazar con stroke). */
function arc(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = point(cx, cy, r, from);
  const b = point(cx, cy, r, to);
  const large = to - from > 30 ? 1 : 0;
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} A${r} ${r} 0 ${large} 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

/** Tramo (trabajo o descanso) como arco o, si ocupa toda la hora, círculo. */
function Segment(p: { cx: number; r: number; from: number; to: number; stroke: string; width: number }) {
  if (p.to - p.from <= 0) return null;
  if (p.to - p.from >= 60) {
    return <circle cx={p.cx} cy={p.cx} r={p.r} fill="none" stroke={p.stroke} strokeWidth={p.width} />;
  }
  return <path d={arc(p.cx, p.cx, p.r, p.from, p.to)} fill="none" stroke={p.stroke} strokeWidth={p.width} />;
}

export function HourDial({ workMinutes, tone, size = "lg", center }: Props) {
  const id = useId();
  const color = TONE_VAR[tone];
  const noData = workMinutes === undefined;
  const work = noData ? 0 : (workMinutes ?? 0);

  if (size === "sm") {
    // Reloj mínimo para la lista: trabajo lleno, descanso tenue.
    const C = 12;
    const R = 8.5;
    return (
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
        <circle cx={C} cy={C} r={R} fill="none" stroke={noData ? "var(--rule)" : color} strokeOpacity={noData ? 1 : 0.28} strokeWidth="4" />
        {!noData && <Segment cx={C} r={R} from={0} to={work} stroke={color} width={4} />}
      </svg>
    );
  }

  const S = 256;
  const C = S / 2;
  const R = 98; // radio del anillo
  const W = 22; // grosor del anillo
  const label =
    noData
      ? "Sin dato"
      : workMinutes === null
        ? "Hora completa de descanso: no se puede trabajar"
        : `${work} minutos de trabajo y ${60 - work} de descanso en la hora`;

  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full" role="img" aria-labelledby={`${id}-t`}>
      <title id={`${id}-t`}>{label}</title>
      <defs>
        <pattern id={`${id}-h`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="5" stroke={color} strokeWidth="1.6" />
        </pattern>
      </defs>

      {/* descanso: anillo rayado; trabajo: tramo lleno encima */}
      <circle cx={C} cy={C} r={R} fill="none" stroke={noData ? "var(--rule)" : `url(#${id}-h)`} strokeWidth={W} />
      {!noData && <Segment cx={C} r={R} from={0} to={work} stroke={color} width={W} />}
      {/* bordes finos del anillo, como en un instrumento */}
      <circle cx={C} cy={C} r={R + W / 2} fill="none" stroke="var(--rule-strong)" strokeWidth="1" />
      <circle cx={C} cy={C} r={R - W / 2} fill="none" stroke="var(--rule-strong)" strokeWidth="1" />

      {/* marcas de minutos por fuera: largas cada 15, medianas cada 5 */}
      {Array.from({ length: 60 }, (_, m) => {
        const len = m % 15 === 0 ? 12 : m % 5 === 0 ? 7 : 3.5;
        const a = point(C, C, R + W / 2 + 4, m);
        const b = point(C, C, R + W / 2 + 4 + len, m);
        return (
          <line
            key={m}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={m % 5 === 0 ? "var(--ink)" : "var(--soft)"}
            strokeWidth={m % 15 === 0 ? 1.6 : 0.9}
            strokeLinecap="round"
          />
        );
      })}

      {/* aguja en el corte trabajo / descanso */}
      {!noData && work > 0 && work < 60 && (() => {
        const a = point(C, C, R - W / 2 - 6, work);
        const b = point(C, C, R + W / 2 + 6, work);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />;
      })()}

      {/* centro: la hora que representa la esfera */}
      {center && (
        <text x={C} y={C + 15} textAnchor="middle" fontSize="48" fill="var(--ink)" style={{ fontFamily: "var(--font-serif)" }}>
          {center}
        </text>
      )}
    </svg>
  );
}
