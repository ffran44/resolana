import { describe, expect, it } from "vitest";
import type { HourlyWeather } from "@/lib/weather/types";
import {
  DEFAULT_SETTINGS,
  evaluateForecast,
  evaluateHour,
  localDayKey,
  localHour,
  metabolicRateFor,
} from "./evaluate";

const LOC = { latitude: -34.6, longitude: -58.4 };

function hour(isoUtc: string, overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: new Date(isoUtc),
    airTemp: 32,
    relativeHumidity: 50,
    pressure: 1010,
    windSpeed10m: 3,
    solarRadiation: 900,
    directRadiation: null,
    cloudCover: 10,
    ...overrides,
  };
}

describe("metabolicRateFor", () => {
  it("usa el valor medio de la Tabla 5", () => {
    expect(metabolicRateFor("light")).toBe(180);
    expect(metabolicRateFor("moderate")).toBe(300);
    expect(metabolicRateFor("heavy")).toBe(415);
    expect(metabolicRateFor("veryHeavy")).toBe(520);
  });
});

describe("hora local argentina", () => {
  it("convierte UTC a UTC−3", () => {
    const d = new Date("2026-01-15T02:00:00Z"); // 23:00 del 14/01 en Argentina
    expect(localHour(d)).toBe(23);
    expect(localDayKey(d)).toBe("14/01/2026");
  });
});

describe("evaluateHour", () => {
  it("si falta un dato devuelve 'sin dato' en vez de inventar", () => {
    const r = evaluateHour(hour("2026-01-15T16:00:00Z", { airTemp: null }), LOC, DEFAULT_SETTINGS);
    expect(r.status).toBe("noData");
  });

  it("tarde de verano, carga moderada, aclimatado: supera algún límite", () => {
    const r = evaluateHour(hour("2026-01-15T16:00:00Z"), LOC, {
      ...DEFAULT_SETTINGS,
      category: "moderate",
      acclimatized: true,
    });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    // TGBH ≈ 30,2 °C; VLP(300 W) = 28,2 °C → supera el permisible
    expect(r.limit).toBe(28.2);
    expect(r.level).toBe("abovePermissible");
    expect(r.workMinutes).not.toBeNull();
    expect(r.workMinutes!).toBeGreaterThan(0);
    expect(r.workMinutes!).toBeLessThan(60);
  });

  it("de noche, fresco: por debajo del límite de acción y 60 min de trabajo", () => {
    const r = evaluateHour(
      hour("2026-01-15T07:00:00Z", { airTemp: 20, relativeHumidity: 60, solarRadiation: 0 }),
      LOC,
      { ...DEFAULT_SETTINGS, category: "light" },
    );
    expect(r.status === "ok" && r.level).toBe("belowAction");
    expect(r.status === "ok" && r.workMinutes).toBe(60);
  });

  it("si el TGBH supera el límite de la zona de descanso, no hay régimen posible", () => {
    const r = evaluateHour(
      hour("2026-01-15T16:00:00Z", { airTemp: 40, relativeHumidity: 60 }),
      LOC,
      DEFAULT_SETTINGS,
    );
    expect(r.status === "ok" && r.workMinutes).toBeNull();
  });

  it("descansar a la sombra da más minutos de trabajo que descansar al sol", () => {
    const h = hour("2026-01-15T16:00:00Z");
    const s = { ...DEFAULT_SETTINGS, category: "moderate" as const, acclimatized: true };
    const sunRest = evaluateHour(h, LOC, s);
    const shadeRest = evaluateHour(h, LOC, { ...s, restInShade: true });
    if (sunRest.status !== "ok" || shadeRest.status !== "ok") throw new Error("sin dato");
    expect(shadeRest.workMinutes!).toBeGreaterThan(sunRest.workMinutes!);
    // El TGBH del puesto no cambia, solo el del descanso.
    expect(shadeRest.wbgtEffective).toBe(sunRest.wbgtEffective);
  });

  it("descanso a la sombra no aplica si ya se trabaja a la sombra", () => {
    const h = hour("2026-01-15T16:00:00Z");
    const s = { ...DEFAULT_SETTINGS, inSun: false, category: "moderate" as const };
    expect(evaluateHour(h, LOC, { ...s, restInShade: true })).toEqual(evaluateHour(h, LOC, s));
  });

  it("la ropa empeora el resultado", () => {
    const base = evaluateHour(hour("2026-01-15T16:00:00Z"), LOC, DEFAULT_SETTINGS);
    const suit = evaluateHour(hour("2026-01-15T16:00:00Z"), LOC, {
      ...DEFAULT_SETTINGS,
      clothing: "doubleLayer",
    });
    if (base.status !== "ok" || suit.status !== "ok") throw new Error("sin dato");
    expect(suit.wbgtEffective).toBeGreaterThan(base.wbgtEffective);
  });
});

describe("evaluateForecast", () => {
  it("agrupa por día local, descarta horas pasadas y elige las mejores horas", () => {
    const hours = [
      hour("2026-01-15T09:00:00Z", { airTemp: 24, solarRadiation: 200 }), // 06 h local
      hour("2026-01-15T12:00:00Z", { airTemp: 28, solarRadiation: 600 }), // 09 h
      hour("2026-01-15T16:00:00Z", { airTemp: 33, solarRadiation: 900 }), // 13 h
      hour("2026-01-15T20:00:00Z", { airTemp: 30, solarRadiation: 300 }), // 17 h
      hour("2026-01-16T01:00:00Z", { airTemp: 25, solarRadiation: 0 }), // 22 h, fuera del horario laboral
      hour("2026-01-16T12:00:00Z", { airTemp: 27, solarRadiation: 600 }), // día siguiente
    ];
    const days = evaluateForecast(hours, LOC, DEFAULT_SETTINGS, new Date("2026-01-15T11:30:00Z"));
    expect(days).toHaveLength(2);
    expect(days[0].day).toBe("15/01/2026");
    // la de las 06 h ya pasó
    expect(days[0].hours).toHaveLength(4);
    // Candidatas: 09, 13 y 17 h (la de 22 h queda fuera del horario laboral).
    // Se devuelven ordenadas por hora.
    expect(days[0].bestHours.map(localHour)).toEqual([9, 13, 17]);
    expect(days[0].bestHours[0].toISOString()).toBe("2026-01-15T12:00:00.000Z");
  });
});
