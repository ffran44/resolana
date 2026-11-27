import { describe, expect, it } from "vitest";
import {
  actionLimit,
  assess,
  effectiveWbgt,
  permissibleLimit,
  roundDown01,
  roundUp01,
  workMinutesPerHour,
} from "./index";

// Filas copiadas de las tablas del Anexo IF-2023-82368389-APN-GP#SRT.
// Las tablas son las ecuaciones redondeadas a 0,1, así que la ecuación tiene
// que dar el mismo número (±0,05).

// Tabla 8 (VLP, aclimatados), págs. 28–29. [TM en W, TGBHef límite en °C]
const TABLE_8: [number, number][] = [
  [100, 33.7], [110, 33.2], [115, 33.0], [140, 32.0], [186, 30.6],
  [214, 29.9], [261, 28.9], [300, 28.2], [346, 27.5], [382, 27.0],
  [415, 26.6], [467, 26.0], [526, 25.4], [570, 25.0], [606, 24.7],
];

// Tabla 9 (VLA, y límite para no aclimatados), págs. 32–33.
const TABLE_9: [number, number][] = [
  [100, 31.7], [114, 30.9], [132, 30.0], [160, 28.8], [180, 28.1],
  [183, 28.0], [215, 27.0], [257, 25.9], [298, 25.0], [334, 24.3],
  [381, 23.5], [420, 22.9], [520, 21.6], [573, 21.0], [602, 20.7],
];

describe("valores límite (Res. SRT 30/2023)", () => {
  it.each(TABLE_8)("VLP con TM %i W coincide con la Tabla 8 (%f °C)", (tm, expected) => {
    expect(Math.abs(permissibleLimit(tm) - expected)).toBeLessThanOrEqual(0.0501);
  });

  it.each(TABLE_9)("VLA con TM %i W coincide con la Tabla 9 (%f °C)", (tm, expected) => {
    expect(Math.abs(actionLimit(tm) - expected)).toBeLessThanOrEqual(0.0501);
  });

  it("rechaza tasas metabólicas inválidas", () => {
    expect(() => permissibleLimit(0)).toThrow();
    expect(() => actionLimit(-5)).toThrow();
  });
});

describe("redondeo conservador", () => {
  it("el TGBH redondea hacia arriba y el límite hacia abajo", () => {
    expect(roundUp01(28.01)).toBe(28.1);
    expect(roundUp01(28.0)).toBe(28.0);
    expect(roundDown01(28.09)).toBe(28.0);
    expect(roundDown01(28.1)).toBe(28.1);
  });
});

describe("TGBHef", () => {
  it("suma el VAR de la Tabla 1", () => {
    expect(effectiveWbgt(25, "workClothes")).toBe(25);
    expect(effectiveWbgt(25, "smsCoveralls")).toBe(25.5);
    expect(effectiveWbgt(25, "vaporBarrier")).toBe(36);
  });
});

describe("assess", () => {
  it("no aclimatado usa el VLA como límite", () => {
    const r = assess({ wbgt: 28.5, clothing: "workClothes", metabolicRateW: 180, acclimatized: false });
    expect(r.limit).toBe(28.1);
    expect(r.level).toBe("abovePermissible");
  });

  it("aclimatado entre VLA y VLP queda en 'por encima del límite de acción'", () => {
    const r = assess({ wbgt: 28.5, clothing: "workClothes", metabolicRateW: 180, acclimatized: true });
    expect(r.limit).toBe(30.7);
    expect(r.level).toBe("aboveAction");
  });

  it("la ropa puede hacer que se supere el límite", () => {
    const r = assess({ wbgt: 27.5, clothing: "doubleLayer", metabolicRateW: 180, acclimatized: true });
    expect(r.wbgtEffective).toBe(30.5);
    expect(r.level).toBe("aboveAction");
  });
});

describe("régimen trabajo–descanso (Anexo §9.1)", () => {
  it("aplica ft = (A − B) / ((C − D) + (A − B)) × 60", () => {
    // A=33.7, B=27.7, C=32, D=29 → 6 / (3 + 6) × 60 = 40 min
    expect(workMinutesPerHour({ restLimitA: 33.7, restWbgtB: 27.7, workWbgtC: 32, workLimitD: 29 })).toBe(40);
  });

  it("devuelve 60 si no se supera el límite en el puesto", () => {
    expect(workMinutesPerHour({ restLimitA: 33.7, restWbgtB: 25, workWbgtC: 28, workLimitD: 29 })).toBe(60);
  });

  it("devuelve null si el descanso no es más fresco que su límite (B ≥ A)", () => {
    expect(workMinutesPerHour({ restLimitA: 33.7, restWbgtB: 34, workWbgtC: 35, workLimitD: 29 })).toBeNull();
  });
});
