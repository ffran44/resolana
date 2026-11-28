// Compara nuestra implementación contra el código C original de Liljegren
// (vía lwbgt). Los casos se generan con scripts/liljegren_reference.py; si el
// archivo no existe todavía, el test se saltea.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { estimateWbgt } from "./index";

const FIXTURE = fileURLToPath(new URL("./__fixtures__/liljegren-reference.json", import.meta.url));

interface RefCase {
  place: string;
  input: {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    urban: number;
    latitude_deg_north: number;
    longitude_deg_east: number;
    solar_w_m2: number;
    pressure_hpa: number;
    air_temperature_c: number;
    relative_humidity_percent: number;
    wind_speed_m_s: number;
    wind_height_m: number;
  };
  expected: { wbgt: number; tg: number; tnw: number; windSpeed2m: number };
}

const cases: RefCase[] = existsSync(FIXTURE) ? JSON.parse(readFileSync(FIXTURE, "utf-8")).cases : [];

// Tolerancias: el C original devuelve float32, así que no se espera igualdad
// bit a bit. Diferencia máxima medida (2026-11-25, 240 casos): TGBH 0,003 °C,
// Tg 0,004 °C, Tnw 0,004 °C, viento 0,00001 m/s.
const TOL = { wbgt: 0.01, tg: 0.01, tnw: 0.01, wind: 0.001 };

describe.skipIf(cases.length === 0)("Liljegren: comparación con el código C original", () => {
  it.each(cases.map((c, i) => [i, c] as const))("caso %i", (_i, c) => {
    const inp = c.input;
    const r = estimateWbgt({
      date: new Date(Date.UTC(inp.year, inp.month - 1, inp.day, inp.hour, inp.minute)),
      latitude: inp.latitude_deg_north,
      longitude: inp.longitude_deg_east,
      airTemp: inp.air_temperature_c,
      relativeHumidity: inp.relative_humidity_percent,
      pressure: inp.pressure_hpa,
      windSpeed: inp.wind_speed_m_s,
      windHeight: inp.wind_height_m,
      solarRadiation: inp.solar_w_m2,
      exposure: "sun",
      urban: inp.urban === 1,
    });
    expect(Math.abs(r.windSpeed2m - c.expected.windSpeed2m)).toBeLessThanOrEqual(TOL.wind);
    expect(Math.abs(r.tg - c.expected.tg)).toBeLessThanOrEqual(TOL.tg);
    expect(Math.abs(r.tnw - c.expected.tnw)).toBeLessThanOrEqual(TOL.tnw);
    expect(Math.abs(r.wbgt - c.expected.wbgt)).toBeLessThanOrEqual(TOL.wbgt);
  });
});
