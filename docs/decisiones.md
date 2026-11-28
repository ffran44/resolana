# Registro de decisiones

Cada decisión importante del proyecto, con fecha, qué se decidió y por qué (CLAUDE.md §13).
Las marcadas **⏳ Pendiente** esperan respuesta del dueño.

---

## 2026-11-25 — Licencia MIT

**Decisión:** el proyecto es open source bajo licencia MIT.
**Por qué:** máxima adopción y simpleza. Se acepta que cualquiera pueda usarlo, incluso en productos cerrados. Se descartó AGPL-3.0.
**Consecuencias:** las dependencias y los datos del núcleo tienen que ser compatibles con MIT (nada GPL/AGPL en el núcleo).

## 2026-11-25 — Modelo de negocio: open core

**Decisión:** núcleo abierto y gratis. A futuro, un plan premium (varios sitios, historial, reportes PDF, alertas) como servicio alojado, separado del núcleo.
**Por qué:** que el repo público sea útil por sí solo. Se descartó la publicidad porque hay poco tráfico y el ticket es bajo.

## 2026-11-25 — Stack

**Decisión:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Vitest, con deploy en Vercel. Sin base de datos en el MVP.
**Nota:** se usó `@types/node` 24 para que coincida con Node 24 (y porque Vitest 5 lo pide).

## 2026-11-25 — Método de estimación: Liljegren et al. (2008)

**Decisión:** Tg y Tnw se estiman con el modelo de Liljegren et al. (2008), implementado en TypeScript (`src/lib/wbgt`) a partir de la implementación de referencia en C de los autores.
**Por qué:** es el método publicado más usado para estimar el TGBH desde datos meteorológicos, y está validado contra mediciones. No había una librería JS mantenida que lo implemente.
**Supuestos:**
- La posición del sol se calcula con el algoritmo de Michalsky (1988), con corrección por refracción, igual que el código original. Antes se usaban las fórmulas de la NOAA y se cambió para coincidir con la referencia: con el sol cerca del horizonte, la diferencia llegaba a 0,2 °C de TGBH.
- El viento se baja de 10 m a 2 m con la ley potencial según la estabilidad atmosférica, en entorno rural por defecto.
- De noche, como el pronóstico no trae el gradiente vertical de temperatura, se asume dT < 0, igual que la implementación de referencia.
- Si el proveedor da la radiación directa, se usa. Si no, se estima.

**Validación hecha:**
- El bulbo húmedo psicrométrico da 13,63 °C contra 13,7 °C de Stull (2011), para 20 °C y 50 % de humedad.
- La posición del sol se compara con la geometría del solsticio.
- Hay tests de comportamiento físico (sombra < sol, más humedad o más radiación → más TGBH, la noche).

**Validado contra el código C original (2026-11-25, autorizado por el dueño):**
- Con `scripts/liljegren_reference.py` y el paquete `lwbgt` 1.2.1 (envuelve el código de Argonne Liljegren WBGT v1.1) se generaron 240 casos de 5 lugares de Argentina, de día y de noche, en entorno urbano y rural.
- Están en `src/lib/wbgt/__fixtures__/liljegren-reference.json` y los usa `liljegren-reference.test.ts`.
- La primera corrida encontró dos diferencias, que se corrigieron:
  1. la estabilidad atmosférica se calculaba con la radiación sin ajustar al máximo físico;
  2. la posición del sol (pasó a Michalsky, con refracción).
- **Diferencia máxima final:** 0,003 °C en el TGBH.

## 2026-11-25 — Proveedor de clima: Open-Meteo, por ahora

**Decisión:** primera implementación de `WeatherProvider` con Open-Meteo, que es la única que existe por ahora.
**Por qué:** da radiación directa y global instantánea, presión y viento por hora, sin clave de API.
**⏳ Pendiente (dueño):** el plan gratuito es solo para uso **no comercial** y los datos son CC BY 4.0, así que hay que citar la fuente. Si se lanza el plan premium, hay que contratar el plan comercial o cambiar de proveedor. También queda por evaluar el SMN.

## 2026-11-25 — Zona horaria fija

**Decisión:** todas las horas se muestran en `America/Argentina/Buenos_Aires`. Internamente se trabaja en UTC (timestamps), y la zona solo se aplica al mostrar.
**Por qué:** Vercel corre en UTC y el navegador puede tener cualquier zona.

