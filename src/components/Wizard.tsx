"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CLOTHING, type ClothingId } from "@/data/clothing";
import { METABOLIC_CATEGORIES } from "@/data/limits";
import type { Settings, WorkCategoryId } from "@/lib/forecast/evaluate";
import { LocationPicker, type SelectedPlace } from "./LocationPicker";
import { TaskMix } from "./TaskMix";

// Asistente paso a paso: una pregunta por pantalla. Cada respuesta se guarda
// en el momento (no hay que "confirmar" al final).

export const STEPS = ["place", "load", "acclimatization", "where", "clothing"] as const;
export type StepId = (typeof STEPS)[number];

export const CATEGORY_LABELS: Record<WorkCategoryId, string> = {
  light: "Liviana",
  moderate: "Moderada",
  heavy: "Pesada",
  veryHeavy: "Muy pesada",
};

const WORK_CATEGORIES = METABOLIC_CATEGORIES.filter(
  (c): c is Extract<(typeof METABOLIC_CATEGORIES)[number], { id: WorkCategoryId }> => c.id !== "rest",
);

interface Props {
  step: number;
  onStep: (step: number) => void;
  place: SelectedPlace | null;
  onPlace: (p: SelectedPlace) => void;
  settings: Settings;
  onSettings: (s: Settings) => void;
  /** Cierra el asistente y muestra el resultado. */
  onDone: () => void;
  /** true si ya se completó antes (se puede ir directo al resultado). */
  canFinishEarly: boolean;
}

