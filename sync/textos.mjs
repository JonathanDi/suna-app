// Convierte las respuestas de texto del servidor de Coros en datos. Separado de la red para poder probarlo.
import { VERSION_SERIE } from '../js/procesar.js';
import { desdeCoros, nombreBonito } from '../js/deportes.js';

const texto = (s) => { try { const j = JSON.parse(s); return typeof j === 'string' ? j : s; } catch { return s; } };
export const segundos = (s) => { const p = s.split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); };
const num = (t, re) => { const m = t.match(re); return m ? Number(m[1].replace(',', '')) : null; };

/** Lista de querySportRecords → resúmenes básicos. */
export function leerLista(crudo) {
  const t = texto(crudo);
  return t.split(/\n(?=\d+\. )/).slice(1).map((b) => {
    const id = b.match(/LabelId: (\d+) \| SportType: (\d+)/);
    const ini = num(b, /startTimestamp=(\d+)/);
    if (!id || !ini) return null;
    const dep = desdeCoros(id[2]);
    const dist = b.match(/Distance: ([\d.,]+) (km|m)\b/);
    const coor = b.match(/Start Coordinates: ([-\d.]+), ([-\d.]+)/);
    const original = b.match(/Location: (.*)/)?.[1]?.trim() || '';
    const a = {
      id: id[1], fuente: 'coros', tipoCoros: Number(id[2]), deporte: dep, nombre: nombreBonito(original, dep), inicio: ini, tz: -300,
      duracion: segundos(b.match(/Duration: ([\d:]+)/)?.[1] || '0'), total: (num(b, /endTimestamp=(\d+)/) || ini) - ini,
      distancia: dist ? Math.round(Number(dist[1].replace(',', '')) * (dist[2] === 'km' ? 1000 : 1)) : null,
      fcMedia: num(b, /Avg HR: (\d+)/), kcal: num(b, /Calories: ([\d,]+)/), punto: coor ? [Number(coor[1]), Number(coor[2])] : null,
    };
    const rt = b.match(/Average Pace: ([\d:]+)/)?.[1];
    if (rt && a.distancia && (dep === 'piscina' || dep === 'aguas')) a.activo = Math.round((segundos(rt) * a.distancia) / 100); // Coros da el ritmo sin descansos
    for (const k of Object.keys(a)) if (a[k] == null) delete a[k];
    return a;
  }).filter(Boolean);
}

/** queryActivitySummary → carga, efecto de entrenamiento y otros datos que el FIT no trae. */
export function leerResumen(crudo) {
  const t = texto(crudo);
  const o = {
    carga: num(t, /Training Load: ([\d,]+)/), te: num(t, /Aerobic TE: ([\d.]+)/), teAnaerobico: num(t, /Anaerobic TE: ([\d.]+)/),
    fcMedia: num(t, /Average Heart Rate: (\d+)/), pot: num(t, /Average Power: (\d+)/), enfoque: t.match(/Training Focus: (.+)/)?.[1]?.trim(),
  };
  // "Anaerobic TE" contiene "aerobic TE" solo en minúscula: el patrón con mayúscula no se confunde.
  o.enfoque = { 'VO2 Max': 'VO₂ max' }[o.enfoque] || o.enfoque;
  for (const k of Object.keys(o)) if (o[k] == null) delete o[k];
  return o;
}

/** queryHeartRateTimeSeries (un día) → Map(segundo Unix del minuto → pulso). */
export function leerPulso(crudo) {
  const t = texto(crudo); const out = new Map();
  let fecha = null; let desfase = -300;
  for (const linea of t.split('\n')) {
    const cab = linea.match(/(\d{4}-\d{2}-\d{2}).*?UTC([+-]\d{2}):?(\d{2})/);
    if (cab) { fecha = cab[1]; desfase = Number(cab[2]) * 60 + Math.sign(Number(cab[2]) || 1) * Number(cab[3]); continue; }
    const f = linea.match(/^(\d{2}):00 (.*)$/);
    if (!f || !fecha) continue;
    const base = Date.parse(`${fecha}T${f[1]}:00:00Z`) / 1000 - desfase * 60;
    f[2].trim().split(/\s+/).forEach((x, i) => {
      if (x === '-') return;
      const v = x.split('/').map((y) => Number(y.split('+')[0])).filter((y) => y > 0);
      if (v.length) out.set(base + i * 60, Math.round(v.reduce((a, b) => a + b, 0) / v.length));
    });
  }
  return out;
}

/** Une lo que dice la lista, el FIT y el resumen de Coros. El FIT manda en medidas; la lista, en nombre e identidad. */
export function unir(basico, fit, extra) {
  const { inicio, ...r } = fit;
  return { ...basico, ...r, deporte: basico.deporte, tipoCoros: basico.tipoCoros, inicio: basico.inicio, fcMedia: extra.fcMedia ?? basico.fcMedia ?? r.fcMedia, ...extra, detalle: VERSION_SERIE };
}

