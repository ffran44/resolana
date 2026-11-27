import Link from "next/link";
import { Disclaimer } from "@/components/Disclaimer";
import { Intro } from "@/components/Intro";
import { Logo } from "@/components/Logo";
import { TgbhApp } from "@/components/TgbhApp";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pt-5 pb-8">
      <header className="flex items-center justify-between gap-3 border-b border-rule-strong pb-3">
        <Logo size={30} />
        <p className="label whitespace-nowrap">Estrés térmico laboral</p>
      </header>

      <Intro />

      {/* Aviso legal: siempre visible, apenas debajo de la introducción. */}
      <div className="border-y border-rule py-3">
        <Disclaimer />
      </div>

      <TgbhApp />

      <footer className="mt-auto flex flex-col gap-3 border-t border-rule pt-4 text-sm text-muted">
        <Disclaimer />
        <p>
          Búsqueda de localidades:{" "}
          <a href="https://datosgobar.github.io/georef-ar-api/" className="underline underline-offset-4">
            API Georef
          </a>{" "}
          (datos.gob.ar). Cálculo: modelo de Liljegren et al. (2008) y Res. SRT 30/2023.
        </p>
        <nav aria-label="Información">
          <Link href="/privacidad" className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4">
            Privacidad
          </Link>
        </nav>
      </footer>
    </main>
  );
}
