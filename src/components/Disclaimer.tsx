// Aviso legal obligatorio (CLAUDE.md §8). Tiene que estar siempre visible.
// No cambiar el texto salvo para hacerlo más claro.
export const DISCLAIMER_TEXT =
  "Estimación basada en pronóstico. No reemplaza la medición con instrumento ni la evaluación de un profesional de Seguridad e Higiene.";

export function Disclaimer() {
  return (
    <p role="note" className="text-sm text-muted">
      <span className="font-medium text-ink">Aviso:</span> {DISCLAIMER_TEXT}
    </p>
  );
}