const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`;
const deporteDe = (n) => (/nataci|swim/i.test(n) ? 'piscina' : /trote|carrera|rodaje|correr|run/i.test(n) ? 'correr' : /bici|cicl|rodillo|bike/i.test(n) ? 'bici' : /fuerza|core|strength/i.test(n) ? 'fuerza' : 'otro');

/** queryTrainingSchedule → un renglón por entrenamiento programado. `plan` e `n` solo sirven para pedir el detalle. */
export function leerAgenda(crudo) {
  const t = texto(crudo); const out = []; let dia = null;
  for (const bloque of t.split(/\n\s*\n/)) {
    const lineas = bloque.trim().split('\n');
    if (/^\d{4}-\d{2}-\d{2}$/.test(lineas[0])) dia = lineas.shift();
    const n = bloque.match(/idInPlan: (\d+)/)?.[1];
    if (!dia || !n || !lineas.length) continue;
    const x = { dia, nombre: lineas[0].trim(), deporte: deporteDe(lineas[0]), n, plan: bloque.match(/Plan ID: (\d+)/)?.[1] || null };
    const min = bloque.match(/Estimated Time: ([\d:]+)/)?.[1]; if (min) x.min = Math.round(segundos(min) / 60);
    const km = num(bloque, /Distance: ([\d.]+) km/); if (km) x.km = km;
    const carga = num(bloque, /Load: ([\d,]+)/); if (carga) x.carga = carga;
    out.push(x);
  }
  return out;
}
const curso = (linea) => { try { return JSON.parse(linea.replace(/^Course JSON: /, '')); } catch { return null; } };
/** queryScheduledWorkoutDetails → la descripción (el drill del día). */
export const leerDescripcion = (crudo) => curso(texto(crudo).split('\n').find((l) => l.startsWith('Course JSON: ')) || '')?.courseDescription || '';
/** queryTrainingPlanDetails → Map("2026-12-26|Nombre" → descripción). */
export function leerDiasPlan(crudo) {
  const out = new Map(); let dia = null;
  for (const l of texto(crudo).split('\n')) {
    const d = l.match(/^Day \d+ - (\d{4}-\d{2}-\d{2})/); if (d) { dia = d[1]; continue; }
    if (!dia || !l.startsWith('Course JSON: ')) continue;
    const c = curso(l); if (c?.courseName) out.set(`${dia}|${c.courseName}`, c.courseDescription || '');
  }
  return out;
}

/** querySleepOverview → {día de despertar: noche principal}. Las siestas no cuentan: pueden ser después del entreno. */
export function leerSueno(crudo) {
  const out = {};
  for (const b of texto(crudo).split(/\n(?=\d{4}-\d{2}-\d{2}\n)/)) {
    const dia = b.match(/^(\d{4}-\d{2}-\d{2})\n/)?.[1];
    const d = b.match(/Main Sleep \(asleep\): (?:(\d+)h)? ?(?:(\d+) ?min)?/);
    const min = d ? Number(d[1] || 0) * 60 + Number(d[2] || 0) : 0;
    if (!dia || !min) continue;
    const v = b.match(/Main Sleep Window: \S+ (\d\d:\d\d) - \S+ (\d\d:\d\d)/);
    const x = { min, p: num(b, /Sleep Score: (\d+)/), prof: num(b, /Deep Sleep Ratio: (\d+)%/), rem: num(b, /REM Ratio: (\d+)%/), ini: v?.[1], fin: v?.[2] };
    for (const k of Object.keys(x)) if (x[k] == null) delete x[k];
    out[dia] = x;
  }
  return out;
}

/** querySleepHrv → {día de despertar: {hrv, lo, hi}}. Solo la valoración oficial de Coros; la serie cruda no se guarda. */
export function leerVfc(crudo) {
  const out = {}; const t = texto(crudo).split('Sleep HRV Time Series')[0];
  for (const b of t.split(/\n(?=\d{4}-\d{2}-\d{2}:)/)) {
    const dia = b.match(/^(\d{4}-\d{2}-\d{2}):/)?.[1]; const hrv = num(b, /HRV Avg: (\d+) ms/); const r = b.match(/Normal Range: (\d+) - (\d+) ms/);
    if (dia && hrv) out[dia] = { hrv, ...(r ? { lo: Number(r[1]), hi: Number(r[2]) } : {}) };
  }
  return out;
}

/** queryDailyHealthData (heartRate) → {día: {fcr}}: el pulso en reposo que mide Coros al dormir. */
export function leerReposo(crudo) {
  const out = {};
  for (const b of texto(crudo).split(/\n(?=--- \d{8} ---)/)) {
    const d = b.match(/^--- (\d{4})(\d\d)(\d\d) ---/); const fcr = num(b, /Test RHR: (\d+) bpm/);
    if (d && fcr) out[`${d[1]}-${d[2]}-${d[3]}`] = { fcr };
  }
  return out;
}
