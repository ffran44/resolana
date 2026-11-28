// Cómo se muestra cada estado: tono (color del semáforo) y textos.
// El color nunca va solo: siempre hay un texto que dice lo mismo.

import type { HourResult, Settings } from "@/lib/forecast/evaluate";

export type Tone = "ok" | "warn" | "bad" | "none";

export interface StatusView {
  tone: Tone;
  /** Rótulo corto en mayúsculas para chips (p. ej. "SUPERA EL LÍMITE"). */
  badge: string;
  /** Lo principal, grande. */
  headline: string;
  /** Lo que acompaña al titular. */
  subline: string;
  /** Una frase de qué hacer. */
  advice: string;
}

export function describeHour(h: HourResult, opts: Pick<Settings, "restInShade" | "workplace">): StatusView {
  if (h.status === "noData") {
    return {
      tone: "none",
      badge: "Sin dato",
      headline: "Sin dato",
      subline: "",
      advice: "Falta información del pronóstico para esta hora.",
    };
  }
  if (h.level === "belowAction") {
    return {
      tone: "ok",
      badge: "Bajo el límite",
      headline: "60 min",
      subline: "de trabajo por hora",
      advice: "Se puede trabajar la hora completa.",
    };
  }
  if (h.level === "aboveAction") {
    return {
      tone: "warn",
      badge: "Límite de acción",
      headline: "60 min",
      subline: "de trabajo por hora, con controles",
      advice: "Supera el límite de acción: corresponde aplicar controles generales (hidratación, pausas, vigilancia).",
    };
  }
  if (h.workMinutes === null) {
    const tip =
      opts.workplace === "sun" && !opts.restInShade ? " Probá eligiendo descanso a la sombra." : "";
    return {
      tone: "bad",
      badge: "Supera el límite",
      headline: "No trabajar",
      subline: "el calor supera también el límite para descansar acá",
      advice: `Hace falta un lugar de descanso más fresco o una evaluación profesional.${tip}`,
    };
  }
  return {
    tone: "bad",
    badge: "Supera el límite",
    headline: `${h.workMinutes} min`,
    subline: "de trabajo por hora",
    advice: `Descansar ${60 - h.workMinutes} min por hora.`,
  };
}

/** Clases de Tailwind por tono. */
export const TONE = {
  ok: { solid: "bg-ok text-ok-ink", soft: "bg-ok-soft", border: "border-ok", text: "text-ok" },
  warn: { solid: "bg-warn text-warn-ink", soft: "bg-warn-soft", border: "border-warn", text: "text-warn" },
  bad: { solid: "bg-bad text-bad-ink", soft: "bg-bad-soft", border: "border-bad", text: "text-bad" },
  none: { solid: "bg-rule text-ink", soft: "bg-panel", border: "border-rule", text: "text-muted" },
} as const;

/** Color CSS (para SVG) por tono. */
export const TONE_VAR: Record<Tone, string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  bad: "var(--bad)",
  none: "var(--rule)",
};

export const num1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
