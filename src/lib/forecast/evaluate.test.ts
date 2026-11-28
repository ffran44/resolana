import { describe, expect, it } from "vitest";
import type { HourlyWeather } from "@/lib/weather/types";
import {
  DEFAULT_SETTINGS,
  evaluateForecast,
  evaluateHour,
  evaluateInstant,
  normalizeSettings,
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

describe("evaluateInstant", () => {
  it("si falta un dato devuelve 'sin dato' en vez de inventar", () => {
    const r = evaluateInstant(hour("2026-01-15T16:00:00Z", { airTemp: null }), LOC, DEFAULT_SETTINGS);
    expect(r.status).toBe("noData");
  });

  it("tarde de verano, carga moderada, aclimatado: supera algún límite", () => {
    const r = evaluateInstant(hour("2026-01-15T16:00:00Z"), LOC, {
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
    const r = evaluateInstant(
      hour("2026-01-15T07:00:00Z", { airTemp: 20, relativeHumidity: 60, solarRadiation: 0 }),
      LOC,
      { ...DEFAULT_SETTINGS, category: "light" },
    );
    expect(r.status === "ok" && r.level).toBe("belowAction");
    expect(r.status === "ok" && r.workMinutes).toBe(60);
  });

  it("si el TGBH supera el límite de la zona de descanso, no hay régimen posible", () => {
    const r = evaluateInstant(
      hour("2026-01-15T16:00:00Z", { airTemp: 40, relativeHumidity: 60 }),
      LOC,
      DEFAULT_SETTINGS,
    );
    expect(r.status === "ok" && r.workMinutes).toBeNull();
  });

  it("descansar a la sombra da más minutos de trabajo que descansar al sol", () => {
    const h = hour("2026-01-15T16:00:00Z");
    const s = { ...DEFAULT_SETTINGS, category: "moderate" as const, acclimatized: true };
    const sunRest = evaluateInstant(h, LOC, s);
    const shadeRest = evaluateInstant(h, LOC, { ...s, restInShade: true });
    if (sunRest.status !== "ok" || shadeRest.status !== "ok") throw new Error("sin dato");
    expect(shadeRest.workMinutes!).toBeGreaterThan(sunRest.workMinutes!);
    // El TGBH del puesto no cambia, solo el del descanso.
    expect(shadeRest.wbgtEffective).toBe(sunRest.wbgtEffective);
  });

  it("descanso a la sombra no aplica si ya se trabaja a la sombra", () => {
    const h = hour("2026-01-15T16:00:00Z");
    const s = { ...DEFAULT_SETTINGS, workplace: "shade" as const, category: "moderate" as const };
    expect(evaluateInstant(h, LOC, { ...s, restInShade: true })).toEqual(evaluateInstant(h, LOC, s));
  });

  it("la ropa empeora el resultado", () => {
    const base = evaluateInstant(hour("2026-01-15T16:00:00Z"), LOC, DEFAULT_SETTINGS);
    const suit = evaluateInstant(hour("2026-01-15T16:00:00Z"), LOC, {
      ...DEFAULT_SETTINGS,
      clothing: "doubleLayer",
    });
    if (base.status !== "ok" || suit.status !== "ok") throw new Error("sin dato");
    expect(suit.wbgtEffective).toBeGreaterThan(base.wbgtEffective);
  });
});

describe("evaluateHour: el peor valor dentro de la hora", () => {
  const s = { ...DEFAULT_SETTINGS, category: "moderate" as const, acclimatized: true };

  it("de mañana, si al final de la hora hace más calor, usa el final", () => {
    const start = hour("2026-01-15T13:00:00Z", { airTemp: 28, solarRadiation: 600 }); // 10 h
    const end = hour("2026-01-15T14:00:00Z", { airTemp: 31, solarRadiation: 800 }); // 11 h
    const r = evaluateHour(start, end, LOC, s);
    const atEnd = evaluateInstant(end, LOC, s);
    if (r.status !== "ok" || atEnd.status !== "ok") throw new Error("sin dato");
    // La hora se sigue llamando "10 h", pero con los valores de las 11:00.
    expect(r.time.toISOString()).toBe("2026-01-15T13:00:00.000Z");
    expect(r.peakTime.toISOString()).toBe("2026-01-15T14:00:00.000Z");
    expect(r.wbgtEffective).toBe(atEnd.wbgtEffective);
    expect(r.workMinutes).toBe(atEnd.workMinutes);
  });

  it("de tarde, si el calor baja, usa el comienzo", () => {
    const start = hour("2026-01-15T20:00:00Z", { airTemp: 31, solarRadiation: 400 }); // 17 h
    const end = hour("2026-01-15T21:00:00Z", { airTemp: 28, solarRadiation: 150 }); // 18 h
    const r = evaluateHour(start, end, LOC, s);
    if (r.status !== "ok") throw new Error("sin dato");
    expect(r.peakTime.toISOString()).toBe("2026-01-15T20:00:00.000Z");
  });

  it("nunca da un resultado mejor que cualquiera de los dos extremos", () => {
    const start = hour("2026-01-15T15:00:00Z", { airTemp: 33, solarRadiation: 900 });
    const end = hour("2026-01-15T16:00:00Z", { airTemp: 33, solarRadiation: 950 });
    const r = evaluateHour(start, end, LOC, s);
    for (const x of [evaluateInstant(start, LOC, s), evaluateInstant(end, LOC, s)]) {
      if (r.status !== "ok" || x.status !== "ok") throw new Error("sin dato");
      expect(r.wbgtEffective).toBeGreaterThanOrEqual(x.wbgtEffective);
      expect(r.workMinutes ?? -1).toBeLessThanOrEqual(x.workMinutes ?? -1);
    }
  });

  it("si falta el final de la hora, o no es la hora siguiente, queda sin dato", () => {
    const start = hour("2026-01-15T13:00:00Z");
    expect(evaluateHour(start, null, LOC, s).status).toBe("noData");
    expect(evaluateHour(start, hour("2026-01-15T15:00:00Z"), LOC, s).status).toBe("noData");
    expect(evaluateHour(start, hour("2026-01-15T14:00:00Z", { airTemp: null }), LOC, s).status).toBe("noData");
  });
});

describe("lugar de trabajo y entorno", () => {
  const h = hour("2026-01-15T16:00:00Z", { directRadiation: 650 });

  it("bajo techo se calcula igual que la sombra al aire libre", () => {
    const shade = evaluateInstant(h, LOC, { ...DEFAULT_SETTINGS, workplace: "shade" });
    const indoors = evaluateInstant(h, LOC, { ...DEFAULT_SETTINGS, workplace: "indoors" });
    expect(indoors).toEqual(shade);
  });

  it("a la sombra el TGBH es menor que al sol, pero no como si no hubiera radiación", () => {
    const sun = evaluateInstant(h, LOC, DEFAULT_SETTINGS);
    const shade = evaluateInstant(h, LOC, { ...DEFAULT_SETTINGS, workplace: "shade" });
    const noRadiation = evaluateInstant({ ...h, solarRadiation: 0, directRadiation: 0 }, LOC, {
      ...DEFAULT_SETTINGS,
      workplace: "shade",
    });
    if (sun.status !== "ok" || shade.status !== "ok" || noRadiation.status !== "ok") throw new Error("sin dato");
    expect(shade.wbgt).toBeLessThan(sun.wbgt);
    expect(shade.wbgt).toBeGreaterThan(noRadiation.wbgt);
  });

  it("en la ciudad (menos viento) el TGBH es mayor que en campo abierto", () => {
    const city = evaluateInstant(h, LOC, { ...DEFAULT_SETTINGS, urban: true });
    const field = evaluateInstant(h, LOC, { ...DEFAULT_SETTINGS, urban: false });
    if (city.status !== "ok" || field.status !== "ok") throw new Error("sin dato");
    expect(city.wbgt).toBeGreaterThan(field.wbgt);
  });
});

describe("normalizeSettings", () => {
  it("sin nada guardado devuelve los valores conservadores", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS).toMatchObject({ workplace: "sun", urban: true, acclimatized: false, category: "veryHeavy" });
  });

  it("traduce los ajustes de la versión anterior (inSun)", () => {
    expect(normalizeSettings({ inSun: false, category: "light" })).toMatchObject({ workplace: "shade", category: "light" });
    expect(normalizeSettings({ inSun: true })).toMatchObject({ workplace: "sun", urban: true });
  });

  it("descarta valores inválidos", () => {
    const s = normalizeSettings({ category: "rest", workplace: "luna", clothing: "pijama", urban: "sí" });
    expect(s.category).toBe("veryHeavy");
    expect(s.workplace).toBe("sun");
    expect(s.clothing).toBe("workClothes");
    expect(s.urban).toBe(true);
  });
});

describe("evaluateForecast", () => {
  /** Un día de verano hora por hora: calor y sol siguiendo al sol. */
  function summerDay(fromUtc: string, count: number): HourlyWeather[] {
    const t0 = new Date(fromUtc).getTime();
    return Array.from({ length: count }, (_, i) => {
      const time = new Date(t0 + i * 3600_000);
      const lh = localHour(time);
      const sun = Math.max(0, Math.sin((Math.PI * (lh - 6)) / 14));
      return hour(time.toISOString(), { airTemp: 21 + 12 * sun, solarRadiation: 950 * sun });
    });
  }

  it("agrupa por día local, descarta horas pasadas y elige las mejores horas", () => {
    // Desde las 06 h del 15/01 (09:00 UTC) hasta las 05 h del 17/01: 48 horas.
    const hours = summerDay("2026-01-15T09:00:00Z", 48);
    const days = evaluateForecast(hours, LOC, DEFAULT_SETTINGS, new Date("2026-01-15T11:30:00Z"));
    expect(days.map((d) => d.day)).toEqual(["15/01/2026", "16/01/2026", "17/01/2026"]);
    // Ya pasaron las 06, 07 y la mitad de las 08: arranca a las 08 h.
    expect(localHour(days[0].hours[0].time)).toBe(8);
    expect(days[0].hours).toHaveLength(16); // 08 a 23 h
    // Las mejores horas están en horario laboral, lejos del mediodía, y ordenadas.
    const best = days[1].bestHours.map(localHour);
    expect(best).toHaveLength(3);
    expect(best.every((h) => h >= 6 && h <= 20)).toBe(true);
    expect(best.some((h) => h >= 11 && h <= 16)).toBe(false);
    expect([...best].sort((a, b) => a - b)).toEqual(best);
    // La última hora del pronóstico no tiene "final de hora": queda sin dato.
    expect(days.at(-1)!.hours.at(-1)!.status).toBe("noData");
  });
});
