// Junta pronóstico + cálculo del TGBH + valores límite, hora por hora.
// Es la lógica que usa la pantalla principal, sin nada de UI.

import { METABOLIC_CATEGORIES, TM_TABLE_RANGE_W, type MetabolicCategoryId } from "@/data/limits";
import { WORK_TASKS } from "@/data/metabolicTasks";
import { CLOTHING, type ClothingId } from "@/data/clothing";
import {
  actionLimit,
  assess,
  effectiveWbgt,
  permissibleLimit,
  roundDown01,
  roundUp01,
  workMinutesPerHour,
  type RiskLevel,
} from "@/lib/limits";
import { estimateWbgt, type Exposure, type WbgtResult } from "@/lib/wbgt";
import type { HourlyWeather } from "@/lib/weather/types";

export const TIME_ZONE = "America/Argentina/Buenos_Aires";

/** Categorías que puede elegir el usuario (el "descanso" no es una tarea). */
export type WorkCategoryId = Exclude<MetabolicCategoryId, "rest">;

/**
 * Dónde se trabaja.
 * - "sun": al sol.
 * - "shade": a la sombra al aire libre (árbol, toldo, media sombra).
 * - "indoors": bajo techo. El pronóstico no permite estimar un interior: se
 *   calcula como la sombra al aire libre, que es un piso. Un galpón con techo
 *   de chapa o con fuentes de calor puede estar más caliente; la app lo avisa.
 */
export type Workplace = "sun" | "shade" | "indoors";

/** Una tarea de la Tabla 4 y cuántos minutos de la hora ocupa. */
export interface TaskShare {
  id: string;
  minutes: number;
}

/**
 * Cómo se obtiene la tasa metabólica (TM):
 * - "category": el valor medio de la categoría (Tabla 5).
 * - "tasks": las tareas de la Tabla 4, ponderadas por su tiempo (Anexo §4.2.2).
 */
export type MetabolicMode = "category" | "tasks";

export interface Settings {
  category: WorkCategoryId;
  metabolicMode: MetabolicMode;
  /** Solo cuenta en el modo "tasks". Se guarda aunque se vuelva a "category". */
  tasks: TaskShare[];
  acclimatized: boolean;
  workplace: Workplace;
  /**
   * Solo cuenta si se trabaja al sol: el descanso se hace a la sombra en el
   * mismo lugar. Entonces B (TGBH en zona de descanso) es el TGBH a la sombra.
   */
  restInShade: boolean;
  /**
   * Entorno urbano (ciudad o pueblo): edificios y árboles frenan el viento a la
   * altura de la persona, y con menos viento el TGBH sube. Por eso, ante la
   * duda, se asume urbano (lado conservador).
   */
  urban: boolean;
  clothing: ClothingId;
}

/** Valores por defecto: los conservadores (CLAUDE.md §8). */
export const DEFAULT_SETTINGS: Settings = {
  category: "veryHeavy",
  metabolicMode: "category",
  tasks: [],
  acclimatized: false,
  workplace: "sun",
  restInShade: false,
  urban: true,
  clothing: "workClothes",
};

const WORK_CATEGORY_IDS: readonly WorkCategoryId[] = ["light", "moderate", "heavy", "veryHeavy"];
const WORKPLACES: readonly Workplace[] = ["sun", "shade", "indoors"];
const METABOLIC_MODES: readonly MetabolicMode[] = ["category", "tasks"];
const TASK_IDS = new Set(WORK_TASKS.map((t) => t.id));

/** Se queda con las tareas válidas (que existan y con minutos entre 1 y 60), sin repetir. */
function normalizeTasks(raw: unknown): TaskShare[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TaskShare[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, minutes } = item as Record<string, unknown>;
    if (typeof id !== "string" || !TASK_IDS.has(id) || seen.has(id)) continue;
    if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 60) continue;
    seen.add(id);
    out.push({ id, minutes });
  }
  return out;
}

