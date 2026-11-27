import type { DayResult, Settings } from "@/lib/forecast/evaluate";
import { localHour } from "@/lib/forecast/evaluate";
import { Chevron } from "./Chevron";
import { HourDial } from "./HourDial";
import { describeHour, num1 } from "./status";

// Lista detallada hora por hora (plegada por defecto).
export function HourList({ day, settings }: { day: DayResult; settings: Settings }) {
  return (
    <details className="group overflow-hidden rounded-card bg-panel shadow-card">
      <summary className="press flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium hover:bg-paper">
        Hora por hora
        <Chevron />
      </summary>
      <ul className="divide-y divide-rule border-t border-rule">
        {day.hours.map((h) => {
          const v = describeHour(h, settings);
          const short =
            h.status !== "ok"
              ? "Sin dato"
              : h.workMinutes === null
                ? "No trabajar"
                : h.level === "abovePermissible"
                  ? `Trabajar ${h.workMinutes} min`
                  : h.level === "aboveAction"
                    ? "60 min, con controles"
                    : "60 min";
          return (
            <li key={h.time.getTime()} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-10 shrink-0 font-mono text-sm tabular-nums">{String(localHour(h.time)).padStart(2, "0")} h</span>
              <HourDial size="sm" tone={v.tone} workMinutes={h.status === "ok" ? h.workMinutes : undefined} />
              <span className="flex-1 text-sm">
                <span className="sr-only">{v.badge}: </span>
                {short}
              </span>
              <span className="font-mono text-xs tabular-nums text-muted">
                {h.status === "ok" ? `${num1.format(h.wbgtEffective)} °C` : "—"}
              </span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
