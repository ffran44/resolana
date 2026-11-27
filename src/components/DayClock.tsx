import { useId } from "react";
import type { DayResult, HourResult, Settings } from "@/lib/forecast/evaluate";
import { localHour } from "@/lib/forecast/evaluate";
import { TONE_VAR, describeHour, num1 } from "./status";

// "El reloj del día": las 24 horas en círculo (00 arriba, sentido horario).
// Cada hora es un rayo desde el centro cuyo largo es el TGBH efectivo, sobre
// una escala que arranca en 0 °C (sin escalas recortadas: el largo es honesto).
// El límite es un anillo punteado y la zona que lo supera va levemente teñida.
// Por fuera, una banda fina marca el día y la noche (sol sobre el horizonte).
//
// Basado en el tipo "Polar chart" de la skill diagram-design. Desvío
// consciente: la skill admite hasta 8 categorías y acá van las 24 horas.

const S = 340;
const C = S / 2;
const R = 122; // radio del máximo de la escala
const BAND_IN = R + 6; // banda día/noche
const BAND_OUT = R + 12;
const BEST_R = R + 18; // puntos de "mejores horas"
const LABEL_R = R + 31; // rótulos de hora
const mono = { fontFamily: "var(--font-geist-mono)" };

type OkHour = Extract<HourResult, { status: "ok" }>;

function polar(r: number, hour: number) {
  const a = ((hour / 24) * 360 - 90) * (Math.PI / 180);
  // Redondeo a 2 decimales para que servidor y navegador den el mismo número.
  return { x: Math.round((C + r * Math.cos(a)) * 100) / 100, y: Math.round((C + r * Math.sin(a)) * 100) / 100 };
}

/** Sector de anillo entre dos radios, de la hora h0 a la h1 (para la banda y la zona). */
function annulus(r0: number, r1: number, h0: number, h1: number): string {
  const a = polar(r1, h0);
  const b = polar(r1, h1);
  const c = polar(r0, h1);
  const d = polar(r0, h0);
  const large = h1 - h0 > 12 ? 1 : 0;
  return `M${a.x} ${a.y} A${r1} ${r1} 0 ${large} 1 ${b.x} ${b.y} L${c.x} ${c.y} A${r0} ${r0} 0 ${large} 0 ${d.x} ${d.y} Z`;
}

