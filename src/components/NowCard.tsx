import type { HourResult, Settings } from "@/lib/forecast/evaluate";
import { TIME_ZONE, localHour, workMetabolicRate } from "@/lib/forecast/evaluate";
import { Chevron } from "./Chevron";
import { HourDial } from "./HourDial";
import { TONE, describeHour, num1 } from "./status";

const dayFmt = new Intl.DateTimeFormat("es-AR", { timeZone: TIME_ZONE, weekday: "short", day: "numeric" });
const wind = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

function Reading({ label, value, unit = "°C" }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-2 last:border-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-mono text-sm tabular-nums">
        {value} <span className="text-soft">{unit}</span>
      </dd>
    </div>
  );
}

export function NowCard({ hour, settings }: { hour: HourResult; settings: Settings }) {
  const v = describeHour(hour, settings);
  const t = TONE[v.tone];
  const hh = String(localHour(hour.time)).padStart(2, "0");
  const peak = hour.status === "ok" ? `${String(localHour(hour.peakTime)).padStart(2, "0")}:00` : "";
  const rate = workMetabolicRate(settings);
  const rest = hour.status === "ok" && hour.workMinutes !== null && hour.workMinutes < 60 ? 60 - hour.workMinutes : null;

  return (
    <article aria-labelledby="now-title" className="rounded-card bg-panel shadow-card">
      <header className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
        <p className="label">
          Ahora · {dayFmt.format(hour.time).replace(",", "")}
        </p>
        <span className={`shrink-0 whitespace-nowrap rounded-inner px-2 py-1 font-mono text-[0.65rem] font-medium uppercase tracking-[0.12em] ${t.solid}`}>
          {v.badge}
        </span>
      </header>

      <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center gap-4 px-4 py-5">
        <HourDial workMinutes={hour.status === "ok" ? hour.workMinutes : undefined} tone={v.tone} center={`${hh} h`} />

        <div className="flex flex-col gap-2">
          <h2 id="now-title" className="flex flex-col">
            <span className="font-display text-6xl leading-[0.9] text-balance">{v.headline}</span>
            {v.subline && <span className="mt-1 text-sm text-muted">{v.subline}</span>}
          </h2>
          {rest !== null && (
            <p className="callout text-2xl leading-tight text-bad">y {rest} de descanso</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1 border-t border-rule px-4 py-3">
        <p className="font-medium text-pretty">{v.advice}</p>
        {hour.status === "ok" && (
          <p className="font-mono text-xs tabular-nums text-muted">
            TGBH {num1.format(hour.wbgtEffective)} °C · límite {num1.format(hour.limit)} °C
          </p>
        )}
      </div>

      {hour.status === "ok" && (
        <details className="group border-t border-rule">
          <summary className="press flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium hover:bg-paper">
            Ver detalle técnico
            <Chevron />
          </summary>
          <dl className="px-4 pb-4">
            <Reading label="TGBH efectivo (con ropa)" value={num1.format(hour.wbgtEffective)} />
            <Reading label="Límite que corresponde" value={num1.format(hour.limit)} />
            <Reading label="Límite de acción (VLA)" value={num1.format(hour.actionLimit)} />
            {hour.restWbgt !== null && <Reading label="TGBH en el descanso" value={num1.format(hour.restWbgt)} />}
            <Reading
              label={rate.source === "tasks" ? "Tasa metabólica (tareas ponderadas)" : "Tasa metabólica (tipo de esfuerzo)"}
              value={wind.format(Math.round(rate.w))}
              unit="W"
            />
            <Reading label="TGBH sin corrección por ropa" value={num1.format(hour.wbgt)} />
            <Reading label="Temperatura de globo (Tg)" value={num1.format(hour.detail.tg)} />
            <Reading label="Bulbo húmedo natural (Tnw)" value={num1.format(hour.detail.tnw)} />
            <Reading label="Temperatura del aire" value={num1.format(hour.detail.ta)} />
            <Reading label="Viento a 2 m (estimado)" value={wind.format(hour.detail.windSpeed2m)} unit="m/s" />
            <p className="callout mt-3 text-base text-muted">
              Fórmula{" "}
              {hour.detail.formula === "withSolarLoad"
                ? "con carga solar: 0,7·Tnw + 0,2·Tg + 0,1·Ta"
                : "sin carga solar: 0,7·Tnw + 0,3·Tg"}
              . Tg y Tnw estimados con el modelo de Liljegren et al. (2008).
            </p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
              <li>
                Se usa el peor momento de la hora: los valores son los de las {peak}.
              </li>
              {rate.aboveTableRange && (
                <li>
                  La tasa metabólica pasa los 606 W de las tablas: el límite sale de extender la ecuación de la norma
                  (más exigente).
                </li>
              )}
              {settings.workplace !== "sun" && (
                <li>A la sombra se cuenta la radiación del cielo y el reflejo del suelo, sin el sol directo.</li>
              )}
              <li>
                El modelo supone el suelo a la temperatura del aire: sobre asfalto, losa o chapa al sol el TGBH real
                puede ser mayor.
              </li>
            </ul>
          </dl>
        </details>
      )}
    </article>
  );
}