## 2026-11-25 — Privacidad de la ubicación

**Decisión:**
- Las coordenadas se redondean a 0,05° (unos 5 km) antes de salir del dispositivo, y el proveedor las vuelve a redondear por las dudas.
- La ubicación no se guarda en ningún servidor.
- El pronóstico se pide desde nuestro servidor.

**Por qué:** protege dónde está la persona, para un pronóstico da lo mismo, y el caché se comparte entre los que están en la misma zona.

## 2026-11-25 — Buscador de localidades: API Georef

**Decisión:** usar la API Georef (datos.gob.ar) para buscar localidades argentinas.
**Por qué:** es oficial, abierta y da credibilidad local.

## 2026-11-25 — Reglas conservadoras

**Decisión:**
- Si no se sabe, se asume que se trabaja al sol, que el trabajador no está aclimatado y la carga más pesada.
- Si no se indica la ropa, se asume ropa común (VAR 0) y se avisa que se asumió eso.
- El TGBH se redondea hacia arriba a 0,1 °C y el límite hacia abajo a 0,1 °C.
- Los minutos de trabajo se redondean hacia abajo.
- Si falta un dato, esa hora se muestra como "sin dato".

**Por qué:** es un tema de salud laboral. Ver CLAUDE.md §8.

## 2026-11-25 — Valores límite: las ecuaciones de la norma

**Decisión:** el VLP y el VLA se calculan con las ecuaciones del Anexo de la Res. SRT 30/2023:
- VLP = 56,7 − 11,5·log₁₀(TM), pág. 28;
- VLA = 59,9 − 14,1·log₁₀(TM), pág. 32.

Las Tablas 8 y 9 quedan como tests: la ecuación tiene que dar lo mismo que la tabla.
**Por qué:** la norma dice que los valores "también podrán calcularse" con esas ecuaciones, y las tablas son esas mismas ecuaciones redondeadas. Así se evita transcribir cientos de números a mano.
**✅ Revisado y confirmado por el dueño el 2026-11-27** (ver más abajo).

## 2026-11-25 — TM de cada categoría: el valor medio de la Tabla 5

**Decisión (dueño):** cada categoría de carga usa el valor medio de la Tabla 5: Liviana 180 W, Moderada 300 W, Pesada 415 W y Muy pesada 520 W.
**Alternativa descartada:** usar el extremo superior del rango.
**Queda para más adelante:** un modo avanzado con la Tabla 4, que da la TM por tarea.

## 2026-11-25 — Régimen trabajo–descanso: fórmula general

**Decisión (dueño):** se usa la fórmula general del Anexo §9.1: ft = (A − B) / ((C − D) + (A − B)) × 60. Se descartó la simplificada.

**Cómo se aplica:**
- El pronóstico da un solo TGBH para el lugar, así que se asume que se descansa ahí mismo: B = C, que es lo conservador. Con eso, ft = (A − C) / (A − D) × 60.
- Si C ≥ A, no hay régimen posible y la app muestra "No trabajar".
- Los minutos se redondean hacia abajo.

**No aclimatados (confirmado por el dueño el 2026-11-25):** para los no aclimatados se usa su propio límite (el VLA) tanto en A como en D: A = 31,7 (VLA a 100 W) y D = VLA de la tarea. La norma dice que A y D se toman de la Tabla 8 (aclimatados), pero el límite de un no aclimatado es el VLA, así que esta es la opción conservadora.

**Descanso a la sombra (hecho el 2026-11-25):** si se trabaja al sol, se puede elegir "descansa a la sombra". Entonces B es el TGBH sin carga solar, con la misma ropa (se suma el VAR). Por defecto se descansa ahí mismo (B = C).

## 2026-11-25 — PWA

**Decisión:** service worker propio y simple (`public/sw.js`), sin librerías:
- páginas: primero la red y, sin conexión, la copia guardada;
- archivos estáticos: primero el caché;
- APIs: siempre la red.

El último pronóstico lo guarda la app en `localStorage`, y sin conexión lo muestra con un aviso y la hora en que se obtuvo. El service worker solo se registra en producción.
**Por qué:** es fácil de entender y auditar. `next-pwa` y Serwist suman configuración y dependencias que no hacen falta para esto.

## 2026-11-25 — Rediseño visual

