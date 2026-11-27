// GET /api/forecast?lat=-34.6&lon=-58.4
// Pide el pronóstico desde el servidor (el proveedor no ve la IP del usuario)
// y lo cachea por coordenada redondeada (CLAUDE.md §8).

import { cacheLife } from "next/cache";
import { roundLocation } from "@/lib/geo";
import { toDTO, type ForecastDTO } from "@/lib/weather/dto";
import { OpenMeteoProvider } from "@/lib/weather/openMeteo";
import { WeatherProviderError } from "@/lib/weather/types";

const FORECAST_DAYS = 3;

async function getForecastCached(latitude: number, longitude: number): Promise<ForecastDTO> {
  "use cache";
  cacheLife("hours");
  const forecast = await new OpenMeteoProvider().getForecast({ latitude, longitude, days: FORECAST_DAYS });
  return toDTO(forecast);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  if (!params.has("lat") || !params.has("lon") || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return Response.json({ error: "Faltan lat y lon válidas" }, { status: 400 });
  }

  let loc: { latitude: number; longitude: number };
  try {
    loc = roundLocation(lat, lon);
  } catch {
    return Response.json({ error: "Coordenadas fuera de rango" }, { status: 400 });
  }

  try {
    return Response.json(await getForecastCached(loc.latitude, loc.longitude));
  } catch (err) {
    const message =
      err instanceof WeatherProviderError ? err.message : "Error inesperado al obtener el pronóstico";
    return Response.json({ error: message }, { status: 502 });
  }
}
