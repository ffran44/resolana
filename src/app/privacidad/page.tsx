import type { Metadata } from "next";
import Link from "next/link";
import { ClearDataButton } from "@/components/ClearDataButton";

export const metadata: Metadata = {
  title: "Privacidad — Resolana",
  description: "Qué datos usa la app TGBH, a dónde van y cómo borrarlos.",
};

// Política de privacidad en lenguaje claro (CLAUDE.md §8).
// Si cambia cómo se usan los datos (proveedores, almacenamiento), actualizar esta página.
export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 leading-relaxed">
      <p>
        <Link href="/" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
          ← Volver
        </Link>
      </p>
      <h1 className="font-display text-5xl leading-none">Privacidad</h1>
      <p>
        Esta app no tiene cuentas de usuario ni pide datos personales. Esto es todo lo que hace con
        tu información:
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Tu ubicación</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Si tocás <strong>“Usar mi ubicación”</strong>, el navegador te pide permiso. Nunca se
            pide al abrir la app.
          </li>
          <li>
            La ubicación se <strong>redondea en tu dispositivo a unos 5 km</strong> antes de
            mandarla a ningún lado. La ubicación exacta no sale de tu teléfono.
          </li>
          <li>
            Con esa ubicación aproximada, nuestro servidor pide el pronóstico a{" "}
            <a href="https://open-meteo.com" className="underline underline-offset-4">
              Open-Meteo
            </a>
            . Open-Meteo recibe solo las coordenadas redondeadas, no tu dirección IP ni tu
            navegador.
          </li>
          <li>
            <strong>No guardamos tu ubicación</strong> en ningún servidor ni base de datos.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Búsqueda de localidades</h2>
        <p>
          Lo que escribís en el buscador se envía, desde nuestro servidor, a la{" "}
          <a href="https://datosgobar.github.io/georef-ar-api/" className="underline underline-offset-4">
            API Georef
          </a>{" "}
          del Estado argentino (datos.gob.ar), que devuelve las localidades que coinciden. Georef no
          recibe tu dirección IP.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Lo que se guarda en tu dispositivo</h2>
        <p>Para que no tengas que cargar todo cada vez, la app guarda en tu navegador:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>la última ubicación elegida (ya redondeada);</li>
          <li>las opciones elegidas (carga de trabajo, aclimatación, ropa, etc.);</li>
          <li>el último pronóstico, para poder mostrarlo sin conexión;</li>
          <li>los archivos de la app, para que abra sin conexión.</li>
        </ul>
        <p>Todo esto queda solo en tu dispositivo. Podés borrarlo cuando quieras:</p>
        <ClearDataButton />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Alojamiento</h2>
        <p>
          La app está alojada en Vercel. Como cualquier servidor web, Vercel puede registrar datos
          técnicos de cada pedido (por ejemplo, la dirección IP y la fecha) según sus propias
          políticas. Las URLs que le llegan solo llevan la ubicación redondeada.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Sin publicidad ni seguimiento</h2>
        <p>La app no usa publicidad, cookies de seguimiento ni herramientas de analítica.</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-display text-3xl leading-tight">Código abierto</h2>
        <p>
          El código es abierto (licencia MIT): cualquiera puede revisar que la app hace lo que dice
          esta página.
        </p>
      </section>
    </main>
  );
}
