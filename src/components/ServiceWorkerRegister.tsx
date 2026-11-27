"use client";

import { useEffect } from "react";

// Registra el service worker (public/sw.js) solo en producción: en desarrollo
// el caché confunde porque los archivos cambian todo el tiempo.
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Si falla, la app funciona igual (solo que no offline).
    });
  }, []);
  return null;
}