/** Opción de una pregunta: un radio nativo con aspecto de tarjeta. */
function Option(props: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  hint?: ReactNode;
  value?: ReactNode;
}) {
  return (
    <label
      className={`press flex min-h-14 cursor-pointer items-center gap-3 rounded-control border px-4 py-3 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-ink ${
        props.checked ? "border-ink bg-ink text-paper" : "border-rule bg-panel hover:border-rule-strong"
      }`}
    >
      <input type="radio" name={props.name} checked={props.checked} onChange={props.onChange} className="sr-only" />
      <span
        aria-hidden
        className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${props.checked ? "border-paper" : "border-muted"}`}
      >
        {props.checked && <span className="size-2.5 rounded-full bg-paper" />}
      </span>
      <span className="flex-1">
        <span className="block font-medium">{props.title}</span>
        {props.hint && <span className={`block text-sm ${props.checked ? "opacity-80" : "text-muted"}`}>{props.hint}</span>}
      </span>
      {props.value && <span className="font-mono text-sm">{props.value}</span>}
    </label>
  );
}

function Question({ title, help, children }: { title: string; help?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-display text-4xl leading-[1.05]">{title}</legend>
      {help && <p className="text-muted">{help}</p>}
      <div className="flex flex-col gap-2">{children}</div>
    </fieldset>
  );
}

export function Wizard({ step, onStep, place, onPlace, settings, onSettings, onDone, canFinishEarly }: Props) {
  const headingRef = useRef<HTMLDivElement>(null);
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => onSettings({ ...settings, [key]: value });
  const isLast = step === STEPS.length - 1;
  const canGoNext = step !== 0 || place !== null;

  // Al cambiar de paso, llevar el foco al principio (teclado y lector de pantalla).
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  let body: ReactNode;
  switch (STEPS[step]) {
    case "place":
      body = (
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-4xl leading-[1.05]">¿Dónde se trabaja?</h2>
          {place && (
            <p className="rounded-control border border-rule bg-panel px-4 py-3">
              <span className="label block">Ubicación elegida</span>
              <span className="font-medium">{place.label}</span>
            </p>
          )}
          <LocationPicker
            onSelect={(p) => {
              onPlace(p);
              onStep(step + 1);
            }}
          />
        </div>
      );
      break;
    case "load":
      body = (
        <div className="flex flex-col gap-8">
          <Question
            title="¿Qué tan pesado es el trabajo?"
            help="Se puede indicar por tipo de esfuerzo o armando la hora con las tareas de la norma."
          >
            <Option
              name="metabolicMode"
              checked={settings.metabolicMode === "category"}
              onChange={() => set("metabolicMode", "category")}
              title="Por tipo de esfuerzo"
              hint="Rápido: liviana, moderada, pesada o muy pesada"
            />
            <Option
              name="metabolicMode"
              checked={settings.metabolicMode === "tasks"}
              onChange={() => set("metabolicMode", "tasks")}
              title="Por tareas"
              hint="Más preciso: elegís las tareas y cuántos minutos de cada hora ocupan"
            />
          </Question>
          {settings.metabolicMode === "category" ? (
            <Question
              title="Tipo de esfuerzo"
              help="Según el esfuerzo físico de la tarea (Tabla 5 de la Res. SRT 30/2023). Ante la duda, elegí la más pesada."
            >
              {WORK_CATEGORIES.map((c) => (
                <Option
                  key={c.id}
                  name="load"
                  checked={settings.category === c.id}
                  onChange={() => set("category", c.id)}
                  title={CATEGORY_LABELS[c.id]}
                  value={`${c.meanW} W`}
                />
              ))}
            </Question>
          ) : (
            <Question
              title="Las tareas de una hora típica"
              help="Tareas de la Tabla 4 de la Res. SRT 30/2023. Los descansos no van: se calculan aparte. Si una tarea no está, elegí la más parecida y más pesada."
            >
              <TaskMix settings={settings} onTasks={(tasks) => set("tasks", tasks)} />
            </Question>
          )}
        </div>
      );
      break;
    case "acclimatization":
      body = (
        <Question
          title="¿El trabajador está aclimatado al calor?"
          help="Aclimatado: completó un plan de aclimatación (al menos 5 días de trabajo) y no dejó de exponerse al calor. Ante la duda, elegí que no."
        >
          <Option name="accl" checked={!settings.acclimatized} onChange={() => set("acclimatized", false)} title="No está aclimatado" hint="Es nuevo en la tarea, volvió de licencia o no se sabe" />
          <Option name="accl" checked={settings.acclimatized} onChange={() => set("acclimatized", true)} title="Sí, está aclimatado" />
        </Question>
      );
      break;
    case "where":
      body = (
        <div className="flex flex-col gap-8">
          <Question title="¿Dónde trabaja?" help="Ante la duda, elegí al sol.">
            <Option name="workplace" checked={settings.workplace === "sun"} onChange={() => set("workplace", "sun")} title="Al sol" />
            <Option
              name="workplace"
              checked={settings.workplace === "shade"}
              onChange={() => set("workplace", "shade")}
              title="A la sombra, al aire libre"
              hint="Bajo un árbol, un toldo o media sombra"
            />
            <Option
              name="workplace"
              checked={settings.workplace === "indoors"}
              onChange={() => set("workplace", "indoors")}
              title="Bajo techo"
              hint="Galpón, nave o interior. Es una estimación mínima"
            />
          </Question>
          {settings.workplace === "sun" && (
            <Question title="¿Y dónde descansa?">
              <Option name="rest" checked={!settings.restInShade} onChange={() => set("restInShade", false)} title="Ahí mismo, al sol" />
              <Option name="rest" checked={settings.restInShade} onChange={() => set("restInShade", true)} title="A la sombra" />
            </Question>
          )}
          <Question
            title="¿Cómo es la zona?"
            help="Con menos viento el calor pega más. Ante la duda, elegí ciudad."
          >
            <Option
              name="urban"
              checked={settings.urban}
              onChange={() => set("urban", true)}
              title="Ciudad o pueblo"
              hint="Edificios y árboles frenan el viento"
            />
            <Option
              name="urban"
              checked={!settings.urban}
              onChange={() => set("urban", false)}
              title="Campo abierto"
              hint="Ruta, campo o zona sin reparo"
            />
          </Question>
        </div>
      );
      break;
    case "clothing":
      body = (
        <Question
          title="¿Qué ropa usa?"
          help="Hay ropa que no deja salir el calor del cuerpo: la norma le suma grados al TGBH. Si la ropa no está en la lista, este método no se puede aplicar."
        >
          {CLOTHING.map((c) => (
            <Option
              key={c.id}
              name="clothing"
              checked={settings.clothing === c.id}
              onChange={() => set("clothing", c.id as ClothingId)}
              title={c.label}
              value={c.var > 0 ? `+${String(c.var).replace(".", ",")} °C` : "0 °C"}
            />
          ))}
        </Question>
      );
      break;
  }

  return (
    <section aria-label="Datos del trabajo" className="flex flex-1 flex-col gap-6">
      <div ref={headingRef} tabIndex={-1} className="flex flex-col gap-2 outline-none">
        <p className="label">
          Paso {step + 1} de {STEPS.length}
        </p>
        <div className="flex gap-1" aria-hidden>
          {STEPS.map((s, i) => (
            <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${i <= step ? "bg-ink" : "bg-rule"}`} />
          ))}
        </div>
      </div>

      {/* key = paso: cada pregunta entra con un fundido corto */}
      <div key={step} className="step-enter">
        {body}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-auto flex gap-2 border-t border-rule bg-paper/90 px-4 py-3 backdrop-blur-md">
        {step > 0 && (
          <button type="button" onClick={() => onStep(step - 1)} className="press min-h-12 rounded-control border border-rule-strong px-5 font-medium hover:bg-panel">
            Atrás
          </button>
        )}
        {canFinishEarly && !isLast && (
          <button type="button" onClick={onDone} className="press min-h-12 rounded-control px-3 font-medium underline underline-offset-4">
            Ver resultado
          </button>
        )}
        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => (isLast ? onDone() : onStep(step + 1))}
          className="press ml-auto min-h-12 rounded-control bg-ink px-6 font-medium text-paper hover:opacity-90 disabled:opacity-40"
        >
          {isLast ? "Ver resultado" : "Siguiente"}
        </button>
      </div>
    </section>
  );
}
