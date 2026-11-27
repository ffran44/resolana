"use client";

import { Chevron } from "./Chevron";
import { HourDial } from "./HourDial";

// Introducción de la página: qué pregunta responde la app, qué hace y cómo se
// lee el reloj de la hora. Es client component porque usa HourDial (useId).
export function Intro() {
  return (
    <section aria-labelledby="intro-title" className="flex flex-col gap-4">
      <h1 id="intro-title" className="font-display text-5xl leading-[0.95] text-balance">
        ¿Cuánto se puede trabajar con este calor?
      </h1>
      <p className="text-lg leading-snug text-pretty">
        Con el pronóstico del tiempo, Resolana estima el estrés por calor (TGBH) de las próximas horas y te dice, hora por
        hora, <span className="callout text-xl">cuántos minutos trabajar y cuántos descansar</span>, según la Resolución
        SRT 30/2023.
      </p>
      <p className="text-sm text-muted">Es gratis, no pide cuenta y funciona sin conexión.</p>

      <details className="group rounded-card bg-panel shadow-card">
        <summary className="press flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium hover:bg-paper">
          Cómo leer el reloj
          <Chevron />
        </summary>
        <div className="grid grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] items-center gap-4 border-t border-rule px-4 py-4">
          <HourDial workMinutes={41} tone="bad" center="13 h" />
          <div className="flex flex-col gap-2 text-sm">
            <p>
              Cada hora es un reloj de 60 minutos. La parte <strong>llena</strong> es el tiempo de trabajo y la{" "}
              <strong>rayada</strong>, el descanso. En el ejemplo: 41 minutos de trabajo y 19 de descanso.
            </p>
            <ul className="flex flex-col gap-1.5">
              <li className="flex items-baseline gap-2">
                <span aria-hidden className="inline-block size-2.5 shrink-0 translate-y-0.5 rounded-full bg-ok" />
                <span>Bajo el límite: se trabaja la hora completa.</span>
              </li>
              <li className="flex items-baseline gap-2">
                <span aria-hidden className="inline-block size-2.5 shrink-0 translate-y-0.5 rounded-full bg-warn" />
                <span>Límite de acción: se trabaja, con controles (hidratación, pausas, vigilancia).</span>
              </li>
              <li className="flex items-baseline gap-2">
                <span aria-hidden className="inline-block size-2.5 shrink-0 translate-y-0.5 rounded-full bg-bad" />
                <span>Supera el límite: hay que alternar trabajo y descanso.</span>
              </li>
            </ul>
          </div>
        </div>
      </details>
    </section>
  );
}
