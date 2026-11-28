# Roadmap

Qué falta hacer, en orden. Las decisiones tomadas están en [decisiones.md](decisiones.md); el contexto general, en [CLAUDE.md](../CLAUDE.md).

Leyenda: ✅ hecho · 🔜 próximo · ⏳ espera una decisión o acción del dueño · 💡 idea, sin compromiso

---

## Fase 0 — Base (hecha)

- ✅ Documentación: CLAUDE.md, README, CONTRIBUTING, licencia MIT, registro de decisiones.
- ✅ Proyecto Next.js 16 + TypeScript + Tailwind + Vitest.
- ✅ Cálculo del TGBH (modelo de Liljegren) con tests.
- ✅ Valores límite (VLP y VLA), corrección por ropa (VAR) y régimen trabajo–descanso de la Res. SRT 30/2023, con citas.
- ✅ Pronóstico de Open-Meteo y buscador de localidades con Georef, los dos pedidos desde el servidor.
- ✅ Asistente paso a paso la primera vez (ubicación, carga, aclimatación, sol / sombra / bajo techo, descanso a la sombra, ciudad o campo y ropa). Después se edita tocando el resumen.
- ✅ Pantalla principal con estilo editorial (skill diagram-design):
  - **reloj de la hora**: trabajo y descanso en una esfera de 60 minutos;
  - **reloj del día**: las 24 horas, la línea del límite, la banda de día y noche, y las mejores horas;
  - lista hora por hora;
  - detalle técnico desplegable.
- ✅ Tema según la hora: claro de 08:00 a 18:30 y oscuro el resto.
- ✅ PWA: instalable, abre sin conexión y muestra el último pronóstico guardado. La caché va en v2 desde el rediseño, y se probó que reemplaza a la v1.

## Fase 1 — Cerrar el MVP para mostrarlo

Objetivo: una versión publicada que se pueda mostrar a técnicos de Seguridad e Higiene sin el cartel de "versión de prueba".

1. ✅ **Revisar los datos de la norma** contra el PDF oficial: coinciden todos, confirmados por el dueño el 2026-11-27 (`OFFICIAL_DATA_CONFIRMED = true`).
2. ✅ **Validar contra el código C original de Liljegren:** 240 casos, diferencia máxima de 0,003 °C en el TGBH (ver decisiones.md).
3. ✅ **Git y GitHub:** repo público en [github.com/ffran44/resolana](https://github.com/ffran44/resolana).
4. ✅ **Deploy en Vercel** (plan Hobby): [resolana.vercel.app](https://resolana.vercel.app). Cada push a `main` se publica solo.
   - 🔜 Falta probar la PWA en un celular real: instalar, abrir sin conexión, ver el aviso de "sin conexión".
5. ✅ **Página de política de privacidad** (`/privacidad`), con un botón para borrar los datos guardados en el dispositivo.
6. ✅ **Atribución de Open-Meteo** (con su licencia CC BY 4.0) y de Georef, con enlaces.
7. ✅ **Revisión de accesibilidad:**
   - el contraste cumple WCAG AA en modo claro y oscuro, también con la paleta editorial. Se revisaron 188 textos por tema, incluidos los de los relojes. Hubo que aclarar el gris de los rótulos en oscuro;
   - botones de al menos 44 px;
   - foco visible con teclado;
   - los estados de búsqueda y carga se anuncian a lectores de pantalla.
   - 🔜 Falta probarlo en un celular real, al sol, y con un lector de pantalla real (TalkBack o VoiceOver).
8. ✅ **CONTRIBUTING.md** con los comandos, los controles y la estructura de carpetas.

## Fase 2 — Validar con usuarios (CLAUDE.md §11)

1. ⏳ Charlar con 3 o 4 técnicos o licenciados en Seguridad e Higiene, mostrándoles la versión publicada.
2. Preguntas clave:
   - ¿El problema existe?
   - ¿Usarían esto?
   - ¿Qué les falta para que les sirva?
   - ¿Pagarían? ¿Por qué cosa?
3. 🔜 Anotar lo aprendido en `docs/validacion.md` y ajustar el roadmap.
4. 💡 Comparar las estimaciones con mediciones reales de un medidor de TGBH (si algún técnico tiene uno), para conocer el error real con datos de pronóstico.

## Fase 3 — Mejoras del núcleo (gratis y abierto)

Se ordenan según lo que salga de la fase 2.

Hecho el 2026-11-28 (precisión, ver decisiones.md):
- ✅ Peor momento de cada hora (comienzo o final), no solo el comienzo.
- ✅ Sombra al aire libre con radiación difusa y reflejo del suelo (antes, radiación cero).
- ✅ Opción "bajo techo" con aviso de que es un mínimo.
- ✅ Entorno ciudad o campo abierto (por defecto ciudad, lo conservador).
- ✅ Aviso de menor precisión para los días 2 y 3, y supuestos del modelo en el detalle técnico.
- ✅ **Tasa metabólica por tareas** (Tabla 4) con la TM ponderada en la hora (§4.2.2). ⏳ Falta que el dueño revise la tabla (`METABOLIC_TASKS_CONFIRMED`).

Pendiente:

- 💡 **Tasa metabólica por el Método a** (Tablas 2 y 3: parte del cuerpo y postura), si lo piden los técnicos.
- 💡 **Ropa o tareas que cambian dentro de la hora:** VAR y TGBH ponderados (§4.1.5 y §4.1.6).
- 💡 **Evaluar el SMN** como proveedor de datos, o como segunda fuente para comparar.
- 💡 **Mostrar la incertidumbre** de la estimación (por ejemplo, un rango en lugar de un número exacto).
- 💡 **Planificador de jornada:** elegir horario de entrada y salida y ver el total de trabajo efectivo.
- 💡 **Compartir el resultado** (link o imagen) por WhatsApp.
- 💡 **Detección de conexión** con `useOffline` de Next.js para avisar antes.

## Fase 4 — Premium (solo si la fase 2 lo justifica)

Va como servicio aparte del núcleo (CLAUDE.md §10). No se implementa hasta validar que alguien pagaría.

- 💡 Cuentas de usuario.
- 💡 Varios sitios o obras guardados.
- 💡 Historial de condiciones por sitio.
- 💡 **Reportes PDF** para respaldo ante la ART o una inspección.
- 💡 Alertas (notificaciones push) cuando se supera un límite.
- ⏳ **Plan comercial de Open-Meteo** u otro proveedor, obligatorio antes de cobrar.
- ⏳ Precio, cobro y términos de uso.

---

## Decisiones abiertas

| Tema | Fase | Dónde |
|---|---|---|
| Nombre y marca definitivos | 1–2 | — |
| Proveedor de clima para uso comercial | 4 | decisiones.md |

## Riesgos

- **Error de la estimación:** el pronóstico puede fallar, sobre todo la radiación con nubosidad variable. Mitigación: aviso legal siempre visible y reglas conservadoras.
- **Cambios en la norma:** si la SRT modifica la Res. 30/2023, hay que actualizar `src/data/` y sus tests.
- **Licencia de datos:** usar Open-Meteo gratis en un producto comercial incumple sus términos.
- **Responsabilidad:** la app asiste, no certifica. Mantener esto claro en la app, el README y los términos.
