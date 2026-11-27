import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { THEME_COLOR, THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Tipografía editorial (skill diagram-design): Instrument Serif para títulos y
// notas, Geist para el texto y Geist Mono solo para números y rótulos técnicos.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const serif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const viewport: Viewport = {
  // El color de la barra lo pone el script de tema según la hora.
  themeColor: THEME_COLOR.light,
};

export const metadata: Metadata = {
  title: "Resolana — Estrés térmico laboral",
  description:
    "Estimación de estrés por calor (TGBH) y régimen de trabajo y descanso según la Res. SRT 30/2023.",
  appleWebApp: { capable: true, title: "Resolana", statusBarStyle: "default" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      className={`${geist.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}
      // El script de tema cambia data-theme antes de hidratar: es esperado.
      suppressHydrationWarning
    >
      <head>
        {/* Tema según la hora: claro 08:00–18:30, oscuro el resto. Va antes de
            dibujar la página para que no parpadee. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
