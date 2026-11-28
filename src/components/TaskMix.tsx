"use client";

import { useId } from "react";
import { METABOLIC_TASKS_CONFIRMED, WORK_TASKS, type MetabolicTask } from "@/data/metabolicTasks";
import { categoryForRate, workMetabolicRate, type Settings, type TaskShare } from "@/lib/forecast/evaluate";

// Modo por tareas: el usuario arma su hora típica con tareas de la Tabla 4 y
// los minutos de cada una. La app calcula la TM ponderada (Anexo §4.2.2).

const STEP_MIN = 5;
const whole = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

export const RATE_CATEGORY_LABELS = {
  rest: "Descanso",
  light: "Liviana",
  moderate: "Moderada",
  heavy: "Pesada",
  veryHeavy: "Muy pesada",
} as const;

function taskById(id: string): MetabolicTask | undefined {
  return WORK_TASKS.find((t) => t.id === id);
}

/** Texto completo de una tarea: encabezado + fila. */
export function taskText(t: MetabolicTask): string {
  return t.group ? `${t.group}: ${t.label.charAt(0).toLowerCase()}${t.label.slice(1)}` : t.label;
}

/** Tareas agrupadas como en la tabla, para el desplegable. */
function groupedTasks(): { group: string; tasks: MetabolicTask[] }[] {
  const out: { group: string; tasks: MetabolicTask[] }[] = [];
  for (const t of WORK_TASKS) {
    const last = out[out.length - 1];
    if (last && last.group === t.group && t.group !== "") last.tasks.push(t);
    else out.push({ group: t.group, tasks: [t] });
  }
  return out;
}
const GROUPS = groupedTasks();

function Stepper(props: { value: number; onChange: (v: number) => void; label: string }) {
  const btn =
    "press grid size-11 place-items-center rounded-control border border-rule-strong text-lg font-medium hover:bg-paper disabled:opacity-40";
  return (
    <div className="flex items-center gap-1" role="group" aria-label={props.label}>
      <button
        type="button"
        className={btn}
        disabled={props.value <= STEP_MIN}
        onClick={() => props.onChange(Math.max(STEP_MIN, props.value - STEP_MIN))}
        aria-label="5 minutos menos"
      >
        −
      </button>
      <output className="w-14 text-center font-mono text-sm tabular-nums" aria-live="polite">
        {props.value} min
      </output>
      <button
        type="button"
        className={btn}
        disabled={props.value >= 60}
        onClick={() => props.onChange(Math.min(60, props.value + STEP_MIN))}
        aria-label="5 minutos más"
      >
        +
      </button>
    </div>
  );
}

export function TaskMix({ settings, onTasks }: { settings: Settings; onTasks: (tasks: TaskShare[]) => void }) {
  const selectId = useId();
  const tasks = settings.tasks;
  const total = tasks.reduce((sum, t) => sum + t.minutes, 0);
  const rate = workMetabolicRate(settings);
  const available = new Set(WORK_TASKS.map((t) => t.id).filter((id) => !tasks.some((s) => s.id === id)));

  const add = (id: string) => {
    if (!id || !available.has(id)) return;
    const left = 60 - total;
    // La nueva tarea se lleva lo que falta para la hora (o 5 min si ya está llena).
    const minutes = left >= STEP_MIN ? left : STEP_MIN;
    onTasks([...tasks, { id, minutes }]);
  };
  const update = (id: string, minutes: number) =>
    onTasks(tasks.map((t) => (t.id === id ? { ...t, minutes } : t)));
  const remove = (id: string) => onTasks(tasks.filter((t) => t.id !== id));

  return (
    <div className="flex flex-col gap-3">
      {tasks.length > 0 && (
        <ul className="flex flex-col gap-2">
          {tasks.map((share) => {
            const task = taskById(share.id);
            if (!task) return null;
            return (
              <li key={share.id} className="flex flex-col gap-2 rounded-control border border-rule bg-panel px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-sm font-medium text-pretty">{taskText(task)}</span>
                  <span className="shrink-0 font-mono text-sm tabular-nums text-muted">{task.w} W</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Stepper value={share.minutes} onChange={(m) => update(share.id, m)} label={`Minutos de ${task.label}`} />
                  <button
                    type="button"
                    onClick={() => remove(share.id)}
                    className="press min-h-11 rounded-control px-3 text-sm font-medium underline underline-offset-4"
                  >
                    Quitar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <label htmlFor={selectId} className="flex flex-col gap-1">
        <span className="text-sm font-medium">{tasks.length === 0 ? "Agregá la primera tarea" : "Agregar otra tarea"}</span>
        <select
          id={selectId}
          value=""
          onChange={(e) => add(e.target.value)}
          className="min-h-12 w-full rounded-control border border-rule-strong bg-panel px-3 text-base"
        >
          <option value="">Elegí una tarea…</option>
          {GROUPS.map((g) =>
            g.group ? (
              <optgroup key={g.group} label={g.group}>
                {g.tasks.map((t) => (
                  <option key={t.id} value={t.id} disabled={!available.has(t.id)}>
                    {t.label} · {t.w} W
                  </option>
                ))}
              </optgroup>
            ) : (
              g.tasks.map((t) => (
                <option key={t.id} value={t.id} disabled={!available.has(t.id)}>
                  {t.label} · {t.w} W
                </option>
              ))
            ),
          )}
        </select>
      </label>

      <div className="rounded-control border border-rule px-4 py-3" aria-live="polite">
        {rate.source === "tasks" ? (
          <>
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted">Tasa metabólica ponderada</span>
              <span className="font-mono tabular-nums">{whole.format(rate.w)} W</span>
            </p>
            <p className="text-sm text-muted">
              Carga {RATE_CATEGORY_LABELS[categoryForRate(rate.w)].toLowerCase()} · {total} min en total
            </p>
            {total !== 60 && (
              <p className="mt-2 text-sm text-pretty">
                Pensá en una hora típica de trabajo: los minutos deberían sumar 60 (ahora suman {total}). El promedio
                se calcula igual con lo que haya.
              </p>
            )}
            {rate.aboveTableRange && (
              <p className="mt-2 text-sm text-pretty">
                Pasa los 606 W que cubren las tablas de la norma. Se usa igual su ecuación, que da un límite más
                bajo (más exigente).
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-pretty text-muted">
            Sin tareas, se usa la carga del modo por tipo de esfuerzo (ahora:{" "}
            {RATE_CATEGORY_LABELS[settings.category].toLowerCase()}).
          </p>
        )}
      </div>

      {!METABOLIC_TASKS_CONFIRMED && (
        <p className="rounded-control border border-dashed border-rule-strong px-4 py-3 text-sm text-pretty">
          <strong>Tabla en revisión:</strong> los valores de la Tabla 4 se cargaron del anexo oficial pero todavía no
          los revisó el responsable del proyecto.
        </p>
      )}
    </div>
  );
}
