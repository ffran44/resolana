// Modelo de Liljegren et al. (2008) para estimar la temperatura de globo (Tg)
// y la de bulbo húmedo natural (Tnw) a partir de datos meteorológicos.
// Sigue la implementación de referencia en C de los autores (wbgt.c).
// Ver physics.ts para la cita completa.
//
// Unidades internas: temperaturas en K, presión en hPa, viento en m/s,
// radiación en W/m².

import {
  KELVIN,
  PRANDTL,
  R_AIR,
  RATIO,
  STEFAN_BOLTZMANN,
  atmosphericEmissivity,
  dewPoint,
  diffusivity,
  heatOfEvaporation,
  saturationVaporPressure,
  thermalConductivity,
  viscosity,
} from "./physics";

// Globo negro estándar (150 mm en la norma; el modelo usa el de 2" de los autores)
const EMIS_GLOBE = 0.95;
const ALB_GLOBE = 0.05;
const D_GLOBE = 0.0508; // m

// Mecha del bulbo húmedo
const EMIS_WICK = 0.95;
const ALB_WICK = 0.4;
const D_WICK = 0.007; // m
const L_WICK = 0.0254; // m

// Superficie del suelo
const EMIS_SFC = 0.999;
const ALB_SFC = 0.45;

/** Viento mínimo (m/s): con menos, el modelo se vuelve inestable. Valor de la implementación de referencia. */
export const MIN_SPEED = 0.13;
/** Por debajo de este coseno cenital (~89,5°) el sol se trata como difuso. */
export const CZA_MIN = 0.00873;
/** Tope de la radiación medida respecto de la del tope de la atmósfera. */
export const NORMSOLAR_MAX = 0.85;
const SOLAR_CONST = 1367; // W/m²
const REF_HEIGHT = 2.0; // m
const CONVERGENCE = 0.02;
const MAX_ITER = 50;

export class ConvergenceError extends Error {}

function sphereHeatTransfer(tK: number, pressure: number, speed: number): number {
  const density = (pressure * 100) / (R_AIR * tK);
  const re = (Math.max(speed, MIN_SPEED) * density * D_GLOBE) / viscosity(tK);
  const nu = 2.0 + 0.6 * Math.sqrt(re) * Math.pow(PRANDTL, 0.3333);
  return (nu * thermalConductivity(tK)) / D_GLOBE;
}

function cylinderHeatTransfer(tK: number, pressure: number, speed: number): number {
  // Bedingfield & Drew (1950)
  const a = 0.56;
  const b = 0.281;
  const c = 0.4;
  const density = (pressure * 100) / (R_AIR * tK);
  const re = (Math.max(speed, MIN_SPEED) * density * D_WICK) / viscosity(tK);
  const nu = b * Math.pow(re, 1 - c) * Math.pow(PRANDTL, 1 - a);
  return (nu * thermalConductivity(tK)) / D_WICK;
}

export interface MeteoState {
  /** Temperatura del aire (K). */
  tairK: number;
  /** Humedad relativa (fracción 0–1). */
  rh: number;
  /** Presión (hPa). */
  pressure: number;
  /** Viento a 2 m (m/s). */
  speed: number;
  /** Radiación solar global horizontal que le llega al globo / mecha (W/m²). */
  solar: number;
  /** Fracción directa de la radiación (0–1). */
  fdir: number;
  /**
   * Radiación global que ilumina el suelo alrededor (W/m²), de la que sale el
   * reflejo que recibe el sensor desde abajo. Por defecto es igual a `solar`
   * (como en el modelo original). A la sombra de un toldo o un árbol el suelo
   * de alrededor sigue al sol, así que se pasa la radiación global del lugar.
   */
  groundSolar?: number;
  /** Coseno del ángulo cenital. */
  cza: number;
}

/** Temperatura de globo (K). */
export function globeTemperature(m: MeteoState): number {
  const tsfc = m.tairK;
  let prev = m.tairK;
  for (let iter = 0; iter < MAX_ITER; iter++) {
    const tref = 0.5 * (prev + m.tairK);
    const h = sphereHeatTransfer(tref, m.pressure, m.speed);
    const directTerm = m.fdir > 0 ? m.fdir * (1 / (2 * m.cza) - 1) : 0;
    // Original: solar·(directTerm + 1 + ALB_SFC). Se separa el reflejo del
    // suelo (ALB_SFC·groundSolar) para poder modelar la sombra; con
    // groundSolar = solar da exactamente lo mismo.
    const ground = m.groundSolar ?? m.solar;
    const tg = Math.pow(
      0.5 *
        (atmosphericEmissivity(m.tairK, m.rh) * Math.pow(m.tairK, 4) +
          EMIS_SFC * Math.pow(tsfc, 4)) -
        (h / (STEFAN_BOLTZMANN * EMIS_GLOBE)) * (prev - m.tairK) +
        (1 / (2 * STEFAN_BOLTZMANN * EMIS_GLOBE)) *
          (1 - ALB_GLOBE) *
          (m.solar * (directTerm + 1) + ALB_SFC * ground),
      0.25,
    );
    if (Math.abs(tg - prev) < CONVERGENCE) return tg;
    prev = 0.9 * prev + 0.1 * tg;
  }
  throw new ConvergenceError("La temperatura de globo no convergió");
}

/**
 * Temperatura de bulbo húmedo (K).
 * natural = true: bulbo húmedo natural (Tnw), con radiación.
 * natural = false: bulbo húmedo psicrométrico (sin radiación), útil para validar.
 */
