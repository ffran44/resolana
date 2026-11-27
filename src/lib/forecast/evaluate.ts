// Junta pronóstico + cálculo del TGBH + valores límite, hora por hora.
// Es la lógica que usa la pantalla principal, sin nada de UI.

import { METABOLIC_CATEGORIES, type MetabolicCategoryId } from "@/data/limits";
import type { ClothingId } from "@/data/clothing";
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
import { estimateWbgt, type WbgtResult } from "@/lib/wbgt";
import type { HourlyWeather } from "@/lib/weather/types";

export const TIME_ZONE = "America/Argentina/Buenos_Aires";

/** Categorías que puede elegir el usuario (el "descanso" no es una tarea). */
export type WorkCategoryId = Exclude<MetabolicCategoryId, "rest">;

export interface Settings {
  category: WorkCategoryId;
  acclimatized: boolean;
  inSun: boolean;
  /**
   * Solo cuenta si se trabaja al sol: el descanso se hace a la sombra en el
   * mismo lugar. Entonces B (TGBH en zona de descanso) es el TGBH sin carga solar.
   */
  restInShade: boolean;
  clothing: ClothingId;
}

/** Valores por defecto: los conservadores (CLAUDE.md §8). */
export const DEFAULT_SETTINGS: Settings = {
  category: "veryHeavy",
  acclimatized: false,
  inSun: true,
  restInShade: false,
  clothing: "workClothes",
};

/**
 * Tasa metabólica de una categoría: el valor medio de la Tabla 5
 * (decisión del dueño, ver docs/decisiones.md).
 */
export function metabolicRateFor(category: MetabolicCategoryId): number {
  const c = METABOLIC_CATEGORIES.find((x) => x.id === category);
  if (!c) throw new RangeError(`Categoría desconocida: ${category}`);
  return c.meanW;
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
    };

export function evaluateHour(
  hour: HourlyWeather,
  location: { latitude: number; longitude: number },
  settings: Settings,
): HourResult {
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

  const wbgtFor = (inSun: boolean) =>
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
      inSun,
    });

  let detail: WbgtResult;
  try {
    detail = wbgtFor(settings.inSun);
  } catch {
    return { time: hour.time, status: "noData" };
  }
  const wbgt = detail.wbgt;

  const tm = metabolicRateFor(settings.category);
  const a = assess({ wbgt, clothing: settings.clothing, metabolicRateW: tm, acclimatized: settings.acclimatized });

  let workMinutes: number | null = 60;
  let restWbgt: number | null = null;
  if (a.level === "abovePermissible") {
    // Fórmula general del Anexo §9.1 (decisión del dueño).
    // B: si se trabaja al sol y se descansa a la sombra, B es el TGBH sin carga
    // solar (con la misma ropa). Si no, se descansa ahí mismo (B = C), que es lo
    // conservador.
    // A: límite en la zona de descanso con TM = 100 W. Para no aclimatados se
    // usa su propio límite (VLA), confirmado por el dueño — ver docs/decisiones.md.
    const restLimitA = roundDown01(
      settings.acclimatized
        ? permissibleLimit(REST_METABOLIC_RATE_W)
        : actionLimit(REST_METABOLIC_RATE_W),
    );
    const restWbgtB =
      settings.inSun && settings.restInShade
        ? roundUp01(effectiveWbgt(wbgtFor(false).wbgt, settings.clothing))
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
  };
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
    .filter((h) => h.time.getTime() >= startOfHour.getTime())
    .map((h) => evaluateHour(h, location, settings));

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
