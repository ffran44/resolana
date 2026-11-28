import { describe, expect, it } from "vitest";
import { estimateWbgt, type WbgtInput } from "./index";
import { KELVIN, wetBulbTemperature, windAt2m, MIN_SPEED } from "./liljegren";
import { cosSolarZenith } from "./solar";

// Buenos Aires
const LAT = -34.6;
const LON = -58.4;

function input(overrides: Partial<WbgtInput> = {}): WbgtInput {
  return {
    // 15 de enero de 2026, 13:00 hora argentina (UTC−3) = 16:00 UTC
    date: new Date("2026-01-15T16:00:00Z"),
    latitude: LAT,
    longitude: LON,
    airTemp: 32,
    relativeHumidity: 50,
    pressure: 1010,
    windSpeed: 3,
    solarRadiation: 900,
    exposure: "sun",
    ...overrides,
  };
}

describe("posición del sol", () => {
  it("en el solsticio de verano el sol pasa cerca del cenit en Buenos Aires", () => {
    // Mediodía solar en lon −58,4° ≈ 15:54 UTC. Cenit esperado ≈ |−34,6 − (−23,44)| = 11,2°
    const cza = cosSolarZenith(new Date("2025-12-21T15:54:00Z"), LAT, LON);
    const zenithDeg = (Math.acos(cza) * 180) / Math.PI;
    expect(zenithDeg).toBeGreaterThan(10.5);
    expect(zenithDeg).toBeLessThan(12);
  });

  it("de noche el coseno cenital es negativo", () => {
    // 03:00 hora argentina = 06:00 UTC
    expect(cosSolarZenith(new Date("2026-01-15T06:00:00Z"), LAT, LON)).toBeLessThan(0);
  });
});

describe("bulbo húmedo psicrométrico", () => {
  it("coincide con Stull (2011): 20 °C y 50 % HR → 13,7 °C", () => {
    // Stull, R. (2011). Wet-Bulb Temperature from Relative Humidity and Air
    // Temperature. J. Appl. Meteor. Climatol., 50, 2267–2269. Ejemplo del paper.
    const twb =
      wetBulbTemperature(
        { tairK: 20 + KELVIN, rh: 0.5, pressure: 1013.25, speed: 3, solar: 0, fdir: 0, cza: 0 },
        false,
      ) - KELVIN;
    // Stull reporta su fórmula con error de ±0,3 °C; el modelo da 13,63 °C.
    expect(Math.abs(twb - 13.7)).toBeLessThan(0.3);
  });
});

describe("viento a 2 m", () => {
  it("el viento a 2 m es menor que a 10 m y nunca menor al mínimo", () => {
    expect(windAt2m(5, 10, 4, false)).toBeLessThan(5);
    expect(windAt2m(0, 10, 4, false)).toBe(MIN_SPEED);
  });
});

describe("estimateWbgt: comportamiento físico", () => {
  it("al sol: Tg > Ta y Tnw < Ta", () => {
    const r = estimateWbgt(input());
    expect(r.tg).toBeGreaterThan(r.ta);
    expect(r.tnw).toBeLessThan(r.ta);
    expect(r.formula).toBe("withSolarLoad");
  });

  it("da un TGBH razonable para una tarde de verano en Buenos Aires", () => {
    // 32 °C, 50 % HR, sol pleno: el TGBH al sol suele estar entre 27 y 33 °C.
    const r = estimateWbgt(input());
    expect(r.wbgt).toBeGreaterThan(27);
    expect(r.wbgt).toBeLessThan(33);
  });

  it("a la sombra el TGBH es menor que al sol", () => {
    const sun = estimateWbgt(input());
    const shade = estimateWbgt(input({ exposure: "shade" }));
    expect(shade.formula).toBe("withoutSolarLoad");
    expect(shade.wbgt).toBeLessThan(sun.wbgt);
  });
});

