# Resolana — Estrés térmico laboral (web app / PWA)

> Documento de contexto para Claude Code. Leelo completo antes de escribir código.
> Next.js 16 cambió APIs respecto de versiones anteriores: antes de tocar código de Next, leer `AGENTS.md` y la guía en `node_modules/next/dist/docs/`.
> El `README.md` es la cara pública del repo (corto, para usuarios y colaboradores). Si cambia algo que el README menciona (alcance, aviso legal, cómo correrlo, licencia), actualizarlo también.
> Idioma del producto: **español rioplatense/neutro**. Idioma del código: inglés. Comentarios y commits: como prefiera el dueño (Fran, informal, español).

## 1. Qué es esto

Una web app (PWA instalable, **sin App Store ni Play Store**) que le dice a un trabajador, a un capataz o a un profesional de Seguridad e Higiene **cuánto se puede trabajar y cuánto hay que descansar según el calor**, usando el índice **TGBH / WBGT** y la normativa argentina.

Nombre: **Resolana** (decidido el 2026-11-26; búsqueda en el INPI hecha el 2026-11-27, ver `docs/decisiones.md`). Logo: `src/components/Logo.tsx`; íconos con `scripts/make_icons.py`.

### Qué es el WBGT / TGBH

*Wet Bulb Globe Temperature* = **Temperatura de Globo y Bulbo Húmedo** (en español: TGBH). Es el índice estándar (ISO 7243) para medir el estrés por calor en el trabajo. Combina tres cosas:

- **Tnw** — temperatura de bulbo húmedo natural (refleja la humedad y la evaporación del sudor).
- **Tg** — temperatura de globo (refleja el calor radiante, sobre todo el sol).
- **Ta** — temperatura del aire (seca).

Fórmulas:

- Al aire libre **con sol**: `TGBH = 0.7·Tnw + 0.2·Tg + 0.1·Ta`
- Interior o al aire libre **sin carga solar**: `TGBH = 0.7·Tnw + 0.3·Tg`

Es mejor que la temperatura sola o el índice de calor porque incluye sol y humedad juntos y se relaciona con cuánto calor puede disipar el cuerpo. Los pronósticos NO traen Tnw ni Tg: hay que **estimarlos** a partir de temperatura, humedad, viento y radiación solar (modelo de Liljegren u otro método publicado).

## 2. Contexto legal (Argentina)

