// GET /api/places?q=rosario
// Busca localidades argentinas en la API Georef (datos.gob.ar) desde el
// servidor, así Georef no ve la IP del usuario. Devuelve coordenadas ya
// redondeadas.

import { cacheLife } from "next/cache";
import { searchPlaces, type Place } from "@/lib/places/georef";

async function searchCached(query: string): Promise<Place[]> {
  "use cache";
  cacheLife("days");
  return searchPlaces(query);
}

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2 || q.length > 60) {
    return Response.json({ error: "La búsqueda tiene que tener entre 2 y 60 letras" }, { status: 400 });
  }
  try {
    return Response.json({ places: await searchCached(q.toLowerCase()) });
  } catch {
    return Response.json({ error: "No se pudo buscar la localidad" }, { status: 502 });
  }
}
