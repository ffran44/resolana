# Cómo contribuir

¡Gracias por querer sumar! Este proyecto estima el estrés por calor en el trabajo, que es un tema de **salud laboral**. Por eso algunas reglas son más estrictas que en un proyecto común. Leelas antes de mandar cambios.

## Formas de ayudar

- **Reportar errores** o resultados que te parezcan raros (abrí un *issue* con la ubicación aproximada, la hora y qué esperabas ver).
- **Revisar el cálculo**: si sabés de Seguridad e Higiene, meteorología o del método TGBH, tu revisión vale mucho.
- **Proponer mejoras** de uso o de textos, pensando en alguien que lo mira en el celular, al sol, en una obra.
- **Mandar código** (ver abajo).

Para cambios grandes, abrí primero un *issue* para charlarlo antes de ponerte a programar.

## Reglas que no se negocian

1. **No inventar valores de la norma.** Todo valor límite, corrección por ropa o dato normativo tiene que salir del texto oficial de la Resolución SRT 30/2023 (o la norma que corresponda), con el **artículo, anexo o tabla citado en un comentario**. Nada "de memoria" ni de fuentes secundarias sin verificar.
2. **Ante la duda, lo conservador.** Si un cambio puede hacer que la app muestre menos riesgo del real, tiene que estar muy bien justificado.
3. **El cálculo se prueba.** Cualquier cambio en `src/lib/wbgt` o `src/lib/limits` viene con tests. Los casos de referencia tienen que citar de dónde salen (paper, norma, implementación de referencia).
4. **El aviso legal no se toca** salvo para hacerlo más claro. Tiene que seguir visible.
5. **Privacidad:** no guardar ni loguear la ubicación del usuario, y redondearla antes de mandarla a cualquier servidor.
6. **Nada de secretos en el repo:** ni claves de API ni tokens. Van en variables de entorno; si agregás una, sumala a `.env.example` sin el valor real.
7. **Licencias compatibles:** no agregar dependencias ni datos con licencias incompatibles con MIT (por ejemplo, GPL/AGPL en el núcleo). Si tenés dudas, preguntá en el *issue*.

## Cómo mandar código

1. Hacé un *fork* y creá una rama con un nombre descriptivo (`fix/redondeo-tgbh`, `feat/selector-ropa`).
2. Hacé cambios chicos y enfocados: un tema por *pull request*.
3. Corré los controles (abajo) y asegurate de que pasen.
4. Abrí el *pull request* explicando **qué cambia y por qué**, y si toca el cálculo, **qué fuente usaste**.

## Correr el proyecto

Necesitás Node.js 24 o más nuevo.

```bash
npm install
npm run dev        # app en http://localhost:3000
```

Antes de mandar cambios, corré estos controles (tienen que pasar los cuatro):

```bash
npm test           # tests (Vitest)
npm run lint       # ESLint
npx tsc --noEmit   # tipos de TypeScript
npm run build      # build de producción
```

Para probar la PWA (instalación y uso sin conexión), el service worker solo se activa en producción:

```bash
npm run build
npm start
```

### Dónde está cada cosa

| Carpeta | Qué hay |
|---|---|
| `src/lib/wbgt/` | Estimación del TGBH (modelo de Liljegren et al., 2008) |
| `src/lib/limits/` | TGBHef, valores límite y régimen trabajo–descanso |
| `src/lib/forecast/` | Junta pronóstico + cálculo + límites, hora por hora |
| `src/lib/weather/` | Proveedores de pronóstico (Open-Meteo) |
| `src/lib/places/` | Búsqueda de localidades (API Georef) |
| `src/data/` | Valores de la Res. SRT 30/2023, con la página del anexo citada |
| `src/app/api/` | Rutas del servidor (pronóstico y localidades) |
| `public/sw.js` | Service worker (uso sin conexión) |
| `docs/` | Registro de decisiones y roadmap |

### Validación contra el código original de Liljegren

`src/lib/wbgt/liljegren-reference.test.ts` compara nuestro cálculo con 240 casos generados por el código C original (vía el paquete `lwbgt`). Si cambiás algo en `src/lib/wbgt/`, ese test tiene que seguir pasando. Para regenerar los casos (no hace falta normalmente):

```bash
python -m venv .venv-ref
.venv-ref/Scripts/python -m pip install lwbgt==1.2.1   # en Linux/macOS: .venv-ref/bin/python
.venv-ref/Scripts/python scripts/liljegren_reference.py
```

## Estilo

- **Idioma:** la interfaz y los textos para el usuario, en español (rioplatense/neutro). El código (nombres de variables, funciones, archivos) en inglés. Comentarios, *issues* y *pull requests*, en español.
- **Código simple y legible.** Preferimos claro antes que ingenioso; que cualquiera pueda entender lo que hace.
- **Separar el cálculo de la interfaz:** la lógica del TGBH y de los límites no depende de componentes de UI.
- **Decisiones importantes** (proveedor de datos, método de estimación, cambios en cómo se interpreta la norma) se anotan en `docs/decisiones.md`.

## Licencia de las contribuciones

Al mandar una contribución, aceptás que se publique bajo la [licencia MIT](LICENSE) del proyecto.