**Decisión (dueño):**
- **Estilo:** mezcla de obra y técnica, con colores neutros en grises. El único color es el semáforo.
- **Tipografía:** IBM Plex. Sans para el texto, Sans Condensed para los estados grandes y Mono para las lecturas numéricas.
- **Tema:** sigue al del teléfono.
- **Opciones:** se cargan con un asistente paso a paso la primera vez (ubicación, carga, aclimatación, sol o sombra, ropa). Después se editan tocando el resumen.
- **Pantalla principal:** tarjeta grande de "Ahora", gráfico del día con pestañas y lista hora por hora plegada. El detalle técnico va en un desplegable.

**Elemento distintivo:** "la regla de la hora". Es una regla de 60 marcas (una por minuto) que muestra la hora partida en trabajo (relleno) y descanso (rayado). Es el régimen trabajo–descanso de la norma convertido en objeto.

**Accesibilidad verificada:**
- contraste WCAG AA en modo claro y oscuro;
- controles de al menos 44 px;
- foco visible;
- el color nunca va solo, siempre lo acompaña un texto.

## 2026-11-26 — Estilo editorial y relojes (reemplaza el rediseño anterior)

**Decisión (dueño):** pasar al estilo editorial de la skill diagram-design.
- **Fondo y superficies:** papel claro con puntos, líneas finas de 1 px en vez de sombras, radios chicos (4–8 px).
- **Tipografía:** Instrument Serif para títulos y notas, Geist para el texto y Geist Mono solo para números y rótulos técnicos.
- **Visualizaciones:**
  - **Reloj de la hora** (`HourDial`): una esfera de 60 minutos con el trabajo lleno y el descanso rayado. Reemplaza la regla de la hora. Hay una versión mini en la lista hora por hora.
  - **Reloj del día** (`DayClock`): 24 rayos que salen del centro, sobre una escala que empieza en 0 °C, con el límite como anillo punteado. Reemplaza el gráfico de barras.

**Semáforo en tonos editoriales:**
- salvia (ok);
- mostaza (límite de acción);
- mandarina quemada (supera el límite, el acento).

La skill recomienda un solo acento, pero se mantienen los tres niveles porque son información de seguridad.

**Desvío consciente de la skill:** su gráfico polar admite hasta 8 categorías. El reloj del día usa 24 (una por hora), con rótulos cada 3 h.

## 2026-11-26 — Tema según la hora del día

**Decisión (dueño):** el tema ya no sigue la configuración del teléfono, sino la hora:
- **claro de 08:00 a 18:30** (hora argentina);
- **oscuro el resto del día.**

**Por qué:** a pleno sol se lee mejor el claro; de noche, el oscuro no encandila.

**Cómo funciona:** un script inline en `<head>` (`src/lib/theme.ts`) pone `data-theme` en `<html>` antes de dibujar la página, así no hay parpadeo. Se vuelve a evaluar cada minuto y al volver a la app, y también cambia el color de la barra del navegador. Sin JavaScript la app queda en claro. Los tests están en `src/lib/theme.test.ts`.

## 2026-11-26 — Nombre y logo: Resolana

**Decisión (dueño):** la app se llama **Resolana**. "Estar a la resolana" es estar bajo el calor del sol pleno, una expresión bien argentina.
**⏳ Pendiente:** verificar en el INPI que el nombre no esté registrado como marca en la clase que corresponde, antes de usarlo públicamente.

**Logo** (`src/components/Logo.tsx`): un sol a medias que se esconde detrás del horizonte y, debajo, una franja rayada de mediasombra. Es el mismo rayado que usa la app para el descanso: calor arriba, protección abajo. La franja va encerrada en un borde para que el rayado no se lea como lluvia.

**Íconos:** se generan con `scripts/make_icons.py` (fondo tinta, dibujo papel, sol mandarina). La caché del service worker pasó a v3.

**Nota:** los prefijos internos `tgbh:` (localStorage) y `tgbh-` (caché) se mantienen. Son técnicos, no los ve el usuario, y cambiarlos haría perder los datos guardados.

## 2026-11-26 — Logo: Sol de Mayo (reemplaza el sol con mediasombra)

