# Resolana — estrés térmico laboral

Web app gratuita y de código abierto que estima **cuánto se puede trabajar y cuánto hay que descansar según el calor**, usando el índice **TGBH / WBGT** (ISO 7243) y la normativa argentina (**Resolución SRT 30/2023**).

Pensada para trabajadores, capataces y profesionales de Seguridad e Higiene. Se instala desde el navegador (PWA), sin App Store ni Play Store.

> ⚠️ **Aviso importante**
> Estimación basada en pronóstico. No reemplaza la medición con instrumento ni la evaluación de un profesional de Seguridad e Higiene. La herramienta asiste, no certifica el cumplimiento legal.

**Probala en [resolana.vercel.app](https://resolana.vercel.app)** (versión inicial, en validación con profesionales de Seguridad e Higiene).

## Qué hace

- Un asistente paso a paso pregunta:
  - dónde se trabaja;
  - qué tan pesada es la tarea (por tipo de esfuerzo, o armando la hora con las tareas de la Tabla 4 de la norma);
  - si el trabajador está aclimatado;
  - si trabaja al sol, a la sombra o bajo techo, y dónde descansa;
  - si la zona es ciudad o campo abierto (cambia el viento);
  - qué ropa usa.
- Para la hora actual, muestra **cuántos minutos se puede trabajar y cuántos hay que descansar**. Lo dibuja en un *reloj de la hora*: el trabajo lleno, el descanso rayado.
- Muestra el **TGBH estimado de cada hora** (hoy y los próximos días) en un *reloj del día*, contra el límite de la Res. SRT 30/2023, con un semáforo de riesgo.
- Marca las mejores horas del día para las tareas pesadas.
- Pasa sola a modo claro de día (08:00 a 18:30) y a modo oscuro de noche.
- Funciona sin conexión con el último pronóstico descargado.

## Cómo se calcula

Los pronósticos no traen los datos que pide el TGBH (temperatura de bulbo húmedo natural y de globo), así que se **estiman** a partir de temperatura, humedad, viento y radiación solar con un método publicado (Liljegren et al., 2008). Para cada hora se toma el peor momento (el comienzo o el final de la hora), y a la sombra se saca solo el sol directo: se sigue contando la radiación difusa del cielo. Los valores límite y las correcciones por ropa se toman tal cual del anexo oficial de la Res. SRT 30/2023. Ante la duda, el cálculo elige siempre la opción más conservadora.

## Privacidad

La ubicación se redondea en tu dispositivo (unos 5 km) antes de pedir el pronóstico y no se guarda en ningún servidor.

## Stack

Next.js · TypeScript · Tailwind CSS · Vitest · Vercel

## Desarrollo

Necesitás Node.js 24 o más nuevo.

```bash
npm install
npm run dev      # servidor local en http://localhost:3000
npm test         # tests del cálculo (Vitest)
npm run lint
npm run build
```

Dónde está cada cosa:

- `src/lib/wbgt/`: estimación del TGBH (modelo de Liljegren et al., 2008), validada contra el código C original.
- `src/lib/limits/`: TGBHef y comparación contra los valores límite.
- `src/lib/weather/`: proveedores de pronóstico (Open-Meteo).
- `src/data/`: valores de la Res. SRT 30/2023 (límites, ropa y tasa metabólica por tarea), con la página del anexo citada.
- `docs/decisiones.md`: registro de decisiones.

## Contribuir

Leé la [guía para contribuir](CONTRIBUTING.md): hay reglas importantes sobre los valores de la norma, los tests y la privacidad. El contexto completo del proyecto (decisiones, alcance y reglas) está en [`CLAUDE.md`](CLAUDE.md).

## Licencia

[MIT](LICENSE). Podés usar, copiar, modificar y distribuir el código libremente, incluso en proyectos comerciales, manteniendo el aviso de copyright. El software se entrega "tal cual", sin garantías (ver el aviso importante de arriba).
