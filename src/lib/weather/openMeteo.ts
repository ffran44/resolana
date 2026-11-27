// Proveedor Open-Meteo (https://open-meteo.com/en/docs).
//
// ⚠️ Licencia: el plan gratuito de Open-Meteo es solo para uso no comercial y
// los datos son CC BY 4.0 (hay que citar la fuente). Si el proyecto pasa a
// tener plan premium, contratar el plan comercial (ver docs/decisiones.md).
//
// Se piden las variables "_instant" de radiación para que coincidan con la
// temperatura y el viento, que también son instantáneos. Así el ángulo del sol
// se calcula para el mismo instante del dato.

import { roundLocation } from "@/lib/geo";
import { WeatherProviderError, type Forecast, type HourlyWeather, type WeatherProvider } from "./types";

const BASE_URL = "https://api.open-meteo.com/v1/forecast";

const HOURLY_VARS = [
  "temperature_2m",
  "relative_humidity_2m",
  "surface_pressure",
  "wind_speed_10m",
  "shortwave_radiation_instant",
  "direct_radiation_instant",
  "cloud_cover",
] as const;

type HourlyVar = (typeof HOURLY_VARS)[number];

interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  hourly: { time: number[] } & Record<HourlyVar, (number | null)[]>;
}

export function buildOpenMeteoUrl(latitude: number, longitude: number, days: number): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    hourly: HOURLY_VARS.join(","),
    wind_speed_unit: "ms",
    timeformat: "unixtime",
    // Las horas vuelven como timestamps UTC; la zona se aplica al mostrar (CLAUDE.md §6).
    timezone: "America/Argentina/Buenos_Aires",
    forecast_days: String(days),
  });
  return `${BASE_URL}?${params}`;
}

export function parseOpenMeteo(data: OpenMeteoResponse, fetchedAt: Date): Forecast {
  const h = data.hourly;
  if (!h || !Array.isArray(h.time)) {
    throw new WeatherProviderError("Respuesta de Open-Meteo sin datos horarios");
  }
  const at = (key: HourlyVar, i: number): number | null => {
    const v = h[key]?.[i];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const hours: HourlyWeather[] = h.time.map((t, i) => ({
    time: new Date(t * 1000),
    airTemp: at("temperature_2m", i),
    relativeHumidity: at("relative_humidity_2m", i),
    pressure: at("surface_pressure", i),
    windSpeed10m: at("wind_speed_10m", i),
    solarRadiation: at("shortwave_radiation_instant", i),
    directRadiation: at("direct_radiation_instant", i),
    cloudCover: at("cloud_cover", i),
  }));
  return {
    latitude: data.latitude,
    longitude: data.longitude,
    source: "Open-Meteo (open-meteo.com), CC BY 4.0",
    fetchedAt,
    hours,
  };
}

export class OpenMeteoProvider implements WeatherProvider {
  constructor(private readonly fetchFn: typeof fetch = fetch) {}

  async getForecast(params: { latitude: number; longitude: number; days: number }): Promise<Forecast> {
    // Por las dudas, se redondea también acá: nunca salen coordenadas exactas.
    const { latitude, longitude } = roundLocation(params.latitude, params.longitude);
    const days = Math.min(Math.max(Math.round(params.days), 1), 7);

    let res: Response;
    try {
      res = await this.fetchFn(buildOpenMeteoUrl(latitude, longitude, days));
    } catch (err) {
      throw new WeatherProviderError(`No se pudo conectar con Open-Meteo: ${String(err)}`);
    }
    if (!res.ok) {
      throw new WeatherProviderError(`Open-Meteo respondió ${res.status}`);
    }
    return parseOpenMeteo((await res.json()) as OpenMeteoResponse, new Date());
  }
}
