// Búsqueda de localidades con la API Georef (datos.gob.ar).
// Documentación: https://datosgobar.github.io/georef-ar-api/

import { roundLocation } from "@/lib/geo";

const BASE_URL = "https://apis.datos.gob.ar/georef/api/localidades";

export interface Place {
  id: string;
  name: string;
  department: string | null;
  province: string;
  latitude: number;
  longitude: number;
}

interface GeorefLocalidad {
  id: string;
  nombre: string;
  centroide: { lat: number; lon: number };
  departamento?: { nombre: string | null } | null;
  provincia: { nombre: string };
}

export function parseGeoref(data: { localidades?: GeorefLocalidad[] }): Place[] {
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const l of data.localidades ?? []) {
    const { latitude, longitude } = roundLocation(l.centroide.lat, l.centroide.lon);
    const department = l.departamento?.nombre ?? null;
    // Evita duplicados (misma localidad partida en componentes).
    const key = `${l.nombre}|${l.provincia.nombre}|${latitude}|${longitude}`;
    if (seen.has(key)) continue;
    seen.add(key);
    places.push({ id: l.id, name: l.nombre, department, province: l.provincia.nombre, latitude, longitude });
  }
  return places;
}

export async function searchPlaces(query: string, fetchFn: typeof fetch = fetch): Promise<Place[]> {
  const params = new URLSearchParams({ nombre: query, max: "10" });
  const res = await fetchFn(`${BASE_URL}?${params}`);
  if (!res.ok) throw new Error(`Georef respondió ${res.status}`);
  return parseGeoref(await res.json());
}
