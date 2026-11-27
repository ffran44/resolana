import { describe, expect, it } from "vitest";
import { themeAt } from "./theme";

// Horas en UTC; Argentina es UTC−3 (sin horario de verano).
const at = (hhmmArg: string) => {
  const [h, m] = hhmmArg.split(":").map(Number);
  return new Date(Date.UTC(2026, 0, 15, h + 3, m));
};

describe("tema según la hora (claro 08:00–18:30 en Argentina)", () => {
  it.each([
    ["07:59", "dark"],
    ["08:00", "light"],
    ["13:00", "light"],
    ["18:29", "light"],
    ["18:30", "dark"],
    ["23:00", "dark"],
    ["00:00", "dark"],
  ])("a las %s es %s", (hhmm, expected) => {
    expect(themeAt(at(hhmm))).toBe(expected);
  });
});
