// Comparación del TGBH contra los valores límite de la Res. SRT 30/2023.
// Los números salen de src/data (con su cita). Acá solo está la lógica.

import { CLOTHING, type ClothingId } from "@/data/clothing";
import {
  TM_TABLE_RANGE_W,
  VLA_EQUATION,
  VLP_EQUATION,
  WORK_REST,
} from "@/data/limits";

/** Redondea hacia arriba a 0,1 °C (para el TGBH: lado conservador). */
export function roundUp01(value: number): number {
  // El 1e-9 evita que errores de coma flotante (p. ej. 28.000000001) suban un décimo de más.
  return Math.ceil(value * 10 - 1e-9) / 10;
}

/** Redondea hacia abajo a 0,1 °C (para los límites: lado conservador). */
export function roundDown01(value: number): number {
  return Math.floor(value * 10 + 1e-9) / 10;
}

function checkMetabolicRate(tmW: number): void {
  if (!Number.isFinite(tmW) || tmW <= 0) {
    throw new RangeError(`Tasa metabólica inválida: ${tmW}`);
  }
}

/** Valor Límite Permisible (aclimatados), sin redondear. */
export function permissibleLimit(tmW: number): number {
  checkMetabolicRate(tmW);
  return VLP_EQUATION.intercept - VLP_EQUATION.slope * Math.log10(tmW);
}

/** Valor Límite de Acción (= límite para no aclimatados), sin redondear. */
export function actionLimit(tmW: number): number {
  checkMetabolicRate(tmW);
  return VLA_EQUATION.intercept - VLA_EQUATION.slope * Math.log10(tmW);
}

/** ¿La TM está dentro del rango que cubren las tablas de la norma? */
export function isWithinTableRange(tmW: number): boolean {
  return tmW >= TM_TABLE_RANGE_W.min && tmW <= TM_TABLE_RANGE_W.max;
}

export function clothingAdjustment(clothing: ClothingId): number {
  const item = CLOTHING.find((c) => c.id === clothing);
  if (!item) throw new RangeError(`Ropa desconocida: ${clothing}`);
  return item.var;
}

/** TGBHef = TGBH + VAR (Anexo §4.1.6). */
export function effectiveWbgt(wbgt: number, clothing: ClothingId): number {
  return wbgt + clothingAdjustment(clothing);
}

export type RiskLevel = "belowAction" | "aboveAction" | "abovePermissible";

export interface Assessment {
  /** TGBHef redondeado hacia arriba a 0,1. */
  wbgtEffective: number;
  /** Límite que corresponde al trabajador, redondeado hacia abajo a 0,1. */
  limit: number;
  /** VLA redondeado hacia abajo a 0,1 (umbral para tomar medidas). */
  actionLimit: number;
  level: RiskLevel;
}

/**
 * Compara un TGBH horario con los límites.
 * - Aclimatado: su límite es el VLP; por encima del VLA ya hay que tomar medidas.
 * - No aclimatado: su límite es el VLA (Anexo §5.2).
 */
export function assess(params: {
  wbgt: number;
  clothing: ClothingId;
  metabolicRateW: number;
  acclimatized: boolean;
}): Assessment {
  const wbgtEffective = roundUp01(effectiveWbgt(params.wbgt, params.clothing));
  const vla = roundDown01(actionLimit(params.metabolicRateW));
  const vlp = roundDown01(permissibleLimit(params.metabolicRateW));
  const limit = params.acclimatized ? vlp : vla;

  let level: RiskLevel;
  if (wbgtEffective > limit) level = "abovePermissible";
  else if (wbgtEffective > vla) level = "aboveAction";
  else level = "belowAction";

  return { wbgtEffective, limit, actionLimit: vla, level };
}

/**
 * Minutos de trabajo por hora, fórmula general del Anexo §9.1:
 *   ft = (A − B) / ((C − D) + (A − B)) × 60
 * Devuelve null si no se cumple B < A (el lugar de descanso no es más fresco
 * que su límite: no se puede trabajar con este método).
 * Devuelve 60 si C ≤ D (no se supera el límite en el puesto de trabajo).
 */
export function workMinutesPerHour(params: {
  restLimitA: number;
  restWbgtB: number;
  workWbgtC: number;
  workLimitD: number;
}): number | null {
  const { restLimitA: A, restWbgtB: B, workWbgtC: C, workLimitD: D } = params;
  if (!(B < A)) return null;
  if (C <= D) return 60;
  const ft = ((A - B) / ((C - D) + (A - B))) * 60;
  // Hacia abajo, al minuto: lado conservador.
  return Math.floor(ft);
}

export { WORK_REST };