describe("sombra al aire libre (sin directa, con difusa y reflejo del suelo)", () => {
  // Mismo día: 900 W/m² globales, de los cuales 650 son directos (250 difusos).
  const sunny = { solarRadiation: 900, directRadiation: 650 };

  it("a la sombra sigue llegando radiación: Tg queda por encima de la del aire", () => {
    const shade = estimateWbgt(input({ ...sunny, exposure: "shade" }));
    expect(shade.tg).toBeGreaterThan(shade.ta + 1);
  });

  it("da más que la aproximación de interior (toda la radiación en cero)", () => {
    const shade = estimateWbgt(input({ ...sunny, exposure: "shade" }));
    const indoorApprox = estimateWbgt(input({ solarRadiation: 0, exposure: "shade" }));
    expect(shade.wbgt).toBeGreaterThan(indoorApprox.wbgt + 0.5);
  });

  it("con cielo nublado (todo difuso) la sombra se acerca al sol", () => {
    const overcast = { solarRadiation: 300, directRadiation: 0 };
    const sun = estimateWbgt(input({ ...overcast, exposure: "sun" }));
    const shade = estimateWbgt(input({ ...overcast, exposure: "shade" }));
    // Sin directa, el globo recibe lo mismo; solo cambia la fórmula (0,3·Tg vs 0,2·Tg + 0,1·Ta).
    expect(shade.tg).toBeCloseTo(sun.tg, 6);
    expect(shade.tnw).toBeCloseTo(sun.tnw, 6);
  });

  it("más radiación directa → más diferencia entre sol y sombra", () => {
    const diff = (direct: number) =>
      estimateWbgt(input({ solarRadiation: 900, directRadiation: direct, exposure: "sun" })).wbgt -
      estimateWbgt(input({ solarRadiation: 900, directRadiation: direct, exposure: "shade" })).wbgt;
    expect(diff(800)).toBeGreaterThan(diff(300));
  });

  it("de noche sol y sombra dan el mismo Tg y Tnw", () => {
    const night = { date: new Date("2026-01-15T06:00:00Z"), solarRadiation: 0 };
    const sun = estimateWbgt(input({ ...night, exposure: "sun" }));
    const shade = estimateWbgt(input({ ...night, exposure: "shade" }));
    expect(shade.tg).toBeCloseTo(sun.tg, 6);
    expect(shade.tnw).toBeCloseTo(sun.tnw, 6);
  });
});

describe("entorno urbano", () => {
  it("en la ciudad el viento a 2 m es menor y el TGBH al sol, mayor", () => {
    const rural = estimateWbgt(input());
    const urban = estimateWbgt(input({ urban: true }));
    expect(urban.windSpeed2m).toBeLessThan(rural.windSpeed2m);
    expect(urban.wbgt).toBeGreaterThan(rural.wbgt);
  });

  it("más humedad → TGBH más alto", () => {
    const dry = estimateWbgt(input({ relativeHumidity: 30 }));
    const humid = estimateWbgt(input({ relativeHumidity: 80 }));
    expect(humid.wbgt).toBeGreaterThan(dry.wbgt);
  });

  it("más radiación → TGBH más alto", () => {
    const cloudy = estimateWbgt(input({ solarRadiation: 200 }));
    const sunny = estimateWbgt(input({ solarRadiation: 900 }));
    expect(sunny.wbgt).toBeGreaterThan(cloudy.wbgt);
  });

  it("de noche, aire saturado: Tnw y Tg quedan cerca de Ta", () => {
    const r = estimateWbgt(
      input({ date: new Date("2026-01-15T06:00:00Z"), airTemp: 22, relativeHumidity: 100, solarRadiation: 0 }),
    );
    expect(Math.abs(r.tnw - 22)).toBeLessThan(1);
    expect(Math.abs(r.tg - 22)).toBeLessThan(1.5);
  });

  it("usa la radiación directa del proveedor si viene", () => {
    const r = estimateWbgt(input({ directRadiation: 700 }));
    expect(Number.isFinite(r.wbgt)).toBe(true);
  });

  it("rechaza datos imposibles", () => {
    expect(() => estimateWbgt(input({ relativeHumidity: 120 }))).toThrow(RangeError);
    expect(() => estimateWbgt(input({ windSpeed: -1 }))).toThrow(RangeError);
  });
});
