// Tema según la hora (pedido del dueño): claro de día, de 08:00 a 18:30 en
// hora argentina, y oscuro el resto. A pleno sol se lee mejor el claro; de
// noche, el oscuro no encandila.

export const THEME_TIME_ZONE = "America/Argentina/Buenos_Aires";
export const LIGHT_FROM_MIN = 8 * 60; // 08:00
export const LIGHT_UNTIL_MIN = 18 * 60 + 30; // 18:30 (excluido)

export type Theme = "light" | "dark";

/** Tema para un instante dado. */
export function themeAt(date: Date): Theme {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: THEME_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  const minutes = h * 60 + m;
  return minutes >= LIGHT_FROM_MIN && minutes < LIGHT_UNTIL_MIN ? "light" : "dark";
}

/** Color de la barra del navegador para cada tema (igual a la parte de arriba del cielo). */
export const THEME_COLOR: Record<Theme, string> = { light: "#d3e6f6", dark: "#1b2338" };

/**
 * Script que se ejecuta ANTES de dibujar la página (va inline en <head>) para
 * que no haya un parpadeo del tema equivocado. Repite la lógica de themeAt
 * porque no puede importar módulos. Se re-evalúa cada minuto y al volver a la app.
 */
export const THEME_SCRIPT = `(function(){
  function apply(){
    try {
      var p = new Intl.DateTimeFormat("en-GB",{timeZone:"${THEME_TIME_ZONE}",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
      var h = 0, m = 0;
      for (var i = 0; i < p.length; i++) { if (p[i].type === "hour") h = +p[i].value; if (p[i].type === "minute") m = +p[i].value; }
      var t = (h*60+m >= ${LIGHT_FROM_MIN} && h*60+m < ${LIGHT_UNTIL_MIN}) ? "light" : "dark";
      var d = document.documentElement;
      if (d.getAttribute("data-theme") !== t) d.setAttribute("data-theme", t);
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement("meta"); meta.setAttribute("name","theme-color"); document.head.appendChild(meta); }
      meta.setAttribute("content", t === "dark" ? "${THEME_COLOR.dark}" : "${THEME_COLOR.light}");
    } catch (e) {}
  }
  apply();
  setInterval(apply, 60000);
  document.addEventListener("visibilitychange", function(){ if (!document.hidden) apply(); });
})();`;
