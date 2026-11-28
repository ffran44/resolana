// Valores normativos de la Resolución SRT 30/2023, Anexo IF-2023-82368389-APN-GP#SRT
// ("Especificaciones técnicas sobre carga térmica – estrés por calor").
// Fuente: https://servicios.infoleg.gob.ar/infolegInternet/anexos/385000-389999/387450/res30srt.pdf
//
// ✅ Confirmado por el dueño el 2026-11-27, después de revisar este archivo y
// ./clothing.ts contra el PDF oficial (ver docs/decisiones.md). Si se cambia
// algún valor, volver a ponerlo en false hasta que se revise de nuevo.
export const OFFICIAL_DATA_CONFIRMED = true;

/**
 * Valor Límite Permisible (VLP) para trabajadores aclimatados, en °C de TGBHef.
 * Anexo §5.1, pág. 28 de 49: "VLP (TGBHef Límite) = 56,7 - 11,5 Log10 (TM)".
 * La Tabla 8 (págs. 28–29) son los valores de esta ecuación redondeados a 0,1.
 * Rige para el 100 % del tiempo de trabajo en cada hora cronológica.
 */
export const VLP_EQUATION = { intercept: 56.7, slope: 11.5 } as const;

/**
 * Valor Límite de Acción (VLA), en °C de TGBHef. Coincide con el VLP para
 * trabajadores NO aclimatados (Anexo §5.2, pág. 30).
 * Anexo §5.2, pág. 32 de 49: "VLA = 59,9 - 14,1 Log10 (TM)".
 * La Tabla 9 (págs. 32–33) son los valores de esta ecuación redondeados a 0,1.
 */
export const VLA_EQUATION = { intercept: 59.9, slope: 14.1 } as const;

/** Rango de tasa metabólica que cubren las Tablas 8 y 9 (W). */
export const TM_TABLE_RANGE_W = { min: 100, max: 606 } as const;

/**
 * Categorías de tareas según la tasa metabólica ponderada.
 * Anexo §4.2.3, Tabla 5, pág. 22 de 49. La norma aclara que esta clasificación
 * es "informativa": el método usa la TM en W.
 * (El texto extraído del PDF sale desordenado; esta lectura se verificó sobre
 * la imagen de la página el 2026-11-27, ver docs/decisiones.md.)
 */
export const METABOLIC_CATEGORIES = [
  { id: "rest", label: "Descanso", meanW: 115, minW: 100, maxW: 125 },
  { id: "light", label: "Ligero (tasa metabólica baja)", meanW: 180, minW: 126, maxW: 235 },
  { id: "moderate", label: "Moderado (tasa metabólica moderada)", meanW: 300, minW: 236, maxW: 360 },
  { id: "heavy", label: "Pesado (tasa metabólica alta)", meanW: 415, minW: 361, maxW: 465 },
  { id: "veryHeavy", label: "Muy pesado (tasa metabólica muy alta)", meanW: 520, minW: 466, maxW: null },
] as const;

export type MetabolicCategoryId = (typeof METABOLIC_CATEGORIES)[number]["id"];

/**
 * Régimen trabajo–descanso. Anexo §9.1, págs. 43–44 de 49 (fórmulas en imagen):
 *
 *   ft = (A − B) / ((C − D) + (A − B)) × 60   [minutos de trabajo por hora]
 *
 *   A: TGBH límite en zona de descanso. "Se considera un valor de 33.7 para una
 *      TM ≤ 100W" (si la TM es mayor, se busca en la Tabla 8).
 *   B: TGBH en zona de descanso.
 *   C: TGBH en el puesto de trabajo.
 *   D: TGBH límite en el puesto de trabajo (Tabla 8 con la TM de la tarea).
 *
 * Ecuación simplificada para personal aclimatado que descansa en el mismo lugar:
 *
 *   Pt = (31.7 − B) / (31.7 − D) × 60   [minutos/hora]
 *
 * En ambos casos debe cumplirse B < A.
 *
 * La general usa A = 33,7 (VLP a 100 W) y la simplificada 31,7 (VLA a 100 W).
 * Decisión del dueño: la app usa la fórmula general, con A = 33,7 para
 * aclimatados y A = 31,7 (su propio límite) para no aclimatados
 * (ver docs/decisiones.md).
 */
export const WORK_REST = {
  restLimitAtRestA: 33.7,
  simplifiedConstant: 31.7,
} as const;
