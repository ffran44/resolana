// Forma "viajable" del pronóstico (JSON entre la API y el navegador):
// las fechas van como milisegundos UTC.

import type { Forecast, HourlyWeather } from "./types";

export type HourlyWeatherDTO = Omit<HourlyWeather, "time"> & { time: number };

export interface ForecastDTO {
  latitude: number;
  longitude: number;
  source: string;
  fetchedAt: number;
  hours: HourlyWeatherDTO[];
}

export function toDTO(f: Forecast): ForecastDTO {
  return {
    latitude: f.latitude,
    longitude: f.longitude,
    source: f.source,
    fetchedAt: f.fetchedAt.getTime(),
    hours: f.hours.map((h) => ({ ...h, time: h.time.getTime() })),
  };
}

export function fromDTO(d: ForecastDTO): Forecast {
  return {
    latitude: d.latitude,
    longitude: d.longitude,
    source: d.source,
    fetchedAt: new Date(d.fetchedAt),
    hours: d.hours.map((h) => ({ ...h, time: new Date(h.time) })),
  };
}