export function DayClock({ day, settings, nowTime }: { day: DayResult; settings: Settings; nowTime: Date | null }) {
  const id = useId();
  const ok = day.hours.filter((h): h is OkHour => h.status === "ok");
  if (ok.length === 0) {
    return <p className="text-muted">No hay datos para graficar este día.</p>;
  }
  const limit = ok[0].limit;
  const action = ok[0].actionLimit;
  const showAction = action < limit; // solo aparece para aclimatados

  // Escala desde 0 hasta el múltiplo de 5 que contiene el máximo y el límite.
  const peak = ok.reduce((a, b) => (b.wbgtEffective > a.wbgtEffective ? b : a));
  const max = Math.ceil((Math.max(peak.wbgtEffective, limit) + 1) / 5) * 5;
  const r = (v: number) => (R * v) / max;
  const rings: number[] = [];
  for (let v = 10; v < max; v += 10) rings.push(v);

  const byHour = new Map(day.hours.map((h) => [localHour(h.time), h]));
  const best = new Set(day.bestHours.map((t) => localHour(t)));
  const nowHour = nowTime ? localHour(nowTime) : null;
  const over = ok.filter((h) => h.level === "abovePermissible").map((h) => localHour(h.time));
  const desc =
    `TGBH por hora. Máximo ${num1.format(peak.wbgtEffective)} °C a las ${localHour(peak.time)} h. ` +
    `Límite ${num1.format(limit)} °C. ` +
    (over.length ? `Lo superan las horas ${over.join(", ")}.` : "Ninguna hora supera el límite.");

  return (
    <figure className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${S} ${S}`} className="mx-auto w-full max-w-[420px]" role="img" aria-labelledby={`${id}-t ${id}-d`}>
        <title id={`${id}-t`}>Reloj del día</title>
        <desc id={`${id}-d`}>{desc}</desc>

        {/* zona sobre el límite: anillo levemente teñido (no codifica valores) */}
        <path d={annulus(r(limit), R, 0, 23.999)} fill="var(--bad-soft)" />

        {/* anillos de escala cada 10 °C y borde exterior */}
        {rings.map((v) => (
          <circle key={v} cx={C} cy={C} r={r(v)} fill="none" stroke="var(--rule)" strokeWidth="0.8" />
        ))}
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--rule)" strokeWidth="1" />
        {/* radios de las 24 horas */}
        {Array.from({ length: 24 }, (_, h) => {
          const p = polar(R, h);
          return <line key={h} x1={C} y1={C} x2={p.x} y2={p.y} stroke="var(--rule)" strokeWidth="0.6" />;
        })}

        {/* banda día / noche: un tramo por hora según la altura del sol */}
        {Array.from({ length: 24 }, (_, h) => {
          const hr = byHour.get(h);
          const sun = hr && hr.status === "ok" ? hr.detail.cosZenith > 0 : null;
          if (sun === null) return null;
          return (
            <path
              key={`band${h}`}
              d={annulus(BAND_IN, BAND_OUT, h - 0.5, h + 0.5)}
              fill={sun ? "var(--warn)" : "var(--ink)"}
              opacity={sun ? 0.55 : 0.22}
            />
          );
        })}

        {/* anillo de acción (solo aclimatados) y anillo del límite */}
        {showAction && (
          <circle cx={C} cy={C} r={r(action)} fill="none" stroke="var(--warn)" strokeWidth="1.2" strokeDasharray="2 3" />
        )}
        <circle cx={C} cy={C} r={r(limit)} fill="none" stroke="var(--bad)" strokeWidth="1.6" strokeDasharray="6 4" />

        {/* números de la escala, corridos media hora para no tapar el rayo de las 00 */}
        {rings.map((v) => {
          const p = polar(r(v) - 7, 0.5);
          return (
            <text key={`s${v}`} x={p.x} y={p.y + 3} textAnchor="middle" fontSize="8" fill="var(--soft)" style={mono}>
              {v}°
            </text>
          );
        })}

        {/* rayos: uno por hora, del centro al valor */}
        {day.hours.map((h) => {
          if (h.status !== "ok") return null;
          const hr = localHour(h.time);
          const tone = describeHour(h, settings).tone;
          const end = polar(r(h.wbgtEffective), hr);
          const isNow = hr === nowHour;
          return (
            <g key={hr}>
              <line x1={C} y1={C} x2={end.x} y2={end.y} stroke={TONE_VAR[tone]} strokeWidth={isNow ? 3 : 2} strokeLinecap="round" />
              <circle cx={end.x} cy={end.y} r={isNow ? 5 : 3.2} fill={TONE_VAR[tone]} stroke="var(--panel)" strokeWidth="1.4" />
            </g>
          );
        })}
        <circle cx={C} cy={C} r="2.5" fill="var(--ink)" />

        {/* mejores horas: puntos de tinta entre la banda y los rótulos */}
        {[...best].map((h) => {
          const p = polar(BEST_R, h);
          return <circle key={`b${h}`} cx={p.x} cy={p.y} r="2.4" fill="var(--ink)" />;
        })}

        {/* las 24 horas: cardinales (00·06·12·18) en tinta, el resto en gris;
            la hora actual, invertida sobre una placa */}
        {Array.from({ length: 24 }, (_, h) => {
          const p = polar(LABEL_R, h);
          const cardinal = h % 6 === 0;
          const isNow = h === nowHour;
          return (
            <g key={`l${h}`}>
              {isNow && <rect x={p.x - 12} y={p.y - 9} width="24" height="18" rx="3" fill="var(--ink)" />}
              <text
                x={p.x}
                y={p.y + 3.5}
                textAnchor="middle"
                fontSize={cardinal ? 12.5 : 10.5}
                fontWeight={cardinal || isNow ? 600 : 400}
                fill={isNow ? "var(--paper)" : cardinal ? "var(--ink)" : "var(--soft)"}
                style={mono}
              >
                {String(h).padStart(2, "0")}
              </text>
            </g>
          );
        })}
      </svg>

      <figcaption className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <svg viewBox="0 0 20 4" className="h-1 w-5" aria-hidden>
            <line x1="0" y1="2" x2="20" y2="2" stroke="var(--bad)" strokeWidth="2" strokeDasharray="6 4" />
          </svg>
          límite <span className="font-mono text-xs">{num1.format(limit)} °C</span>
        </span>
        {showAction && (
          <span className="inline-flex items-center gap-1.5">
            <svg viewBox="0 0 20 4" className="h-1 w-5" aria-hidden>
              <line x1="0" y1="2" x2="20" y2="2" stroke="var(--warn)" strokeWidth="2" strokeDasharray="2 3" />
            </svg>
            acción <span className="font-mono text-xs">{num1.format(action)} °C</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-1.5 w-4 rounded-inner bg-warn opacity-60" /> día
          <span aria-hidden className="ml-1 inline-block h-1.5 w-4 rounded-inner bg-ink opacity-25" /> noche
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2 rounded-full bg-ink" /> mejores horas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="rounded-inner bg-ink px-1 font-mono text-[0.6rem] font-semibold text-paper">00</span> ahora
        </span>
      </figcaption>
    </figure>
  );
}