export function wetBulbTemperature(m: MeteoState, natural = true): number {
  const a = 0.56; // Bedingfield & Drew
  const tsfc = m.tairK;
  const sza = Math.acos(Math.min(1, Math.max(-1, m.cza)));
  const eair = m.rh * saturationVaporPressure(m.tairK);
  let prev = dewPoint(eair);
  const rad = natural ? 1 : 0;

  for (let iter = 0; iter < MAX_ITER; iter++) {
    const tref = 0.5 * (prev + m.tairK);
    const h = cylinderHeatTransfer(tref, m.pressure, m.speed);
    const directTerm =
      m.fdir > 0 ? m.fdir * (Math.tan(sza) / Math.PI + (0.25 * D_WICK) / L_WICK) : 0;
    // Igual que en el globo: el reflejo del suelo va aparte (ver groundSolar).
    const ground = m.groundSolar ?? m.solar;
    const fatm =
      STEFAN_BOLTZMANN *
        EMIS_WICK *
        (0.5 *
          (atmosphericEmissivity(m.tairK, m.rh) * Math.pow(m.tairK, 4) +
            EMIS_SFC * Math.pow(tsfc, 4)) -
          Math.pow(prev, 4)) +
      (1 - ALB_WICK) *
        (m.solar * ((1 - m.fdir) * (1 + (0.25 * D_WICK) / L_WICK) + directTerm) + ALB_SFC * ground);
    const ewick = saturationVaporPressure(prev);
    const density = (m.pressure * 100) / (R_AIR * tref);
    const sc = viscosity(tref) / (density * diffusivity(tref, m.pressure));
    const twb =
      m.tairK -
      (heatOfEvaporation(tref) / RATIO) *
        ((ewick - eair) / (m.pressure - ewick)) *
        Math.pow(PRANDTL / sc, a) +
      (fatm / h) * rad;
    if (Math.abs(twb - prev) < CONVERGENCE) return twb;
    prev = 0.9 * prev + 0.1 * twb;
  }
  throw new ConvergenceError("La temperatura de bulbo húmedo no convergió");
}

/**
 * Clase de estabilidad atmosférica (1 = muy inestable … 6 = muy estable) por el
 * método SRDT (radiación solar y diferencia vertical de temperatura), EPA (2000).
 * De noche hace falta la diferencia de temperatura vertical (dT); como los
 * pronósticos no la traen, se usa dT < 0, igual que la implementación de referencia.
 */
export function stabilityClass(daytime: boolean, speed: number, solar: number, dT = -1): number {
  const table = [
    [1, 1, 2, 4, 0, 5, 6, 0],
    [1, 2, 3, 4, 0, 5, 6, 0],
    [2, 2, 3, 4, 0, 4, 4, 0],
    [3, 3, 4, 4, 0, 0, 0, 0],
    [3, 4, 4, 4, 0, 0, 0, 0],
  ];
  let i: number;
  let j: number;
  if (daytime) {
    if (solar >= 925) j = 0;
    else if (solar >= 675) j = 1;
    else if (solar >= 175) j = 2;
    else j = 3;
    if (speed >= 6) i = 4;
    else if (speed >= 5) i = 3;
    else if (speed >= 3) i = 2;
    else if (speed >= 2) i = 1;
    else i = 0;
  } else {
    j = dT >= 0 ? 6 : 5;
    if (speed >= 2.5) i = 2;
    else if (speed >= 2) i = 1;
    else i = 0;
  }
  return table[i][j];
}

/**
 * Lleva el viento medido a una altura cualquiera a 2 m (ley potencial con
 * exponentes según estabilidad). Devuelve como mínimo MIN_SPEED.
 */
export function windAt2m(speed: number, heightM: number, stability: number, urban: boolean): number {
  const urbanExp = [0.15, 0.15, 0.2, 0.25, 0.3, 0.3];
  const ruralExp = [0.07, 0.07, 0.1, 0.15, 0.35, 0.55];
  const exp = (urban ? urbanExp : ruralExp)[stability - 1];
  return Math.max(speed * Math.pow(REF_HEIGHT / heightM, exp), MIN_SPEED);
}

/**
 * Ajusta la radiación y calcula la fracción directa.
 * - Si no hay sol (cza ≤ CZA_MIN) todo se trata como difuso.
 * - La radiación se limita al 85 % de la del tope de la atmósfera.
 * - Si el proveedor da la radiación directa, se usa; si no, se estima con la
 *   correlación de Liljegren et al. (2008).
 */
export function solarComponents(params: {
  solar: number;
  direct?: number;
  cza: number;
  distanceFactor: number;
}): { solar: number; fdir: number } {
  const { cza, distanceFactor } = params;
  let solar = Math.max(0, params.solar);
  if (cza <= CZA_MIN || solar === 0) return { solar, fdir: 0 };

  const toa = SOLAR_CONST * cza * distanceFactor;
  const normsolar = Math.min(solar / toa, NORMSOLAR_MAX);
  solar = normsolar * toa;

  let fdir: number;
  if (params.direct !== undefined && params.solar > 0) {
    fdir = Math.min(Math.max(params.direct / params.solar, 0), 1);
  } else {
    fdir = Math.exp(3 - 1.34 * normsolar - 1.65 / normsolar);
    fdir = Math.min(Math.max(fdir, 0), 0.9);
  }
  return { solar, fdir };
}

export { KELVIN };
