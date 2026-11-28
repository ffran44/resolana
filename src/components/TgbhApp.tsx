"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CLOTHING } from "@/data/clothing";
import { OFFICIAL_DATA_CONFIRMED } from "@/data/limits";
import { METABOLIC_TASKS_CONFIRMED } from "@/data/metabolicTasks";
import {
  DEFAULT_SETTINGS,
  TIME_ZONE,
  evaluateForecast,
  localHour,
  normalizeSettings,
  type Settings,
  workMetabolicRate,
} from "@/lib/forecast/evaluate";
import { fromDTO, type ForecastDTO } from "@/lib/weather/dto";
import type { Forecast } from "@/lib/weather/types";
import { DayClock } from "./DayClock";
import { HourList } from "./HourList";
import type { SelectedPlace } from "./LocationPicker";
import { NowCard } from "./NowCard";
import { CATEGORY_LABELS, STEPS, Wizard, type StepId } from "./Wizard";

// Solo se guarda en el navegador, por comodidad (CLAUDE.md §8). La ubicación ya está redondeada.
const PLACE_KEY = "tgbh:place";
const SETTINGS_KEY = "tgbh:settings";
// Último pronóstico, para poder mostrarlo sin conexión (PWA).
const FORECAST_KEY = "tgbh:lastForecast";

interface StoredForecast {
  latitude: number;
  longitude: number;
  data: ForecastDTO;
}

function readStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento (modo privado, etc.): la app funciona igual.
  }
}

const timeFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const tabFormat = new Intl.DateTimeFormat("es-AR", { timeZone: TIME_ZONE, weekday: "short", day: "numeric" });

const WORKPLACE_TEXT: Record<Settings["workplace"], string> = {
  sun: "Al sol",
  shade: "A la sombra",
  indoors: "Bajo techo",
};

function loadText(s: Settings): string {
  const rate = workMetabolicRate(s);
  if (rate.source === "tasks") {
    const n = s.tasks.length;
    return `${n} ${n === 1 ? "tarea" : "tareas"} · ${Math.round(rate.w)} W`;
  }
  return `Carga ${CATEGORY_LABELS[s.category].toLowerCase()}`;
}

