import { describe, expect, it, vi } from "vitest";
import { roundCoordinate, roundLocation } from "@/lib/geo";
import { OpenMeteoProvider, buildOpenMeteoUrl, parseOpenMeteo } from "./openMeteo";
import { WeatherProviderError } from "./types";

describe("redondeo de coordenadas (privacidad)", () => {
  it("redondea a 0,05°", () => {
    expect(roundCoordinate(-34.6037)).toBe(-34.6);
    expect(roundCoordinate(-58.3816)).toBe(-58.4);
    expect(roundCoordinate(-31.4201)).toBe(-31.4);
    expect(roundCoordinate(-31.4301)).toBe(-31.45);
  });

  it("rechaza coordenadas fuera de rango", () => {
    expect(() => roundLocation(95, 0)).toThrow(RangeError);
    expect(() => roundLocation(0, 200)).toThrow(RangeError);
  });
});

const SAMPLE = {
  latitude: -34.6,
  longitude: -58.4,
  hourly: {
    time: [1768489200, 1768492800],
    temperature_2m: [31.5, 32.1],
    relative_humidity_2m: [48, 46],
    surface_pressure: [1010.2, 1009.8],
    wind_speed_10m: [3.2, null],
    shortwave_radiation_instant: [880, 905],
    direct_radiation_instant: [700, 720],
    cloud_cover: [10, 5],
  },
};

describe("Open-Meteo", () => {
  it("arma la URL con las variables instantáneas y viento en m/s", () => {
    const url = new URL(buildOpenMeteoUrl(-34.6, -58.4, 3));
    expect(url.searchParams.get("hourly")).toContain("shortwave_radiation_instant");
    expect(url.searchParams.get("wind_speed_unit")).toBe("ms");
    expect(url.searchParams.get("timeformat")).toBe("unixtime");
  });

  it("convierte la respuesta y deja null donde falta un dato", () => {
    const f = parseOpenMeteo(SAMPLE, new Date());
    expect(f.hours).toHaveLength(2);
    expect(f.hours[0].time.toISOString()).toBe("2026-01-15T15:00:00.000Z");
    expect(f.hours[0].airTemp).toBe(31.5);
    expect(f.hours[1].windSpeed10m).toBeNull();
    expect(f.source).toContain("Open-Meteo");
  });

  it("nunca manda las coordenadas exactas", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(SAMPLE)));
    await new OpenMeteoProvider(fetchFn as unknown as typeof fetch).getForecast({
      latitude: -34.60372,
      longitude: -58.38159,
      days: 3,
    });
    const url = new URL(String((fetchFn.mock.calls[0] as unknown[])[0]));
    expect(url.searchParams.get("latitude")).toBe("-34.6");
    expect(url.searchParams.get("longitude")).toBe("-58.4");
  });

  it("si el proveedor falla, tira WeatherProviderError", async () => {
    const fetchFn = vi.fn(async () => new Response("error", { status: 503 }));
    await expect(
      new OpenMeteoProvider(fetchFn as unknown as typeof fetch).getForecast({ latitude: -34.6, longitude: -58.4, days: 3 }),
    ).rejects.toBeInstanceOf(WeatherProviderError);
  });
});
