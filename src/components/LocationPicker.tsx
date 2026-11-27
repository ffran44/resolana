"use client";

import { useEffect, useRef, useState } from "react";
import { roundLocation } from "@/lib/geo";
import type { Place } from "@/lib/places/georef";

export interface SelectedPlace {
  label: string;
  latitude: number;
  longitude: number;
}

interface Props {
  onSelect: (place: SelectedPlace) => void;
}

export function LocationPicker({ onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  function cancelSearch() {
    if (timerRef.current) clearTimeout(timerRef.current);
    requestRef.current?.abort();
  }

  // Al desmontar, cancela cualquier búsqueda pendiente.
  useEffect(() => cancelSearch, []);

  // Búsqueda con una pequeña espera para no pedir en cada letra.
  function onQueryChange(value: string) {
    setQuery(value);
    cancelSearch();
    setMessage(null);
    const q = value.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    timerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      requestRef.current = controller;
      setSearching(true);
      try {
        const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = await res.json();
        setResults(res.ok ? data.places : []);
        setMessage(res.ok ? (data.places.length === 0 ? "No hay localidades con ese nombre." : null) : data.error);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setMessage("No se pudo buscar. Revisá la conexión.");
      } finally {
        if (requestRef.current === controller) setSearching(false);
      }
    }, 350);
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setMessage("Este navegador no permite usar la ubicación. Buscá la localidad.");
      return;
    }
    setMessage("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Se redondea acá, en el dispositivo, antes de mandarla a ningún lado.
        const { latitude, longitude } = roundLocation(pos.coords.latitude, pos.coords.longitude);
        setMessage(null);
        onSelect({ label: "Mi ubicación (aproximada)", latitude, longitude });
      },
      () => setMessage("No se pudo obtener la ubicación. Buscá la localidad."),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={useMyLocation}
        className="press min-h-12 rounded-control bg-ink px-4 py-3 text-left font-medium text-paper hover:opacity-90"
      >
        Usar mi ubicación
      </button>

      <label className="flex flex-col gap-1.5">
        <span className="label">o buscá la localidad</span>
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Ej.: Rosario"
          autoComplete="off"
          className="min-h-12 rounded-control border border-rule-strong bg-panel px-4 py-2 text-base placeholder:text-muted"
        />
      </label>

      {/* Región "viva": los lectores de pantalla anuncian estos cambios. */}
      <p role="status" aria-live="polite" className="text-sm text-muted empty:hidden">
        {searching
          ? "Buscando…"
          : message ?? (results.length > 0 ? `${results.length} localidades encontradas.` : "")}
      </p>

      {results.length > 0 && (
        <ul className="divide-y divide-rule overflow-hidden rounded-control border border-rule bg-panel">
          {results.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect({ label: `${p.name}, ${p.province}`, latitude: p.latitude, longitude: p.longitude })}
                className="min-h-12 w-full px-4 py-2 text-left transition-colors hover:bg-paper"
              >
                <span className="font-medium">{p.name}</span>
                <span className="block text-sm text-muted">
                  {[p.department, p.province].filter(Boolean).join(", ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-sm text-muted">
        La ubicación se redondea a unos 5 km en tu teléfono y no se guarda en ningún servidor.
      </p>
    </div>
  );
}
