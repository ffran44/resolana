// Propiedades físicas del aire y del vapor de agua usadas por el modelo de
// Liljegren et al. (2008). Las fórmulas y constantes siguen la implementación
// de referencia en C de los autores (wbgt.c, Argonne National Laboratory).
//
// Liljegren, J. C., Carhart, R. A., Lawday, P., Tschopp, S., & Sharp, R. (2008).
// Modeling the Wet Bulb Globe Temperature Using Standard Meteorological
// Measurements. Journal of Occupational and Environmental Hygiene, 5(10), 645–655.
// https://doi.org/10.1080/15459620802310770
//
// Unidades: temperaturas en kelvin, presión en hPa (mb).

export const STEFAN_BOLTZMANN = 5.6696e-8; // W/(m²·K⁴)
export const CP = 1003.5; // calor específico del aire seco, J/(kg·K)
export const M_AIR = 28.97; // masa molar del aire, g/mol
export const M_H2O = 18.015; // masa molar del agua, g/mol
export const R_GAS = 8314.34; // constante de los gases, J/(kmol·K)
export const R_AIR = R_GAS / M_AIR;
export const PRANDTL = CP / (CP + 1.25 * R_AIR);
export const RATIO = (CP * M_AIR) / M_H2O;

export const KELVIN = 273.15;

/** Presión de vapor de saturación sobre agua líquida (hPa). Buck (1981), con factor 1.004 de aire húmedo. */
export function saturationVaporPressure(tK: number): number {
  const y = (tK - KELVIN) / (tK - 32.18);
  return 1.004 * 6.1121 * Math.exp(17.502 * y);
}

/** Punto de rocío (K) a partir de la presión de vapor (hPa). Inversa de la anterior. */
export function dewPoint(vaporPressure: number): number {
  const z = Math.log(vaporPressure / (6.1121 * 1.004));
  return KELVIN + (240.97 * z) / (17.502 - z);
}

/** Emisividad de la atmósfera (Oke, 1978), a partir de T (K) y HR (fracción 0–1). */
export function atmosphericEmissivity(tK: number, rhFraction: number): number {
  const e = rhFraction * saturationVaporPressure(tK);
  return 0.575 * Math.pow(e, 0.143);
}

/** Viscosidad dinámica del aire (kg/(m·s)). Bird, Stewart & Lightfoot (1960). */
export function viscosity(tK: number): number {
  const sigma = 3.617;
  const epsKappa = 97.0;
  const tr = tK / epsKappa;
  const omega = ((tr - 2.9) / 0.4) * -0.034 + 1.048;
  return (2.6693e-6 * Math.sqrt(M_AIR * tK)) / (sigma * sigma * omega);
}

/** Conductividad térmica del aire (W/(m·K)). Eucken. */
export function thermalConductivity(tK: number): number {
  return (CP + 1.25 * R_AIR) * viscosity(tK);
}

/** Difusividad del vapor de agua en el aire (m²/s). Bird, Stewart & Lightfoot (1960). */
export function diffusivity(tK: number, pressure: number): number {
  const pcrit13 = Math.pow(36.4 * 218.0, 1 / 3);
  const tcrit512 = Math.pow(132.0 * 647.3, 5 / 12);
  const tcrit12 = Math.sqrt(132.0 * 647.3);
  const mmix = Math.sqrt(1 / M_AIR + 1 / M_H2O);
  return (
    ((3.64e-4 * Math.pow(tK / tcrit12, 2.334) * pcrit13 * tcrit512 * mmix) /
      (pressure / 1013.25)) *
    1e-4
  );
}

/** Calor latente de evaporación del agua (J/kg). Van Wylen & Sonntag (1973). */
export function heatOfEvaporation(tK: number): number {
  return ((313.15 - tK) / 30.0) * -71100.0 + 2.4073e6;
}
