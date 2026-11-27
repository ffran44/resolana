"use client";

import { useState } from "react";

// Borra todo lo que la app guarda en este navegador: ubicación, opciones,
// último pronóstico y los archivos guardados para usarla sin conexión.
export function ClearDataButton() {
  const [done, setDone] = useState(false);

  async function clearAll() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("tgbh:")) localStorage.removeItem(key);
      }
    } catch {
      // Sin acceso al almacenamiento: no hay nada que borrar.
    }
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("tgbh-")).map((k) => caches.delete(k)));
      }
    } catch {
      // idem
    }
    setDone(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={clearAll}
        className="press min-h-12 self-start rounded-control border border-rule-strong bg-panel px-5 py-2 font-medium hover:bg-ink hover:text-paper"
      >
        Borrar los datos guardados en este dispositivo
      </button>
      <p role="status" className="text-sm text-muted">
        {done ? "Listo: se borraron la ubicación, las opciones y el último pronóstico." : ""}
      </p>
    </div>
  );
}