**Decisión (dueño):** el logo pasa a ser un **Sol de Mayo**: 32 rayos que alternan rectos y flamígeros, con rostro, en el oro (#F6B40E) y el marrón (#85340A) del sol de la bandera. Los íconos de la app van sobre el celeste de la bandera (#74ACDF). Es un dibujo propio hecho desde cero, tomando como referencia la imagen que pasó el dueño.

**Una sola fuente:** la geometría está en `src/lib/sunGeometry.ts`. La usan el componente `Logo` y el generador de íconos (`scripts/make_icons.py`, que la lee con `node scripts/logo-geometry.mts`). La caché del service worker pasó a v4.

**⚠️ Nota legal:** la Ley de Marcas 22.362 (art. 3, inc. e) no permite registrar como marca los símbolos que usa la Nación. El sol se puede usar en la app, pero lo que se puede registrar es el nombre "Resolana".

## 2026-11-26 — Fondo: cielo según la hora (reemplaza el papel con puntos)

**Decisión (dueño):** el fondo es un cielo que combina con el logo.
- **De día:** el celeste de la bandera arriba, que se aclara hacia abajo, con un resplandor dorado (el oro del sol) detrás del logo.
- **De noche:** un azul profundo que baja al azul pizarra, con un resplandor dorado muy tenue.
- **Detalles:** el degradado queda fijo a la pantalla y la barra del navegador toma el color de arriba del cielo.

**Tokens:** `--sky-top`, `--sky-mid`, `--sky-bottom` y `--sun-glow` en `globals.css`.

**Contraste verificado:** 200 textos por tema, medidos contra el color del cielo a la altura de cada uno, sin fallas.

## 2026-11-27 — Revisión de los datos de la norma contra el PDF oficial

Se revisó `src/data/` contra el PDF oficial (InfoLEG, Anexo IF-2023-82368389-APN-GP#SRT):
- **Tabla 8 (VLP) y Tabla 9 (VLA):** las ecuaciones que usa la app coinciden con **todas** las filas de las dos tablas (91 y 110 filas, TM de 100 a 606 W), sin diferencias mayores a ±0,05 °C, que es el redondeo propio de la tabla.
- **Tabla 1 (VAR por ropa, págs. 14–15):** coincide valor por valor (0, 0, +0,5, +1, +3, +11), revisada sobre la imagen de la página.
- **Tabla 5 (categorías de carga, pág. 22):** coincide (115, 180, 300, 415 y 520 W, con sus rangos), revisada sobre la imagen. El texto extraído salía desordenado; la imagen confirma la lectura.
- **Fórmulas y constantes:** coinciden las fórmulas del TGBH con y sin carga solar (§4.1.4, pág. 13), el régimen trabajo–descanso (§9.1, A = 33,7 para TM ≤ 100 W y 31,7 en la simplificada) y todas las citas de página del código.
- **Observación:** la norma llama "tbh" al bulbo húmedo sin decir "natural". Como adopta el método de ISO 7243:2017, que usa el bulbo húmedo natural, la app es coherente con eso.

**✅ Confirmado por el dueño (Fran) el 2026-11-27:** `OFFICIAL_DATA_CONFIRMED = true`, y se saca el cartel de "versión de prueba". Si se cambia algún valor de `src/data/`, volver a ponerlo en `false` hasta revisarlo.

## 2026-11-27 — Búsqueda de "Resolana" en el INPI

Se buscó en el buscador público de marcas del INPI con la denominación "contiene RESOLANA". Hay **16 registros**, en las clases 3, 16, 18, 22, 23, 25, 31, 33, 35, 41 y 44.
- **Software:** **ninguno en clase 9 (software) ni 42 (servicios de software)**, que son las que corresponden a una app.
- **Vencimientos:** según la columna de vencimiento, siguen vigentes los de clase 33 (bebidas, hasta 2028), clase 25 (ropa, hasta 2029) y **clase 41 ("RESOLANA", mixta, hasta 2035; educación, formación y entretenimiento)**. El de clase 44 (salud) venció en 2016.

**Límites de esta búsqueda:** fue literal ("contiene"), no fonética, y no es asesoramiento legal. Antes de presentar la solicitud conviene que lo revise un agente de la propiedad industrial, sobre todo por la clase 41 si la app llegara a ofrecer capacitación.

## 2026-11-28 — Mejoras de precisión del cálculo

Se revisó el cálculo buscando dónde la app podía **subestimar** el calor (equivocarse para el lado peligroso). Se midió con el pronóstico real de Open-Meteo del 28/11/2026 para CABA, Resistencia y Mendoza (3 días, de 6 a 20 h). El dueño pidió implementar todas las mejoras.

### 1. El peor momento de cada hora

**Antes:** cada hora se evaluaba con el dato del comienzo (la fila "14 h" usaba el pronóstico de las 14:00). De mañana el calor sigue subiendo hasta las 15:00.
**Medición:** mirar solo el comienzo subestimaba el TGBH al sol en **0,5 a 1 °C en promedio y hasta 3,3 °C**.
**Decisión:** `evaluateHour` evalúa el comienzo y el final de la hora (los datos de Open-Meteo son instantáneos) y se queda con el peor: menos minutos de trabajo y, a igualdad, más TGBH. Así se cumple la regla de CLAUDE.md §8 ("valor más alto dentro de la hora"). Si falta el final de la hora, la hora queda "sin dato" (no se inventa). El detalle técnico dice de qué instante es el valor.
**Por qué no 15 minutos:** Open-Meteo tiene datos cada 15 minutos, pero son propios solo para Europa central y Norteamérica; en el resto del mundo se interpolan de los horarios (https://open-meteo.com/), así que para Argentina no agregan información.

### 2. Sombra al aire libre con radiación difusa

**Antes:** "a la sombra" ponía toda la radiación solar en cero. Eso es la aproximación de **interior** (iWBGT), no la de sombra al aire libre: a la sombra de un árbol o un toldo sigue llegando la radiación difusa del cielo y el reflejo del suelo de alrededor, que está al sol.
**Fuente:** Buzan et al. (2024), *Implementation and Evaluation of Wet Bulb Globe Temperature Within Non-Urban Environments in the Community Land Model Version 5*, JAMES 16, e2023MS003704 (https://doi.org/10.1029/2023MS003704). Describen que la "sombra" suele aproximarse poniendo la radiación en cero (lo que llaman "indoor") y comparan esa aproximación con condiciones de sombra al aire libre, que dan distinto. Se buscó también en Kong y Huber (2022), pero el texto no fue accesible y su código (PyWBGT) no trae un cálculo de sombra.
**Medición:** la sombra con radiación cero subestimaba el TGBH a la sombra en **0,8 a 1,9 °C en promedio y hasta 5,7 °C**. Afectaba a quien trabaja a la sombra y al "descanso a la sombra" (subía los minutos de trabajo permitidos).
**Decisión:** a la sombra se saca solo la radiación **directa** (fracción directa = 0) y el sensor recibe la difusa (global × (1 − fracción directa)). El reflejo del suelo se calcula con la radiación global del lugar (el suelo de alrededor sigue al sol). Para eso se separó en `liljegren.ts` el término de reflejo del suelo (`groundSolar`); con `groundSolar = solar` da exactamente el modelo original (los 240 casos de referencia siguen pasando). Se usa la fórmula sin carga solar (0,7·Tnw + 0,3·Tg), como pide la norma.
**Supuesto:** se toma toda la difusa del cielo aunque un toldo tape parte del cielo. Es el lado conservador.

### 3. "Bajo techo" separado de "a la sombra"

**Decisión:** nueva opción "Bajo techo". El pronóstico no puede estimar un interior (techo de chapa, ventilación, hornos o motores), así que se calcula igual que la sombra al aire libre, como **mínimo**, y la app muestra un aviso fijo de que el interior puede estar más caliente y hay que medir con instrumento. Se descartó calcularlo con radiación cero porque da menos que la sombra exterior, y un galpón de chapa suele estar peor.

### 4. Ciudad o campo abierto

**Antes:** siempre rural.
**Medición:** urbano da unos 0,2 °C más (máximo 0,36 °C): edificios y árboles frenan el viento a 2 m.
**Decisión:** opción "Ciudad o pueblo / Campo abierto", con **ciudad por defecto** (lado conservador). Los exponentes de viento urbano son los del código de Liljegren.

### 5. Avisos

- Días 2 y 3: aviso de que el pronóstico es menos preciso y hay que revisarlo ese mismo día.
- Detalle técnico: el modelo supone el suelo a la temperatura del aire (sobre asfalto, losa o chapa al sol el TGBH real puede ser mayor), y a la sombra se cuenta la radiación del cielo.

### Ajustes guardados

Los ajustes viejos (`inSun`) se traducen solos (`normalizeSettings`): `inSun: false` pasa a "a la sombra". Quien no tenía "ciudad o campo" toma ciudad.

### Lo que queda sin hacer, y por qué

- **Tasa metabólica por tarea (Tabla 4):** hecha después, ver la entrada siguiente.
- **Error real del pronóstico en Argentina:** hace falta comparar contra estaciones del SMN o contra un medidor de TGBH (fase 2).
- **Altura en zonas de montaña:** con las coordenadas redondeadas (~5 km), Open-Meteo puede usar otra altura del terreno. Mandar la altura exacta revelaría más de la ubicación (CLAUDE.md §8), así que no se cambió. No se midió.

## 2026-11-28 — Tasa metabólica por tareas (Tabla 4 y §4.2.2)

**Qué se hizo:** en el paso "¿Qué tan pesado es el trabajo?" se puede elegir entre:
- **Por tipo de esfuerzo** (como antes, Tabla 5, valor medio). Sigue siendo el modo por defecto;
- **Por tareas**: se arma una hora típica con tareas de la Tabla 4 y los minutos de cada una. La app calcula la TM ponderada con la fórmula del Anexo §4.2.2 (pág. 21): TMpond = (TM1·t1 + … + TMn·tn) / (t1 + … + tn).

**Datos:** `src/data/metabolicTasks.ts`, las 40 filas de la Tabla 4 (§4.2.1.2 "Método b", págs. 19 y 20). El texto extraído del PDF sale desordenado en la pág. 20 (los números no quedan al lado de su tarea), así que **los valores se leyeron sobre la imagen de las páginas**.
**✅ Confirmado por el dueño el 2026-11-28** (`METABOLIC_TASKS_CONFIRMED = true`), sobre esta revisión:
1. Imagen del PDF: pág. 20 completa y pág. 19 desde "Con carga 10 kg"; cada valor coincide con su fila.
2. Texto extraído: en la pág. 20 los números salen separados de las tareas, pero en el mismo orden que los cargados; las primeras 9 filas de la pág. 19 se compararon contra el texto (que en esa página sale ordenado).
3. Consistencia: 39 de los 40 valores son múltiplos exactos de 1,8 (parecen venir de W/m² × 1,8 m²). La excepción es "Trabajo con una herramienta manual, medio (pulido)": 213 W (118,3 × 1,8). Se ve claro en la imagen y así figura en la norma, así que se deja como está, aunque podría ser un error de la propia norma.

`OFFICIAL_DATA_CONFIRMED` no se tocó: no cambió ningún valor ya confirmado.

**Decisiones a revisar (salud, CLAUDE.md §13):**
1. **Las filas de descanso no se ofrecen** (recostado 81 W, descanso sentado 99 W, descanso de pie 126 W). El descanso ya lo maneja el régimen trabajo–descanso (§9.1, con 100 W en la zona de descanso). Si se mezclaran, el descanso se contaría dos veces y bajaría la TM.
2. **Si los minutos no suman 60**, se promedia igual con el total (es lo que hace la fórmula), y la app avisa que deberían sumar 60.
3. **TM por encima de 606 W** (el máximo de las Tablas 8 y 9; pasa con, por ejemplo, subir cuesta arriba con 20 kg a 25°, 738 W): se usa igual la ecuación del VLP / VLA. Extendida, da un límite más bajo, o sea más exigente. Se avisa en la pantalla y en el detalle técnico.
4. **TM por debajo de 100 W:** no puede pasar con las tareas que se ofrecen (la menor es 126 W), pero el código nunca usa menos de 100 W, porque debajo la ecuación da límites más altos.
5. **Sin tareas cargadas**, el modo por tareas usa la categoría del otro modo (por defecto, muy pesada).
6. La categoría de la Tabla 5 que se muestra al lado de la TM es informativa (§4.2.3). Si la TM cae entre dos rangos, se muestra la más pesada.

**No se hizo:** el "Método a" (Tablas 2 y 3: parte del cuerpo + postura). Es más difícil de explicar a un trabajador y el texto de la Tabla 2 sale muy desordenado; se puede agregar si lo piden los técnicos en la fase 2.

**Ajustes guardados:** los de antes quedan en el modo por categoría (`normalizeSettings`). Las tareas guardadas se limpian: se descartan ids que no existen, filas de descanso, repetidas y minutos fuera de 1–60.
