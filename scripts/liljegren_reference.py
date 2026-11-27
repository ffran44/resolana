"""Genera casos de referencia del modelo de Liljegren para validar src/lib/wbgt.

Usa `lwbgt` (https://github.com/zyf0717/lwbgt, también en CRAN), que envuelve el
código C original de Argonne (Liljegren WBGT v1.1) y declara reproducirlo bit
a bit. Los casos se guardan en src/lib/wbgt/__fixtures__/liljegren-reference.json
y el test liljegren-reference.test.ts compara nuestra implementación contra ellos.

Uso (en un entorno virtual aparte, no hace falta para correr la app):

    python -m venv .venv-ref
    .venv-ref/Scripts/python -m pip install lwbgt==1.2.1
    .venv-ref/Scripts/python scripts/liljegren_reference.py

Supuestos iguales a los de la app:
- valores instantáneos (averaging_minutes = 0), hora en UTC (gmt_offset = 0);
- de noche, gradiente vertical de temperatura negativo (dT = -1);
- sin radiación directa del proveedor (el C original siempre la estima).
"""

from __future__ import annotations

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from lwbgt import Input, calculate

OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "wbgt" / "__fixtures__" / "liljegren-reference.json"

# Lugares de Argentina con climas distintos
PLACES = [
    ("Buenos Aires", -34.6, -58.4, 1012.0),
    ("Salta", -24.8, -65.4, 870.0),
    ("Resistencia", -27.45, -58.95, 1008.0),
    ("Mendoza", -32.9, -68.85, 920.0),
    ("Ushuaia", -54.8, -68.3, 1000.0),
]


def main() -> None:
    rng = random.Random(20261125)
    cases = []
    start = datetime(2026, 1, 1, tzinfo=timezone.utc)
    while len(cases) < 240:
        name, lat, lon, pressure = rng.choice(PLACES)
        moment = start + timedelta(days=rng.randrange(365), hours=rng.randrange(24))
        rec = dict(
            year=moment.year, month=moment.month, day=moment.day,
            hour=moment.hour, minute=0, gmt_offset_hours=0, averaging_minutes=0,
            urban=rng.choice([0, 1]),
            latitude_deg_north=lat, longitude_deg_east=lon,
            solar_w_m2=round(rng.uniform(0, 1050), 1),
            pressure_hpa=pressure + round(rng.uniform(-8, 8), 1),
            air_temperature_c=round(rng.uniform(5, 42), 1),
            relative_humidity_percent=round(rng.uniform(10, 98), 1),
            wind_speed_m_s=round(rng.choice([0.0, 0.3]) if rng.random() < 0.1 else rng.uniform(0.5, 9), 2),
            wind_height_m=10.0,
            vertical_temperature_difference_c=-1.0,
        )
        res = calculate(Input(**rec))
        if res.status != 0:
            continue
        cases.append({
            "place": name,
            "input": rec,
            "expected": {
                "wbgt": res.wbgt_c,
                "tg": res.globe_temperature_c,
                "tnw": res.natural_wet_bulb_c,
                "windSpeed2m": res.estimated_wind_speed_m_s,
            },
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "source": "lwbgt 1.2.1 (Argonne Liljegren WBGT v1.1 C code)",
        "generatedBy": "scripts/liljegren_reference.py",
        "cases": cases,
    }, indent=1), encoding="utf-8")
    print(f"{len(cases)} casos -> {OUT}")


if __name__ == "__main__":
    main()