/**
 * Lee ajustes guardados (por ejemplo, de una versión anterior de la app) y
 * devuelve ajustes válidos. Lo que falte o sea inválido toma el valor
 * conservador por defecto. Versiones viejas guardaban `inSun` (true/false):
 * false se traduce a "a la sombra".
 */
export function normalizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  const bool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);

  const legacyWorkplace =
    typeof s.inSun === "boolean" ? (s.inSun ? "sun" : "shade") : undefined;

  return {
    category: pick(s.category, WORK_CATEGORY_IDS, DEFAULT_SETTINGS.category),
    metabolicMode: pick(s.metabolicMode, METABOLIC_MODES, DEFAULT_SETTINGS.metabolicMode),
    tasks: normalizeTasks(s.tasks),
    acclimatized: bool(s.acclimatized, DEFAULT_SETTINGS.acclimatized),
    workplace: pick(s.workplace ?? legacyWorkplace, WORKPLACES, DEFAULT_SETTINGS.workplace),
    restInShade: bool(s.restInShade, DEFAULT_SETTINGS.restInShade),
    urban: bool(s.urban, DEFAULT_SETTINGS.urban),
    clothing: pick(s.clothing, CLOTHING.map((c) => c.id as ClothingId), DEFAULT_SETTINGS.clothing),
  };
}

/**
 * Tasa metabólica de una categoría: el valor medio de la Tabla 5
 * (decisión del dueño, ver docs/decisiones.md).
 */
export function metabolicRateFor(category: MetabolicCategoryId): number {
  const c = METABOLIC_CATEGORIES.find((x) => x.id === category);
  if (!c) throw new RangeError(`Categoría desconocida: ${category}`);
  return c.meanW;
}

/**
 * TM ponderada en el tiempo (Anexo §4.2.2, pág. 21):
 *   TMpond = (TM1·t1 + TM2·t2 + … + TMn·tn) / (t1 + t2 + … + tn)
 * Devuelve null si no hay tareas válidas.
 */
export function weightedMetabolicRate(tasks: readonly TaskShare[]): number | null {
  let sumWt = 0;
  let sumT = 0;
  for (const share of tasks) {
    const task = WORK_TASKS.find((t) => t.id === share.id);
    if (!task || !(share.minutes > 0)) continue;
    sumWt += task.w * share.minutes;
    sumT += share.minutes;
  }
  return sumT > 0 ? sumWt / sumT : null;
}

export interface MetabolicRate {
  /** TM que se usa para los límites, en W. */
  w: number;
  /** De dónde sale: la categoría elegida o las tareas ponderadas. */
  source: MetabolicMode;
  /**
   * true si la TM pasa el máximo de las Tablas 8 y 9 (606 W). Se usa igual la
   * ecuación de la norma: da un límite más bajo, o sea más exigente.
   */
  aboveTableRange: boolean;
}

/**
 * TM con la que se evalúa. En el modo por tareas, si no hay ninguna tarea
 * válida, se usa la categoría elegida (que por defecto es la más pesada).
 * Nunca baja de 100 W, el mínimo de las tablas: debajo de eso la ecuación da
 * límites más altos, que no sería conservador.
 */
export function workMetabolicRate(settings: Settings): MetabolicRate {
  const weighted = settings.metabolicMode === "tasks" ? weightedMetabolicRate(settings.tasks) : null;
  const raw = weighted ?? metabolicRateFor(settings.category);
  const w = Math.max(TM_TABLE_RANGE_W.min, raw);
  return { w, source: weighted === null ? "category" : "tasks", aboveTableRange: w > TM_TABLE_RANGE_W.max };
}

/**
 * Categoría de la Tabla 5 que corresponde a una TM (es informativa, §4.2.3).
 * Si cae entre dos rangos (p. ej. 235,5 W), se toma la más pesada.
 */
export function categoryForRate(w: number): MetabolicCategoryId {
  const c = METABOLIC_CATEGORIES.find((x) => x.maxW === null || w <= x.maxW);
  return (c ?? METABOLIC_CATEGORIES[METABOLIC_CATEGORIES.length - 1]).id;
}

