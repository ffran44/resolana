// Tasa metabólica por tarea: Tabla 4 del Anexo de la Res. SRT 30/2023
// (IF-2023-82368389-APN-GP#SRT, §4.2.1.2 "Método b", págs. 19 y 20 de 49).
// Fuente: https://servicios.infoleg.gob.ar/infolegInternet/anexos/385000-389999/387450/res30srt.pdf
//
// El texto extraído del PDF sale desordenado en la pág. 20 (los números no
// quedan al lado de su tarea), así que los valores se leyeron sobre la imagen
// de las páginas el 2026-11-28. Las descripciones siguen el texto de la norma; las
// filas que en la tabla cuelgan de un encabezado ("1. Sin carga", "a 2km/h") se
// juntan en una sola línea, y el encabezado va en `group`.
//
// ✅ Confirmado por el dueño el 2026-11-28, después de una revisión triple
// (imagen de las páginas, orden del texto extraído y chequeo de múltiplos de
// 1,8; ver docs/decisiones.md). Si se cambia algún valor, volver a ponerlo en
// false hasta que se revise de nuevo.
export const METABOLIC_TASKS_CONFIRMED = true;

export interface MetabolicTask {
  id: string;
  /** Encabezado de la tabla bajo el que está la tarea ("" si va sola). */
  group: string;
  /** Descripción de la fila (texto de la norma). */
  label: string;
  /** Tasa metabólica en W (columna "TM (W)"). */
  w: number;
  /**
   * Filas de descanso. No se ofrecen como tarea: el descanso ya lo maneja el
   * régimen trabajo–descanso (Anexo §9.1), que usa 100 W para la zona de descanso.
   */
  rest?: true;
}

const WALK_FLAT = "Caminar en horizontal, suelo llano y firme";
const WALK_UP = "Caminar cuesta arriba, suelo liso y firme";
const WALK_DOWN = "Caminar cuesta abajo a 5 km/h, sin carga";
const LADDER = "Subir por una escalera de mano, inclinada 70°, a una velocidad de 11,2 m/min";
const CART = "Empujar o tirar de una vagoneta, 3,6 km/h suelo llano y firme";
const FILE = "Limar hierro";
const CARPENTRY = "Trabajo de carpintería";
const MACHINE = "Trabajo con máquina herramienta";
const HAND_TOOL = "Trabajo con una herramienta manual";

/** Tabla 4, en el orden de la norma. */
export const METABOLIC_TASKS: readonly MetabolicTask[] = [
  // Pág. 19
  { id: "lying", group: "", label: "Recostado", w: 81, rest: true },
  { id: "restSitting", group: "", label: "Descanso, sentado", w: 99, rest: true },
  { id: "restStanding", group: "", label: "Descanso, de pie", w: 126, rest: true },
  { id: "walk2", group: WALK_FLAT, label: "Sin carga, a 2 km/h", w: 198 },
  { id: "walk3", group: WALK_FLAT, label: "Sin carga, a 3 km/h", w: 252 },
  { id: "walk4", group: WALK_FLAT, label: "Sin carga, a 4 km/h", w: 297 },
  { id: "walk5", group: WALK_FLAT, label: "Sin carga, a 5 km/h", w: 360 },
  { id: "walkLoad10", group: WALK_FLAT, label: "Con carga de 10 kg, a 4 km/h", w: 333 },
  { id: "walkLoad30", group: WALK_FLAT, label: "Con carga de 30 kg, a 4 km/h", w: 450 },
  { id: "up5", group: WALK_UP, label: "Sin carga, inclinación de 5°, 4 km/h", w: 324 },
  { id: "up15", group: WALK_UP, label: "Sin carga, inclinación de 15°, 3 km/h", w: 378 },
  { id: "up25", group: WALK_UP, label: "Sin carga, inclinación de 25°, 3 km/h", w: 540 },
  { id: "upLoad15", group: WALK_UP, label: "Con una carga de 20 kg, inclinación de 15°, 4 km/h", w: 486 },
  { id: "upLoad25", group: WALK_UP, label: "Con una carga de 20 kg, inclinación de 25°, 4 km/h", w: 738 },
  { id: "down5", group: WALK_DOWN, label: "Inclinación de 5°", w: 243 },
  { id: "down15", group: WALK_DOWN, label: "Inclinación de 15°", w: 252 },
  { id: "down25", group: WALK_DOWN, label: "Inclinación de 25°", w: 324 },
  { id: "ladder", group: LADDER, label: "Sin carga", w: 522 },
  { id: "ladderLoad", group: LADDER, label: "Con una carga de 20 kg", w: 648 },
  // Pág. 20
  { id: "cartPush", group: CART, label: "Fuerza de empuje: 12 kg", w: 522 },
  { id: "cartPull", group: CART, label: "Fuerza de tiro: 16 kg", w: 675 },
  { id: "wheelbarrow", group: "", label: "Empujar una carretilla, suelo llano, 4,5 km/h, ruedas de goma, 100 kg de carga", w: 414 },
  { id: "file42", group: FILE, label: "42 golpes de lima/min", w: 180 },
  { id: "file60", group: FILE, label: "60 golpes de lima/min", w: 342 },
  { id: "sledgehammer", group: "", label: "Trabajar con un mazo, a 2 manos, peso del mazo 4,4 kg, 15 golpes/min", w: 522 },
  { id: "sawHand", group: CARPENTRY, label: "Serrado a mano", w: 396 },
  { id: "sawMachine", group: CARPENTRY, label: "Serrado a máquina", w: 180 },
  { id: "planeHand", group: CARPENTRY, label: "Cepillado a mano", w: 540 },
  { id: "bricks", group: "", label: "Colocar ladrillos, 5 ladrillos/min", w: 306 },
  { id: "screw", group: "", label: "Atornillar", w: 180 },
  { id: "trench", group: "", label: "Cavar una zanja", w: 522 },
  { id: "sedentary", group: "", label: "Actividad sedentaria (oficina, hogar, escuela, laboratorio)", w: 126 },
  { id: "standLight", group: "", label: "De pie, actividad ligera (comprar, laboratorio, industria ligera)", w: 171 },
  { id: "standMedium", group: "", label: "De pie, actividad media (dependiente de tienda, trabajo doméstico, trabajo con máquina)", w: 207 },
  { id: "machineLight", group: MACHINE, label: "Ligero (ajuste, montaje)", w: 180 },
  { id: "machineMedium", group: MACHINE, label: "Medio (carga)", w: 252 },
  { id: "machineHeavy", group: MACHINE, label: "Pesado", w: 378 },
  { id: "toolLight", group: HAND_TOOL, label: "Ligero (pulido ligero)", w: 180 },
  { id: "toolMedium", group: HAND_TOOL, label: "Medio (pulido)", w: 213 },
  { id: "toolHeavy", group: HAND_TOOL, label: "Pesado (taladrado pesado)", w: 414 },
];

/** Tareas que se pueden elegir (sin las filas de descanso). */
export const WORK_TASKS = METABOLIC_TASKS.filter((t) => !t.rest);
