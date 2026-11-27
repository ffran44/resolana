import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Resolana — Estrés térmico laboral",
    short_name: "Resolana",
    description:
      "Cuánto se puede trabajar y cuánto descansar según el calor (TGBH, Res. SRT 30/2023).",
    lang: "es-AR",
    start_url: "/",
    display: "standalone",
    background_color: "#74ACDF",
    theme_color: "#111315",
    icons: [
      { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
