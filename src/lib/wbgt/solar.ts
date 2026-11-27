// Posición del sol: coseno del ángulo cenital y distancia Tierra–Sol.
//
// Algoritmo de Michalsky (1988), basado en el Astronomical Almanac, que es el
// que usa la rutina de posición solar del código original de Liljegren. Se usa
// el mismo para que los resultados coincidan con la referencia, sobre todo con
// el sol cerca del horizonte, donde pequeñas diferencias pesan mucho.
//
// Michalsky, J. J. (1988). The Astronomical Almanac's algorithm for approximate
// solar position (1950–2050). Solar Energy, 40(3), 227–235.

const DEG = Math.PI / 180;

interface SunPosition {
  /** Coseno del ángulo cenital, con corrección por refracción. */
  cosZenith: number;
  /** Distancia Tierra–Sol en unidades astronómicas. */
  distanceAU: number;
}

function sunPosition(date: Date, latitude: number, longitude: number): SunPosition {
  const year = date.getUTCFullYear();
  const startOfYear = Date.UTC(year, 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86_400_000) + 1;
  const hourUtc = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;

  // Día juliano y días transcurridos desde J2000.0
  const delta = year - 1949;
  const leap = Math.floor(delta / 4);
  const julianDay = 2432916.5 + delta * 365 + leap + dayOfYear + hourUtc / 24;
  const elapsed = julianDay - 2451545.0;

  // Coordenadas eclípticas (grados)
  const meanLong = (((280.46 + 0.9856474 * elapsed) % 360) + 360) % 360;
  const meanAnom = (((357.528 + 0.9856003 * elapsed) % 360) + 360) % 360;
  const eclLong =
    (((meanLong + 1.915 * Math.sin(meanAnom * DEG) + 0.02 * Math.sin(2 * meanAnom * DEG)) % 360) + 360) % 360;
  const obliquity = 23.439 - 0.0000004 * elapsed;

  // Ascensión recta y declinación (rad)
  let rightAsc = Math.atan2(Math.cos(obliquity * DEG) * Math.sin(eclLong * DEG), Math.cos(eclLong * DEG));
  if (rightAsc < 0) rightAsc += 2 * Math.PI;
  const declination = Math.asin(Math.sin(obliquity * DEG) * Math.sin(eclLong * DEG));

  // Tiempo sidéreo y ángulo horario
  const gmst = (((6.697375 + 0.0657098242 * elapsed + hourUtc) % 24) + 24) % 24;
  const lmst = (((gmst + longitude / 15) % 24) + 24) % 24;
  let hourAngle = lmst * 15 * DEG - rightAsc;
  if (hourAngle < -Math.PI) hourAngle += 2 * Math.PI;
  else if (hourAngle > Math.PI) hourAngle -= 2 * Math.PI;

  const lat = latitude * DEG;
  const sinElev =
    Math.sin(declination) * Math.sin(lat) +
    Math.cos(declination) * Math.cos(lat) * Math.cos(hourAngle);
  const elevDeg = Math.asin(Math.min(1, Math.max(-1, sinElev))) / DEG;

  // Corrección por refracción atmosférica
  const refraction =
    elevDeg > -0.56
      ? (3.51561 * (0.1594 + 0.0196 * elevDeg + 0.00002 * elevDeg * elevDeg)) /
        (1 + 0.505 * elevDeg + 0.0845 * elevDeg * elevDeg)
      : 0.56;
  const apparentElev = Math.min(elevDeg + refraction, 90);

  const distanceAU =
    1.00014 - 0.01671 * Math.cos(meanAnom * DEG) - 0.00014 * Math.cos(2 * meanAnom * DEG);

  return { cosZenith: Math.sin(apparentElev * DEG), distanceAU };
}

/**
 * Coseno del ángulo cenital solar para un instante y lugar (con refracción).
 * > 0 de día, ≤ 0 de noche.
 */
export function cosSolarZenith(date: Date, latitude: number, longitude: number): number {
  return sunPosition(date, latitude, longitude).cosZenith;
}

/** Factor de corrección por distancia Tierra–Sol, (1 UA / r)². */
export function earthSunDistanceFactor(date: Date): number {
  // La distancia no depende del lugar.
  const r = sunPosition(date, 0, 0).distanceAU;
  return 1 / (r * r);
}