- **Resolución SRT 30/2023**: aprueba las "Especificaciones técnicas sobre carga térmica – estrés por calor" y obliga a usar el método TGBH (basado en ISO 7243) para comparar contra valores límite. Modifica el Anexo II del Decreto 351/79.
- Los valores límite dependen de: **carga de trabajo** (liviana / moderada / pesada / muy pesada), **aclimatación** del trabajador y **régimen trabajo–descanso** (% de cada hora).
- **Corrección por ropa de trabajo:** los valores límite suponen ropa de trabajo común (camisa de manga larga y pantalón largo de algodón, corrección 0). Si se usa otra ropa (overoles descartables, ropa impermeable, etc.), se suma un **Valor de Ajuste por Ropa (VAR)**: `TGBHef = TGBH + VAR`, y lo que se compara contra el límite es el `TGBHef`. Esto sale de fuentes secundarias (presentaciones y apuntes sobre la norma): **confirmarlo en el anexo oficial** (IF-2023-82368389-APN-GP#SRT).
- ✅ **TAREA #1 (hecha, confirmada por el dueño el 2026-11-27; ver `docs/decisiones.md`):** leer el texto oficial de la Res. 30/2023 y su anexo, y cargar **exactamente como figuran ahí**:
  - la tabla de valores límite en `src/data/limits.ts`;
  - la tabla de valores VAR por tipo de ropa en `src/data/clothing.ts`.

  **No inventar ni recordar de memoria ningún número.** Citar artículo/tabla en comentarios.
  - Texto oficial: https://www.argentina.gob.ar/normativa/nacional/resoluci%C3%B3n-30-2023-387450/texto
  - PDF con anexos (InfoLEG): https://servicios.infoleg.gob.ar/infolegInternet/anexos/385000-389999/387450/res30srt.pdf

## 3. Usuarios y valor

| Usuario | Qué necesita |
|---|---|
| Trabajador / capataz (obra, campo, logística) | Ver rápido: "ahora estoy en riesgo X, puedo trabajar N min por hora". |
| Profesional de Seguridad e Higiene | Estimación por lugar y hora, planificar turnos. A futuro (premium, fuera del MVP): exportar reporte para respaldo. |
| Empresas obligadas por la norma | Herramienta barata para cumplir y documentar. |

## 4. Alcance del MVP

1. Elegir ubicación: geolocalización o buscador de localidad argentina. Para el buscador usar la **API Georef** (datos.gob.ar), que es oficial y abierta: https://apis.datos.gob.ar/georef/
2. Elegir **carga de trabajo** (por categoría de la Tabla 5, o por tareas de la Tabla 4 ponderadas por tiempo, §4.2.2) y si el trabajador está **aclimatado**.
3. Elegir **dónde se trabaja**: *al sol*, *a la sombra al aire libre* o *bajo techo*. Define qué fórmula de TGBH se usa (ver sección 1). Por defecto: **al sol** (es lo conservador). A la sombra se quita solo la radiación directa (queda la difusa y el reflejo del suelo); bajo techo se calcula igual que la sombra y se avisa que es un mínimo (ver `docs/decisiones.md`, 2026-11-28). También se elige **ciudad o campo abierto** (por defecto ciudad: menos viento, más conservador).
4. Elegir **ropa de trabajo**: ropa común (sin corrección) u otros tipos según la tabla VAR de la norma (ver sección 2). Por defecto: ropa común.
5. Pronóstico hora por hora (hoy + próximos 2–3 días) de **TGBH estimado** (ya corregido por ropa).
6. Semáforo + recomendación de régimen trabajo/descanso según la tabla de la Res. 30/2023.
7. Mejores horas del día para tareas pesadas.
8. Aviso legal siempre visible (ver sección 8).
9. PWA: instalable, funciona con último pronóstico cacheado sin conexión.

**Fuera del MVP:** cuentas de usuario, pagos, notificaciones push, sensores propios, app nativa, multi-país, **exportar reportes** (es premium, ver sección 10).

## 5. Stack

- **Next.js** (App Router) + **TypeScript**
- **Tailwind CSS**
- Hosting en **Vercel**
- **PWA**: manifest + service worker (evaluar `next-pwa`/Serwist; verificar compatibilidad con la versión de Next elegida)
- Tests: **Vitest** para el cálculo de TGBH y la lógica de límites
- Sin base de datos en el MVP (todo se calcula al vuelo; caché en Vercel/edge)

## 6. Datos meteorológicos

Se necesita por hora: temperatura, humedad relativa, viento, radiación solar (onda corta), idealmente nubosidad y presión.

Opciones a evaluar (**verificar licencia y términos de uso comercial antes de elegir**):

- **Open-Meteo** — API abierta con radiación solar. Revisar si el plan gratuito permite el uso comercial; si no, pasar al plan pago.
- **SMN (Servicio Meteorológico Nacional)** — datos oficiales argentinos; revisar qué endpoints/datos abiertos existen y su licencia.
- Combinar: SMN para credibilidad local, Open-Meteo para radiación si el SMN no la expone.

Requisitos: abstraer el proveedor detrás de una interfaz (`WeatherProvider`) para poder cambiarlo; cachear respuestas; manejar caídas del proveedor mostrando el último dato con su hora.

**Zona horaria:** todas las horas (pronóstico, hora del dato, "mejores horas") se manejan en `America/Argentina/Buenos_Aires`. Pedirle al proveedor los datos en esa zona (o convertirlos) y no depender de la zona horaria del navegador ni del servidor (Vercel corre en UTC).

## 7. Cálculo del TGBH

Crear un módulo puro y testeable: `src/lib/wbgt/`

- `estimateWbgt(input) -> { wbgt, tnw, tg, ta }`
- Usar un método publicado y documentado (p. ej. Liljegren et al., 2008). Evaluar una librería existente antes de reimplementar; si se implementa propio, **validar contra casos de referencia publicados** y dejar los tests con fuentes citadas.
- Documentar supuestos y rango de error. Es una **estimación de pronóstico**, no una medición in situ.
- Nunca mezclar lógica de UI con el cálculo.

Detalles a tener en cuenta con Liljegren:

- **Viento a 2 m:** el modelo usa el viento a 2 m de altura, pero los pronósticos lo suelen dar a 10 m (Open-Meteo: `wind_speed_10m`). Hay que bajarlo a 2 m con un perfil de viento documentado. Además, con viento muy bajo el modelo es sensible: usar un mínimo, como hace la implementación de referencia.
- **Radiación directa y difusa:** necesita separar la radiación solar directa de la difusa. Si el proveedor las da por separado (Open-Meteo tiene `direct_radiation` y `diffuse_radiation`), usarlas; si solo da la total, estimar la separación con un método publicado y documentarlo.
- **Ángulo solar:** necesita el ángulo cenital del sol para cada hora y ubicación. Calcularlo con un algoritmo estándar a partir de lat/lon, fecha y hora (ojo con la zona horaria, ver sección 6).
- **Hora del dato:** aclarar si el valor horario del proveedor es instantáneo o el promedio de la hora anterior; afecta sobre todo a la radiación.
- **Noche / sin sol:** con radiación cero, Tg ≈ Ta; verificar que el cálculo no dé valores raros.
- **Ropa:** el cálculo devuelve el TGBH "puro". La suma del VAR (sección 2) va en `lib/limits`, no en `lib/wbgt`.

## 8. Seguridad, responsabilidad y avisos (importante)

Es un tema de salud laboral. Reglas obligatorias:

- Texto fijo y visible: *"Estimación basada en pronóstico. No reemplaza la medición con instrumento ni la evaluación de un profesional de Seguridad e Higiene."*
- Ante duda, el cálculo debe inclinarse **del lado conservador**. Concretamente:
  - Si no se sabe si se trabaja al sol o a la sombra → asumir **al sol**.
  - Si no se indica aclimatación → asumir **no aclimatado**.
  - Si no se indica la ropa → asumir **ropa común** (VAR 0), pero mostrar claramente que se asumió eso, porque otra ropa solo puede empeorar el resultado.
  - Si la carga de trabajo está entre dos categorías → usar la **más pesada**.
  - Para cada hora, usar el **valor más alto** de TGBH dentro de esa hora: se evalúan el comienzo y el final de la hora y se usa el peor (`evaluateHour`).
  - Al comparar contra el límite, **redondear el TGBH hacia arriba** (a 0,1 °C) y nunca hacia abajo.
  - Si falta un dato meteorológico para una hora → no inventarlo: mostrar esa hora como "sin dato".
- Mostrar siempre la hora del dato y la fuente.
- No prometer cumplimiento legal: la herramienta **asiste**, no certifica.
- Política de privacidad simple, en lenguaje claro, enlazada desde la pantalla principal.

### Privacidad de la ubicación

- **Redondear las coordenadas en el navegador** (a 0,05°, unos 5 km) **antes** de mandarlas a cualquier lado: a nuestro servidor, al caché o a la API del clima. Para un pronóstico da lo mismo y protege dónde está la persona. Además mejora el caché: todos los que estén en la misma zona comparten la misma respuesta.
- **No guardar la ubicación** en servidor: ni en base de datos, ni en logs propios.
- **Logs de Vercel:** registran las URLs pedidas. Por eso solo deben llegar coordenadas ya redondeadas; nunca las exactas en query params.
- **Llamadas a terceros:** preferir que el pronóstico se pida **desde nuestro servidor** (ruta de API de Next.js), así el proveedor del clima no ve la IP ni el navegador del usuario. Si en algún caso el navegador llama directo a un tercero (p. ej. Georef para buscar localidades), que solo viaje lo mínimo (el texto buscado o las coordenadas redondeadas) y decirlo en la política de privacidad.
- En el navegador se puede guardar la última ubicación elegida (`localStorage`) para comodidad del usuario, con opción de borrarla.
- Pedir permiso de geolocalización solo cuando el usuario toca "usar mi ubicación", nunca al abrir la app.

## 9. Estructura sugerida

```
src/
  app/                 # rutas Next.js
  components/          # UI (semáforo, gráfico horario, selector de carga)
  lib/
    wbgt/              # cálculo TGBH + tests
    weather/           # WeatherProvider + implementaciones
    limits/            # TGBHef (TGBH + VAR) y lógica de régimen trabajo/descanso
  data/
    limits.ts          # tabla de valores límite Res. 30/2023 (fuente citada)
    clothing.ts        # tabla VAR por tipo de ropa Res. 30/2023 (fuente citada)
    metabolicTasks.ts  # Tabla 4: tasa metabólica por tarea (pendiente de revisión del dueño)
public/
  manifest.webmanifest
```

## 10. Open source y modelo de negocio

**Decisión del dueño:** el proyecto es **open source y gratis**. Más adelante se agrega un **plan premium** en la página (modelo open core / freemium).

- **Núcleo abierto y gratis**: cálculo TGBH, tabla de la Res. 30/2023, pronóstico por hora, semáforo y régimen trabajo/descanso, PWA. Todo en el repo público.
- **Premium (a futuro, no implementar aún)**: múltiples sitios, historial, reportes PDF para respaldo, alertas. Pensado para profesionales de Seguridad e Higiene y empresas.
- Los features premium dependen de cuentas, pagos y base de datos: van como **servicio alojado**, separados del núcleo (módulo o repo privado) para que el repo público siga siendo útil y completo por sí solo.
- Descartado como base: publicidad (el tráfico y el ticket son bajos).

### Licencia

**Decisión del dueño: MIT** (archivo `LICENSE` en la raíz). Se eligió por máxima adopción y simpleza; se acepta que cualquiera pueda usarlo, incluso en productos cerrados (se descartó AGPL-3.0).

- No modificar el texto de la licencia MIT. El aviso de "sin garantía" ya viene incluido; el aviso de salud laboral va en el README y en la app.
- Las dependencias y datos tienen que ser compatibles con MIT: evitar dependencias GPL/AGPL en el núcleo y revisar la licencia de los datos (meteorológicos, Georef) antes de incluirlos en el repo.
- `CONTRIBUTING.md` en la raíz con las reglas para colaboradores. Si cambian las reglas de trabajo de este documento (norma, tests, privacidad, secretos, licencias), actualizarlo también.

### Implicancias de ser open source

- **Datos meteorológicos**: al haber un plan premium el proyecto pasa a ser comercial. Revisar los términos de la API elegida (p. ej. Open-Meteo) y, si hace falta, contratar su plan comercial.
- **Nunca** subir al repo claves de API ni secretos: usar variables de entorno de Vercel y un `.env.example`.
- **Responsabilidad**: el aviso legal de la sección 8 va también en el README público y en la app (la licencia MIT ya cubre el "sin garantía"); ser abierto no cambia que es una estimación.
- Los tests y las fuentes citadas del cálculo importan más: otros van a leer y auditar el código.

## 11. Validación antes de invertir mucho

Antes de agregar funciones, el dueño hablará con 3–4 técnicos/licenciados en Seguridad e Higiene para confirmar que el problema existe y que pagarían. Construir primero el MVP mínimo para mostrarles.

## 12. Primeros pasos para Claude Code

1. Inicializar el proyecto Next.js + TS + Tailwind.
2. Crear `lib/wbgt` con tests y fuentes citadas.
3. Crear `WeatherProvider` y una primera implementación (confirmando licencia).
4. Cargar las tablas oficiales de valores límite y VAR (tarea #1) **con confirmación del dueño**. ✅ Hecho el 2026-11-27. Si se cambia un valor normativo, volver `OFFICIAL_DATA_CONFIRMED` a `false` hasta que el dueño lo revise.
5. Pantalla principal: ubicación + carga + aclimatación + sol/sombra + ropa → semáforo y régimen.
6. PWA + deploy en Vercel.

## 13. Reglas de trabajo

- Preguntar antes de decidir cosas legales o de salud; no suponer valores normativos.
- Código simple y legible; el dueño es docente de informática y quiere entender lo que se hace.
- Cada decisión importante (proveedor de datos, método de estimación) se anota en `docs/decisiones.md`.