/** TM de la zona de descanso: la norma toma 100 W (Anexo §9.1, "TM ≤ 100W"). */
const REST_METABOLIC_RATE_W = 100;

export type HourResult =
  | { time: Date; status: "noData" }
  | {
      time: Date;
      status: "ok";
      wbgt: number;
      wbgtEffective: number;
      limit: number;
      actionLimit: number;
      level: RiskLevel;
      /** Minutos de trabajo por hora. null = el método no permite trabajar (ni descansando ahí se recupera). */
      workMinutes: number | null;
      /** Datos técnicos para el detalle (°C y m/s, sin redondear). */
      detail: WbgtResult;
      /** TGBHef en la zona de descanso usado en el régimen (null si no hizo falta calcularlo). */
      restWbgt: number | null;
      /**
       * Instante de la hora en el que se dio el peor valor (el que se usa):
       * el comienzo o el final de la hora.
       */
      peakTime: Date;
    };

type Location = { latitude: number; longitude: number };

/**
 * Evalúa UN instante del pronóstico. La pantalla usa evaluateHour, que toma
 * el peor de los dos extremos de la hora.
 */
export function evaluateInstant(hour: HourlyWeather, location: Location, settings: Settings): HourResult {
  const { airTemp, relativeHumidity, pressure, windSpeed10m, solarRadiation } = hour;
  if (
    airTemp === null ||
    relativeHumidity === null ||
    pressure === null ||
    windSpeed10m === null ||
    solarRadiation === null
  ) {
    // Regla conservadora: si falta un dato, no se inventa (CLAUDE.md §8).
    return { time: hour.time, status: "noData" };
  }

  const wbgtFor = (exposure: Exposure) =>
    estimateWbgt({
      date: hour.time,
      latitude: location.latitude,
      longitude: location.longitude,
      airTemp,
      relativeHumidity,
      pressure,
      windSpeed: windSpeed10m,
      solarRadiation,
      directRadiation: hour.directRadiation ?? undefined,
      exposure,
      urban: settings.urban,
    });

  // Bajo techo se calcula como sombra al aire libre (ver Workplace).
  const exposure: Exposure = settings.workplace === "sun" ? "sun" : "shade";

  let detail: WbgtResult;
  let restDetail: WbgtResult | null = null;
  try {
    detail = wbgtFor(exposure);
    if (settings.workplace === "sun" && settings.restInShade) restDetail = wbgtFor("shade");
  } catch {
    return { time: hour.time, status: "noData" };
  }
  const wbgt = detail.wbgt;

  const tm = workMetabolicRate(settings).w;
  const a = assess({ wbgt, clothing: settings.clothing, metabolicRateW: tm, acclimatized: settings.acclimatized });

  let workMinutes: number | null = 60;
  let restWbgt: number | null = null;
  if (a.level === "abovePermissible") {
    // Fórmula general del Anexo §9.1 (decisión del dueño).
    // B: si se trabaja al sol y se descansa a la sombra, B es el TGBH a la
    // sombra (con la misma ropa). Si no, se descansa ahí mismo (B = C), que es
    // lo conservador.
    // A: límite en la zona de descanso con TM = 100 W. Para no aclimatados se
    // usa su propio límite (VLA), confirmado por el dueño — ver docs/decisiones.md.
    const restLimitA = roundDown01(
      settings.acclimatized
        ? permissibleLimit(REST_METABOLIC_RATE_W)
        : actionLimit(REST_METABOLIC_RATE_W),
    );
    const restWbgtB = restDetail
      ? roundUp01(effectiveWbgt(restDetail.wbgt, settings.clothing))
      : a.wbgtEffective;
    restWbgt = restWbgtB;
    workMinutes = workMinutesPerHour({
      restLimitA,
      restWbgtB,
      workWbgtC: a.wbgtEffective,
      workLimitD: a.limit,
    });
  }

  return {
    time: hour.time,
    status: "ok",
    wbgt,
    wbgtEffective: a.wbgtEffective,
    limit: a.limit,
    actionLimit: a.actionLimit,
    level: a.level,
    workMinutes,
    detail,
    restWbgt,
    peakTime: hour.time,
  };
}

