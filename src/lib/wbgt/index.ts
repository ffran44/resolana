// Estimación del TGBH (WBGT) a partir de datos meteorológicos de pronóstico.
//
// Es una ESTIMACIÓN, no una medición: el pronóstico no trae la temperatura de
// globo ni la de bulbo húmedo natural, así que se calculan con el modelo de
// Liljegren et al. (2008). Validado contra el código C original de los autores
// (liljegren-reference.test.ts, 240 casos, diferencia máxima 0,003 °C).
// Liljegren reporta, contra mediciones, errores
// medios del orden de 1 °C o menos en el TGBH cuando los datos de entrada son
// medidos; con datos de pronóstico el error es mayor (depende del pronóstico).
//
// Fórmulas del TGBH: Res. SRT 30/2023, Anexo §4.1.4 (pág. 13 de 49), igual que ISO 7243:
//   Con carga solar: TGBH = 0.7·Tnw + 0.2·Tg + 0.1·Ta
//   Sin carga solar: TGBH = 0.7·Tnw + 0.3·Tg
//
// SOMBRA AL AIRE LIBRE (exposure = "shade"): se saca solo la radiación DIRECTA.
// El trabajador sigue recibiendo la radiación difusa del cielo y el reflejo del
// suelo de alrededor, que sigue al sol. Poner toda la radiación en cero es la
// aproximación de "interior" (iWBGT); Buzan et al. (2024) muestran que la
// sombra al aire libre y el interior dan valores distintos, y con el
// pronóstico real esa aproximación subestimaba la sombra hasta 5,7 °C
// (ver docs/decisiones.md, 2026-11-28).
//   Buzan, J. R., et al. (2024). Implementation and Evaluation of Wet Bulb Globe
//   Temperature Within Non-Urban Environments in the Community Land Model
//   Version 5. JAMES, 16, e2023MS003704. https://doi.org/10.1029/2023MS003704
//
// SUPUESTO DEL MODELO (Liljegren): la temperatura del suelo es igual a la del
// aire. Sobre asfalto, losa o chapa al sol el suelo está más caliente y el TGBH
// real puede ser mayor que el estimado.

import {
  KELVIN,
  globeTemperature,
  solarComponents,
  stabilityClass,
  wetBulbTemperature,
  windAt2m,
} from "./liljegren";
import { cosSolarZenith, earthSunDistanceFactor } from "./solar";

/** Al sol, o a la sombra al aire libre (sin radiación directa). */
export type Exposure = "sun" | "shade";

export interface WbgtInput {
  /** Instante del dato (valores instantáneos, no promedios horarios). */
  date: Date;
  latitude: number;
  longitude: number;
  /** Temperatura del aire a 2 m (°C). */
  airTemp: number;
  /** Humedad relativa (%). */
  relativeHumidity: number;
  /** Presión en superficie (hPa). */
  pressure: number;
  /** Velocidad del viento (m/s) medida a `windHeight`. */
  windSpeed: number;
  /** Altura del dato de viento (m). Por defecto 10 m, como dan los pronósticos. */
  windHeight?: number;
  /** Radiación solar global en el plano horizontal (W/m²). */
  solarRadiation: number;
  /** Radiación directa en el plano horizontal (W/m²), si el proveedor la da. */
  directRadiation?: number;
  /** "sun": al sol. "shade": a la sombra al aire libre (sin la radiación directa). */
  exposure: Exposure;
  /** Entorno urbano (afecta cómo se baja el viento a 2 m). Por defecto rural. */
  urban?: boolean;
}

export interface WbgtResult {
  /** TGBH (°C), sin redondear y sin corrección por ropa. */
  wbgt: number;
  /** Temperatura de bulbo húmedo natural (°C). */
  tnw: number;
  /** Temperatura de globo (°C). */
  tg: number;
  /** Temperatura del aire (°C). */
  ta: number;
  /** Fórmula usada. */
  formula: "withSolarLoad" | "withoutSolarLoad";
  /** Viento estimado a 2 m (m/s). */
  windSpeed2m: number;
  /** Coseno del ángulo cenital solar. */
  cosZenith: number;
}

function validate(input: WbgtInput): void {
  const checks: [boolean, string][] = [
    [input.relativeHumidity >= 0 && input.relativeHumidity <= 100, "humedad relativa fuera de 0–100 %"],
    [input.pressure > 500 && input.pressure < 1100, "presión fuera de rango"],
    [input.windSpeed >= 0, "viento negativo"],
    [input.solarRadiation >= 0, "radiación negativa"],
    [input.airTemp > -60 && input.airTemp < 60, "temperatura fuera de rango"],
  ];
  for (const [ok, msg] of checks) {
    if (!ok || Number.isNaN(input.airTemp)) throw new RangeError(`Dato meteorológico inválido: ${msg}`);
  }
}

export function estimateWbgt(input: WbgtInput): WbgtResult {
  validate(input);

  const cza = cosSolarZenith(input.date, input.latitude, input.longitude);
  const daytime = cza > 0;

  // Radiación del lugar, ya ajustada al máximo físico, y su fracción directa.
  const site = solarComponents({
    solar: input.solarRadiation,
    direct: input.directRadiation,
    cza,
    distanceFactor: earthSunDistanceFactor(input.date),
  });

  // La estabilidad se evalúa con la radiación del lugar (la sombra no cambia la
  // atmósfera), como hace el código original.
  const stability = stabilityClass(daytime, input.windSpeed, site.solar);
  const speed = windAt2m(input.windSpeed, input.windHeight ?? 10, stability, input.urban ?? false);

  // Al sol: toda la radiación. A la sombra: solo la difusa (sin directa), y el
  // suelo de alrededor sigue iluminado por la global.
  const onSensor =
    input.exposure === "sun"
      ? { solar: site.solar, fdir: site.fdir }
      : { solar: site.solar * (1 - site.fdir), fdir: 0 };

  const state = {
    tairK: input.airTemp + KELVIN,
    rh: input.relativeHumidity / 100,
    pressure: input.pressure,
    speed,
    solar: onSensor.solar,
    fdir: onSensor.fdir,
    groundSolar: site.solar,
    cza: Math.max(cza, 0),
  };

  const tg = globeTemperature(state) - KELVIN;
  const tnw = wetBulbTemperature(state, true) - KELVIN;
  const ta = input.airTemp;

  const formula = input.exposure === "sun" ? "withSolarLoad" : "withoutSolarLoad";
  const wbgt =
    formula === "withSolarLoad" ? 0.7 * tnw + 0.2 * tg + 0.1 * ta : 0.7 * tnw + 0.3 * tg;

  return { wbgt, tnw, tg, ta, formula, windSpeed2m: speed, cosZenith: cza };
}
