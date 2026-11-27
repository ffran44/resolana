"""Genera los íconos PNG de Resolana con el mismo Sol de Mayo que la app.

La geometría sale de src/lib/sunGeometry.ts (fuente única), exportada a JSON
por scripts/logo-geometry.mts. Se dibuja a 4x y se achica para que los bordes
queden suaves.

- Íconos de la app (192, 512, apple 180): fondo celeste de la bandera.
- Favicon (64): fondo transparente y el sol ocupando casi todo.

Uso (desde la raíz del proyecto, necesita Node 24 y Pillow):

    python scripts/make_icons.py

Si se cambia el logo, regenerar y subir la versión del caché en public/sw.js.
"""

from __future__ import annotations

import json
import subprocess

from PIL import Image, ImageDraw

CELESTE = (116, 172, 223, 255)  # #74ACDF, celeste de la bandera
SS = 4  # supersampling


def hex_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def load_shapes() -> list[dict]:
    out = subprocess.run(
        ["node", "scripts/logo-geometry.mts"], capture_output=True, text=True, check=True
    ).stdout
    return json.loads(out)


def draw_icon(shapes: list[dict], size: int, sun_ratio: float, background) -> Image.Image:
    big = size * SS
    img = Image.new("RGBA", (big, big), background)
    d = ImageDraw.Draw(img)
    scale = big * sun_ratio / 100
    off = (big - 100 * scale) / 2

    def p(x: float, y: float) -> tuple[float, float]:
        return (off + x * scale, off + y * scale)

    def w(sw) -> int:
        return max(1, round((sw or 0) * scale))

    for s in shapes:
        t = s["type"]
        stroke = hex_rgba(s["stroke"]) if s.get("stroke") else None
        if t == "polygon":
            d.polygon([p(x, y) for x, y in s["points"]], fill=hex_rgba(s["fill"]), outline=stroke, width=w(s.get("strokeWidth")))
        elif t in ("circle", "ellipse"):
            rx = s["r"] if t == "circle" else s["rx"]
            ry = s["r"] if t == "circle" else s["ry"]
            x0, y0 = p(s["cx"] - rx, s["cy"] - ry)
            x1, y1 = p(s["cx"] + rx, s["cy"] + ry)
            d.ellipse([x0, y0, x1, y1], fill=hex_rgba(s["fill"]), outline=stroke, width=w(s.get("strokeWidth")) if stroke else 0)
        elif t == "polyline":
            d.line([p(x, y) for x, y in s["points"]], fill=stroke, width=w(s["strokeWidth"]), joint="curve")

    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    shapes = load_shapes()
    # Íconos de la app: el sol en el 78 % central (zona segura de íconos "maskable").
    draw_icon(shapes, 192, 0.78, CELESTE).convert("RGB").save("public/icon-192x192.png")
    draw_icon(shapes, 512, 0.78, CELESTE).convert("RGB").save("public/icon-512x512.png")
    draw_icon(shapes, 180, 0.82, CELESTE).convert("RGB").save("src/app/apple-icon.png")
    # Favicon: transparente, el sol casi a tamaño completo.
    draw_icon(shapes, 64, 0.98, (0, 0, 0, 0)).save("src/app/icon.png")
    print("íconos generados")


if __name__ == "__main__":
    main()