const HOUR_MS = 60 * 60 * 1000;

/** Orden de gravedad: menos minutos de trabajo es peor; a igualdad, más TGBH. */
function severity(r: Extract<HourResult, { status: "ok" }>): [number, number] {
  return [r.workMinutes === null ? -1 : r.workMinutes, -r.wbgtEffective];
}

/**
 * Evalúa la hora que va de `start` a `end` (una hora después) y se queda con
 * el PEOR de los dos instantes (CLAUDE.md §8: "usar el valor más alto de TGBH
 * dentro de esa hora"). Los datos del pronóstico son instantáneos y el calor
 * cambia dentro de la hora: de mañana sube hasta el final, de tarde baja.
 * Con el pronóstico real, mirar solo el comienzo subestimaba el TGBH 0,5 a
 * 1 °C en promedio y hasta 3,3 °C (docs/decisiones.md, 2026-11-28).
 *
 * Si falta el instante final (o no es la hora siguiente), la hora queda
 * "sin dato": no se inventa.
 */
export function evaluateHour(
  start: HourlyWeather,
  end: HourlyWeather | null,
  location: Location,
  settings: Settings,
): HourResult {
  if (!end || end.time.getTime() - start.time.getTime() !== HOUR_MS) {
    return { time: start.time, status: "noData" };
  }
  const a = evaluateInstant(start, location, settings);
  const b = evaluateInstant(end, location, settings);
  if (a.status !== "ok" || b.status !== "ok") return { time: start.time, status: "noData" };

  const [aMin, aWbgt] = severity(a);
  const [bMin, bWbgt] = severity(b);
  const worse = bMin < aMin || (bMin === aMin && bWbgt < aWbgt) ? b : a;
  return { ...worse, time: start.time };
}

const dayFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hourFormatter = new Intl.DateTimeFormat("es-AR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  hourCycle: "h23",
});

/** Clave del día en hora argentina, p. ej. "15/01/2026". */
export function localDayKey(date: Date): string {
  return dayFormatter.format(date);
}

/** Hora local argentina (0–23). */
export function localHour(date: Date): number {
  return Number(hourFormatter.format(date));
}

export interface DayResult {
  day: string;
  hours: HourResult[];
  /** Las horas más frescas del día en horario laboral, para tareas pesadas. */
  bestHours: Date[];
}

/** Horario en el que se buscan las "mejores horas" (hora local, inclusive). */
export const WORKDAY = { from: 6, to: 20 } as const;

export function evaluateForecast(
  hours: HourlyWeather[],
  location: { latitude: number; longitude: number },
  settings: Settings,
  now: Date = new Date(),
): DayResult[] {
  // Desde la hora actual (incluida) en adelante.
  const startOfHour = new Date(now);
  startOfHour.setUTCMinutes(0, 0, 0);
  const results = hours
    .map((h, i) => ({ h, next: hours[i + 1] ?? null }))
    .filter(({ h }) => h.time.getTime() >= startOfHour.getTime())
    .map(({ h, next }) => evaluateHour(h, next, location, settings));

  const byDay = new Map<string, HourResult[]>();
  for (const r of results) {
    const key = localDayKey(r.time);
    const list = byDay.get(key) ?? [];
    list.push(r);
    byDay.set(key, list);
  }

  return [...byDay.entries()].map(([day, dayHours]) => {
    const candidates = dayHours.filter(
      (h): h is Extract<HourResult, { status: "ok" }> =>
        h.status === "ok" && localHour(h.time) >= WORKDAY.from && localHour(h.time) <= WORKDAY.to,
    );
    const bestHours = [...candidates]
      .sort((x, y) => x.wbgtEffective - y.wbgtEffective || x.time.getTime() - y.time.getTime())
      .slice(0, 3)
      .map((h) => h.time)
      .sort((x, y) => x.getTime() - y.getTime());
    return { day, hours: dayHours, bestHours };
  });
}
