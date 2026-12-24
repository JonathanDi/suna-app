// Vuelve a calcular el detalle desde los FIT ya guardados cuando cambia VERSION_SERIE (no gasta cupo de Coros).
//   DATOS=../suna-data node sync/reprocesar.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { leerFit } from '../js/fit.js';
import { procesarFit, VERSION_SERIE } from '../js/procesar.js';

const DERIVADOS = ['mejores', 'piscina', 'activo', 'swolf', 'dobles', 'falsos', 'ajuste', 'duda', 'brz', 'an', 'tira', 'gps', 'linea', 'pot'];

/** Recalcula una actividad desde su FIT guardado con el pulso dado (clave: segundos Unix del minuto). */
export function rehacer(a, fit, ser, pulso) {
  const { resumen, serie } = procesarFit(leerFit(fs.readFileSync(fit)), pulso);
  for (const k of DERIVADOS) { if (resumen[k] == null) delete a[k]; else a[k] = resumen[k]; }
  if (resumen.gps) a.distancia = resumen.distancia;
  a.detalle = VERSION_SERIE; fs.writeFileSync(ser, JSON.stringify(serie));
}

export function reprocesar(items, carpeta) {
  let n = 0;
  for (const a of items) {
    const fit = path.join(carpeta, 'originales', `${a.id}.fit`); const ser = path.join(carpeta, 'series', `${a.id}.json`);
    if (!a.detalle || a.detalle >= VERSION_SERIE || !fs.existsSync(fit) || !fs.existsSync(ser)) continue;
    // En piscina el pulso no viene en el FIT: se conserva el que ya se había traído de Coros
    const v = JSON.parse(fs.readFileSync(ser, 'utf8')); const pulso = new Map();
    v.t.forEach((t, i) => { if (v.fc?.[i]) pulso.set(Math.floor((a.inicio + t) / 60) * 60, v.fc[i]); });
    rehacer(a, fit, ser, pulso); n++;
  }
  return n;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const d = process.env.DATOS || '.'; const p = path.join(d, 'actividades.json'); const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
  const n = reprocesar(doc.items, d); if (n) fs.writeFileSync(p, JSON.stringify(doc)); console.log(`Reprocesadas: ${n}`);
}