/** Chips con el resumen de los datos; cada uno abre el asistente en su paso. */
function SettingsSummary(props: { place: SelectedPlace; settings: Settings; onEdit: (step: StepId) => void }) {
  const { settings: s } = props;
  const clothing = CLOTHING.find((c) => c.id === s.clothing);
  const chips: { step: StepId; text: string }[] = [
    { step: "place", text: props.place.label },
    { step: "load", text: loadText(s) },
    { step: "acclimatization", text: s.acclimatized ? "Aclimatado" : "No aclimatado" },
    { step: "where", text: `${WORKPLACE_TEXT[s.workplace]}${s.workplace === "sun" && s.restInShade ? " · descansa a la sombra" : ""} · ${s.urban ? "ciudad" : "campo abierto"}` },
    { step: "clothing", text: clothing && clothing.var > 0 ? `Ropa +${String(clothing.var).replace(".", ",")} °C` : "Ropa común" },
  ];
  return (
    <nav aria-label="Datos del trabajo (tocá para cambiar)" className="flex flex-col gap-2">
      <p className="label">Datos del trabajo · tocá para cambiar</p>
      <ul className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <li key={c.step}>
            <button
              type="button"
              onClick={() => props.onEdit(c.step)}
              className="press min-h-11 rounded-control border border-rule bg-panel px-3 text-sm font-medium hover:border-rule-strong"
            >
              {c.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TgbhApp() {
  const [place, setPlace] = useState<SelectedPlace | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  /** true si se muestra un pronóstico guardado porque no hubo conexión. */
  const [offline, setOffline] = useState(false);
  /** Paso del asistente abierto, o null si se muestra el resultado. */
  const [wizardStep, setWizardStep] = useState<number | null>(null);
  const [setupDone, setSetupDone] = useState(false);
  /** Día elegido en las pestañas; null = automático. */
  const [dayIndex, setDayIndex] = useState<number | null>(null);

  const requestRef = useRef<AbortController | null>(null);

  // Pide el pronóstico para una ubicación (cancela el pedido anterior si había).
  const loadForecast = useCallback((p: SelectedPlace) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError(null);
    fetch(`/api/forecast?lat=${p.latitude}&lon=${p.longitude}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "No se pudo obtener el pronóstico");
        setForecast(fromDTO(data as ForecastDTO));
        setOffline(false);
        writeStorage(FORECAST_KEY, { latitude: p.latitude, longitude: p.longitude, data } satisfies StoredForecast);
      })
      .catch((err: Error) => {
        if (err.name === "AbortError") return;
        // Sin conexión o el proveedor falló: usar el último pronóstico guardado
        // para esta misma ubicación, avisando de cuándo es (CLAUDE.md §6).
        const stored = readStorage<StoredForecast>(FORECAST_KEY);
        if (stored && stored.latitude === p.latitude && stored.longitude === p.longitude) {
          setForecast(fromDTO(stored.data));
          setOffline(true);
        } else {
          setForecast(null);
          setError(`${err.message}. Revisá la conexión y volvé a intentar.`);
        }
      })
      .finally(() => {
        if (requestRef.current === controller) setLoading(false);
      });
  }, []);

  // Recupera lo guardado en el navegador al abrir. Se hace en un efecto (y no
  // en el estado inicial) porque en el servidor no existe localStorage.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de localStorage al montar */
    const savedPlace = readStorage<SelectedPlace>(PLACE_KEY);
    const savedSettings = readStorage<unknown>(SETTINGS_KEY);
    // normalizeSettings también traduce lo guardado por versiones anteriores.
    if (savedSettings) setSettings(normalizeSettings(savedSettings));
    if (savedPlace && savedSettings) {
      setPlace(savedPlace);
      setSetupDone(true);
      loadForecast(savedPlace);
    } else {
      // Primera vez: arranca el asistente.
      setWizardStep(0);
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => requestRef.current?.abort();
  }, [loadForecast]);

  useEffect(() => {
    if (loaded && setupDone) writeStorage(SETTINGS_KEY, settings);
  }, [settings, loaded, setupDone]);

  const days = useMemo(
    () => (forecast && place ? evaluateForecast(forecast.hours, place, settings) : []),
    [forecast, place, settings],
  );

  function choosePlace(p: SelectedPlace) {
    setPlace(p);
    setDayIndex(null);
    writeStorage(PLACE_KEY, p);
    loadForecast(p);
  }

  function finishWizard() {
    setSetupDone(true);
    writeStorage(SETTINGS_KEY, settings);
    setWizardStep(null);
    window.scrollTo({ top: 0 });
  }

  if (!loaded) return null;

  if (wizardStep !== null) {
    return (
      <Wizard
        step={wizardStep}
        onStep={setWizardStep}
        place={place}
        onPlace={choosePlace}
        settings={settings}
        onSettings={setSettings}
        onDone={finishWizard}
        canFinishEarly={setupDone && place !== null}
      />
    );
  }

  // Automático: si a hoy le quedan menos de 6 horas, mostrar mañana.
  const autoDay = days.length > 1 && days[0].hours.length < 6 ? 1 : 0;
  const selectedDay = Math.min(dayIndex ?? autoDay, Math.max(days.length - 1, 0));
  const day = days[selectedDay];
  const now = days[0]?.hours[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      {!OFFICIAL_DATA_CONFIRMED && (
        <p className="rounded-control border border-dashed border-rule-strong px-4 py-3 text-sm">
          <strong>Versión de prueba:</strong> los valores de la Res. SRT 30/2023 cargados en la app todavía no fueron
          revisados. No usar para decidir.
        </p>
      )}

      {!METABOLIC_TASKS_CONFIRMED && workMetabolicRate(settings).source === "tasks" && (
        <p className="rounded-control border border-dashed border-rule-strong px-4 py-3 text-sm text-pretty">
          <strong>Tabla en revisión:</strong> los valores de tasa metabólica por tarea (Tabla 4) todavía no fueron
          revisados contra la norma. Para decidir, usá el modo por tipo de esfuerzo.
        </p>
      )}

      {place && <SettingsSummary place={place} settings={settings} onEdit={(s) => setWizardStep(STEPS.indexOf(s))} />}

      {settings.workplace === "indoors" && (
        <p className="rounded-control border border-dashed border-rule-strong px-4 py-3 text-sm text-pretty">
          <strong>Bajo techo, el resultado es un mínimo.</strong> El pronóstico no mide el interior: se calcula como
          si fuera sombra al aire libre. Un galpón con techo de chapa, poca ventilación o fuentes de calor (hornos,
          motores, vapor) puede estar bastante más caliente. Ahí hay que medir el TGBH con instrumento.
        </p>
      )}

      {loading && !forecast && (
        <p role="status" className="label">
          Cargando pronóstico…
        </p>
      )}
      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-card bg-bad-soft p-5">
          <p className="font-medium">{error}</p>
          {place && (
            <button type="button" onClick={() => loadForecast(place)} className="press min-h-11 self-start rounded-control bg-ink px-5 font-medium text-paper">
              Volver a intentar
            </button>
          )}
        </div>
      )}

      {forecast && offline && (
        <p role="status" className="rounded-control bg-panel px-4 py-3 text-sm shadow-card">
          <strong>Sin conexión.</strong> Se muestra el último pronóstico guardado (obtenido el{" "}
          {timeFormat.format(forecast.fetchedAt)}), que puede no estar actualizado.
        </p>
      )}

      {forecast && now && <NowCard hour={now} settings={settings} />}

      {forecast && day && (
        <section aria-labelledby="day-title" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <h2 id="day-title" className="font-display text-4xl leading-none">
              El día
            </h2>
            <div role="tablist" aria-label="Elegir día" className="flex rounded-control bg-panel p-1 shadow-card">
              {days.map((d, i) => (
                <button
                  key={d.day}
                  type="button"
                  role="tab"
                  aria-selected={i === selectedDay}
                  onClick={() => setDayIndex(i)}
                  className={`press min-h-11 rounded-inner px-3 text-sm font-medium capitalize ${i === selectedDay ? "bg-ink text-paper" : "hover:bg-paper"}`}
                >
                  {i === 0 ? "Hoy" : tabFormat.format(d.hours[0].time)}
                </button>
              ))}
            </div>
          </div>

          {selectedDay > 0 && (
            <p className="text-sm text-muted text-pretty">
              Pronóstico a {selectedDay} {selectedDay === 1 ? "día" : "días"}: es menos preciso que el de hoy y puede
              cambiar. Volvé a revisarlo ese mismo día antes de organizar el trabajo.
            </p>
          )}

          <div className="flex flex-col gap-3 rounded-card bg-panel px-3 py-4 shadow-card">
            {day.bestHours.length > 0 && (
              <p className="text-sm">
                <span className="label mr-2">Mejores horas</span>
                <span className="font-mono">
                  {day.bestHours.map((t) => `${String(localHour(t)).padStart(2, "0")} h`).join(" · ")}
                </span>
              </p>
            )}
            <DayClock day={day} settings={settings} nowTime={selectedDay === 0 && now ? now.time : null} />
          </div>

          <HourList day={day} settings={settings} />

          <p className="text-sm text-muted">
            Datos meteorológicos:{" "}
            <a href="https://open-meteo.com/" className="underline underline-offset-4">
              Open-Meteo
            </a>{" "}
            (licencia{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/deed.es" className="underline underline-offset-4">
              CC BY 4.0
            </a>
            ). Pronóstico obtenido el {timeFormat.format(forecast.fetchedAt)} (hora argentina)
          </p>
        </section>
      )}
    </div>
  );
}
