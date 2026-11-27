// Interfaz común para los proveedores de pronóstico (CLAUDE.md §6).
// Cambiar de proveedor = escribir otra implementación de WeatherProvider.

export interface HourlyWeather {
  /** Instante del dato (UTC). Los valores son instantáneos, no promedios. */
  time: Date;
  /** Temperatura del aire a 2 m (°C). */
  airTemp: number | null;
  /** Humedad relativa a 2 m (%). */
  relativeHumidity: number | null;
  /** Presión en superficie (hPa). */
  pressure: number | null;
  /** Viento a 10 m (m/s). */
  windSpeed10m: number | null;
  /** Radiación global horizontal (W/m²). */
  solarRadiation: number | null;
  /** Radiación directa horizontal (W/m²), si el proveedor la da. */
  directRadiation: number | null;
  /** Nubosidad total (%). */
  cloudCover: number | null;
}

export interface Forecast {
  /** Coordenadas efectivamente consultadas (ya redondeadas). */
  latitude: number;
  longitude: number;
  /** Nombre del proveedor, para mostrar la fuente (CLAUDE.md §8). */
  source: string;
  /** Cuándo se obtuvo el pronóstico. */
  fetchedAt: Date;
  hours: HourlyWeather[];
}

export interface WeatherProvider {
  getForecast(params: { latitude: number; longitude: number; days: number }): Promise<Forecast>;
}

export class WeatherProviderError extends Error {}
