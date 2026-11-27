// Privacidad de la ubicación (CLAUDE.md §8): las coordenadas se redondean
// ANTES de mandarlas a cualquier lado. 0,05° ≈ 5,5 km en latitud.

export const COORD_STEP_DEG = 0.05;

/** Redondea una coordenada al múltiplo de 0,05° más cercano (y saca el ruido de coma flotante). */
export function roundCoordinate(value: number, step = COORD_STEP_DEG): number {
  if (!Number.isFinite(value)) throw new RangeError(`Coordenada inválida: ${value}`);
  const rounded = Math.round(value / step) * step;
  return Number(rounded.toFixed(2));
}

export function roundLocation(lat: number, lon: number): { latitude: number; longitude: number } {
  if (lat < -90 || lat > 90) throw new RangeError(`Latitud fuera de rango: ${lat}`);
  if (lon < -180 || lon > 180) throw new RangeError(`Longitud fuera de rango: ${lon}`);
  return { latitude: roundCoordinate(lat), longitude: roundCoordinate(lon) };
}
