// Imprime en JSON la geometría del logo (src/lib/sunGeometry.ts) para que
// scripts/make_icons.py dibuje los íconos con exactamente el mismo sol.
// Node 24 ejecuta TypeScript directamente: `node scripts/logo-geometry.mts`.
import { sunShapes } from "../src/lib/sunGeometry.ts";

process.stdout.write(JSON.stringify(sunShapes()));
