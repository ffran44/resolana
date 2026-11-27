// Valores de Ajuste por Ropa (VAR) de la Resolución SRT 30/2023.
// Anexo IF-2023-82368389-APN-GP#SRT, §4.1.6, Tabla 1, págs. 14–15 de 49.
// (La norma cita como fuente: ACGIH, TLVs and BEIs 2021.)
//
// TGBHef = TGBH + VAR. Los valores límite suponen ropa de trabajo de algodón
// (0,6 clo): camisa de manga larga y pantalón largo.
//
// Si la ropa no entra en esta tabla, la norma indica que el método TGBH no es
// aplicable (§3): la app no debe dar un resultado en ese caso.
//
// ✅ Confirmado por el dueño el 2026-11-27: ver OFFICIAL_DATA_CONFIRMED en ./limits.ts

export const CLOTHING = [
  {
    id: "workClothes",
    label: "Ropa de trabajo: camisa de manga larga y pantalón largo de algodón",
    var: 0,
  },
  {
    id: "wovenCoveralls",
    label: "Overol de material tejido (con una prenda liviana debajo)",
    var: 0,
  },
  {
    id: "smsCoveralls",
    label: "Overol de polipropileno SMS de una sola capa",
    var: 0.5,
  },
  {
    id: "polyolefinCoveralls",
    label: "Overol de poliolefina de una sola capa",
    var: 1,
  },
  {
    id: "doubleLayer",
    label: "Ropa tejida de doble capa",
    var: 3,
  },
  {
    id: "vaporBarrier",
    label: "Overol barrera de vapor, con capucha (no aplica a trajes encapsulados Clase A)",
    var: 11,
  },
] as const;

export type ClothingId = (typeof CLOTHING)[number]["id"];
