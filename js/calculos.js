// Cálculos puros sobre la lista de actividades (racha, totales, objetivos, forma, récords, equipo).
import { deporte } from './deportes.js';
import { ESFUERZOS } from './procesar.js';

const DIA = 86400;
/** Día local de la actividad como número de días desde 1970 (evita problemas de zona horaria). */
export const diaDe = (a) => Math.floor((a.inicio + (a.tz ?? -300) * 60) / DIA);
export const hoyDia = (ahora = new Date()) => Math.floor((ahora.getTime() / 1000 - ahora.getTimezoneOffset() * 60) / DIA);
/** Lunes de la semana de ese día (1-ene-1970 fue jueves). */
export const lunesDe = (dia) => dia - ((dia + 3) % 7);
export const fechaDe = (dia) => new Date(dia * DIA * 1000);               // leer siempre con getUTC* / timeZone UTC
export const mesDe = (dia) => fechaDe(dia).toISOString().slice(0, 7);
export const anioDe = (dia) => fechaDe(dia).getUTCFullYear();
export const diaDesdeISO = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 1000 / DIA);

/**
 * Racha semanal con las reglas de Strava: semanas de lunes a domingo con al menos una actividad de 60 s o más.
 * La semana en curso no rompe la racha mientras no termine.
 */
export function racha(acts, hoy = hoyDia()) {
  const semanas = new Set(acts.filter((a) => (a.total ?? a.duracion) >= 60 || a.duracion >= 60).map((a) => lunesDe(diaDe(a))));
  const actual = lunesDe(hoy);
  const estaSemana = semanas.has(actual);
  let n = 0;
  for (let s = estaSemana ? actual : actual - 7; semanas.has(s); s -= 7) n++;
  let mejor = 0; let corrida = 0; let previa = null;
  for (const s of [...semanas].sort((a, b) => a - b)) { corrida = previa === s - 7 ? corrida + 1 : 1; mejor = Math.max(mejor, corrida); previa = s; }
  const inicio = n ? (estaSemana ? actual : actual - 7) - 7 * (n - 1) : null;
  const actividades = n ? acts.filter((a) => diaDe(a) >= inicio).length : 0;
  return { semanas: n, estaSemana, mejor, inicio, actividades, diasRestantes: actual + 6 - hoy };
}

export const METRICAS = {
  distancia: { nombre: 'Distance', de: (a) => a.distancia || 0 },
  tiempo: { nombre: 'Time', de: (a) => a.duracion || 0 },
  cantidad: { nombre: 'Activities', de: () => 1 },
  subida: { nombre: 'Elevation', de: (a) => a.subida || 0 },
  carga: { nombre: 'Load', de: (a) => a.carga ?? cargaEstimada(a) ?? 0 },
};
export const sumar = (acts, metrica) => acts.reduce((s, a) => s + METRICAS[metrica].de(a), 0);
export const delGrupo = (acts, g) => (!g || g === 'todos' ? acts : acts.filter((a) => deporte(a.deporte).grupo === g));

export function rangoPeriodo(periodo, dia = hoyDia()) {
  if (periodo === 'semana') { const l = lunesDe(dia); return [l, l + 6]; }
  const f = fechaDe(dia); const y = f.getUTCFullYear(); const m = f.getUTCMonth();
  if (periodo === 'mes') return [Date.UTC(y, m, 1) / 1000 / DIA, Date.UTC(y, m + 1, 1) / 1000 / DIA - 1];
  return [Date.UTC(y, 0, 1) / 1000 / DIA, Date.UTC(y + 1, 0, 1) / 1000 / DIA - 1];
}
export function avanceObjetivo(o, acts, dia = hoyDia()) {
  const [a, b] = rangoPeriodo(o.periodo, dia);
  const valor = sumar(delGrupo(acts, o.grupo).filter((x) => diaDe(x) >= a && diaDe(x) <= b), o.metrica);
  const esperado = (o.meta * (Math.min(dia, b) - a + 1)) / (b - a + 1);
  return { valor, meta: o.meta, fraccion: o.meta ? valor / o.meta : 0, esperado, dias: b - dia };
}

/** Totales por semana (las últimas n, la actual al final), separados por grupo de deporte. */
export function porSemana(acts, n, metrica, hoy = hoyDia()) {
  const ult = lunesDe(hoy);
  const filas = Array.from({ length: n }, (_, i) => ({ lunes: ult - 7 * (n - 1 - i), nadar: 0, correr: 0, bici: 0, otros: 0, total: 0, cantidad: 0 }));
  for (const a of acts) {
    const i = n - 1 - (ult - lunesDe(diaDe(a))) / 7;
    if (i < 0 || i >= n) continue;
    const v = METRICAS[metrica].de(a);
    filas[i][deporte(a.deporte).grupo] += v; filas[i].total += v; filas[i].cantidad++;
  }
  return filas;
}

/** Primer día del mes que está `k` meses después (o antes) del mes de `dia`. */
export function primerDiaMes(dia, k = 0) { const f = fechaDe(dia); return Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + k, 1) / 1000 / DIA; }

/**
 * La carga de esta semana frente a la tuya: promedio de las 4 semanas completas anteriores.
 * "Habitual" = 75–125 % de ese promedio (los mismos límites que Effort). Como la semana está en curso,
 * el veredicto compara con lo que llevabas en esas semanas hasta este mismo día.
 * Una semana con entrenos sin carga (sin pulso) no sirve de referencia: se vería más suave de lo que fue.
 */
export function semanaCarga(acts, hoy = hoyDia()) {
  const l = lunesDe(hoy); const validas = acts.filter((a) => !a.excluida && diaDe(a) <= hoy); const de = (a) => a.carga ?? cargaEstimada(a);
  const mias = validas.filter((a) => diaDe(a) >= l); const carga = mias.reduce((s, a) => s + (de(a) || 0), 0);
  const estimada = mias.some((a) => a.carga == null && de(a) != null); const sinDato = mias.filter((a) => de(a) == null).length;   // para avisarlo en pantalla
  const primero = validas.reduce((m, a) => Math.min(m, diaDe(a)), Infinity);
  const refs = [1, 2, 3, 4].map((k) => l - 7 * k).filter((s) => s >= lunesDe(primero)).map((s) => validas.filter((a) => lunesDe(diaDe(a)) === s)).filter((xs) => xs.every((a) => de(a) != null));
  const media = (f) => refs.reduce((t, xs) => t + xs.filter(f).reduce((s, a) => s + de(a), 0), 0) / refs.length;
  const habitual = refs.length >= 3 ? Math.round(media(() => true)) : 0;
  if (!habitual) return { carga, habitual: null, estimada, sinDato };
  const aHoy = Math.round(media((a) => diaDe(a) - lunesDe(diaDe(a)) <= hoy - l));
  const desde = Math.round(habitual * 0.75); const hasta = Math.round(habitual * 1.25);
  let nivel;
  if (carga > hasta) nivel = 'alta';
  else if (hoy - l === 6) nivel = carga < desde ? 'baja' : 'normal';
  else if (aHoy < habitual * 0.15 && carga <= aHoy * 1.25) nivel = 'empieza';
  else nivel = carga > aHoy * 1.25 ? 'adelante' : carga < aHoy * 0.75 ? 'atras' : carga >= desde ? 'normal' : 'ritmo';
  return { carga, habitual, aHoy, desde, hasta, nivel, semanas: refs.length, estimada, sinDato };
}

/** Acumulado del año, día a día: [[díaDelAño, total]…]. */
export function acumulado(acts, anio, metrica, hoy = hoyDia()) {
  const ini = Date.UTC(anio, 0, 1) / 1000 / DIA; const fin = Math.min(hoy, Date.UTC(anio + 1, 0, 1) / 1000 / DIA - 1);
  const dias = new Map();
  for (const a of acts) { const d = diaDe(a); if (d >= ini && d <= fin) dias.set(d, (dias.get(d) || 0) + METRICAS[metrica].de(a)); }
  let s = 0; const out = [];
  for (let d = ini; d <= fin; d++) { s += dias.get(d) || 0; out.push([d - ini, s]); }
  return out;
}

/** Carga estimada cuando Coros no la da (ajustada con sesiones reales de Jonathan; aproximada). */
export const cargaEstimada = (a) => (a.fcMedia && a.duracion ? Math.round((a.duracion / 60) * 0.00444 * Math.max(0, a.fcMedia - 85) ** 1.48) : null);

/** Condición (42 días), fatiga (7 días) y forma = condición − fatiga. */
export function forma(acts, hoy = hoyDia()) {
  const con = acts.filter((a) => (a.carga ?? cargaEstimada(a)) != null);
  if (!con.length) return [];
  const cargas = new Map();
  for (const a of con) cargas.set(diaDe(a), (cargas.get(diaDe(a)) || 0) + (a.carga ?? cargaEstimada(a)));
  let c = 0; let f = 0; const out = [];
  for (let d = Math.min(...cargas.keys()); d <= hoy; d++) {
    const w = cargas.get(d) || 0;
    c += (w - c) / 42; f += (w - f) / 7;
    out.push({ dia: d, carga: w, condicion: c, fatiga: f, forma: c - f });
  }
  return out;
}

/** Mejores marcas por grupo: [{nombre, marcas:[{t, id, dia}] (máx. 3)}]. */
export function records(todas, grupo) {
  const acts = delGrupo(todas, grupo);      // '5 km' existe en carrera y en bici: nunca mezclarlos
  return (ESFUERZOS[grupo] || []).map(([nombre, metros]) => ({
    nombre, metros,
    marcas: acts.filter((a) => !a.excluida && a.mejores?.[nombre] && a.mejores[nombre] <= a.duracion * 1.02)   // más que el tiempo en movimiento = incluía una pausa
     .map((a) => ({ t: a.mejores[nombre], id: a.id, dia: diaDe(a) })).sort((x, y) => x.t - y.t).slice(0, 3),
  })).filter((r) => r.marcas.length);
}
/** Sesiones del deporte que aún esperan su detalle de Coros (y por eso pueden cambiar las marcas). */
export const sinAnalizar = (acts, grupo, antesDe = Infinity) => delGrupo(acts, grupo).filter((a) => a.fuente === 'coros' && !a.detalle && a.distancia && a.deporte !== 'aguas' && (a.intentos || 0) < 4 && a.inicio < antesDe).length;

/**
 * Sesión anterior comparable: mismo deporte (carrera, piscina o bici), 10 min o más y distancia parecida (±10 %).
 * Prefiere la que se llama igual. Dos entrenos con nombre propio distinto ("resistencia" y "recuperación") no se comparan.
 */
const generico = (a) => /^[^\d(]*?( (en|in) .+)?$/.test(a.nombre) && a.nombre.replace(/ (en|in) .+$/, '').trim().split(' ').length === 1;
const comparable = (a) => ['correr', 'piscina', 'bici'].includes(a.deporte) && a.distancia && a.duracion >= 600 && !(a.deporte === 'correr' && a.duracion / (a.distancia / 1000) > 540);
export function parecida(a, acts) {
  if (!comparable(a)) return null;
  const xs = acts.filter((b) => b.deporte === a.deporte && b.inicio < a.inicio && comparable(b) && Math.abs(b.distancia / a.distancia - 1) <= 0.1).sort((x, y) => y.inicio - x.inicio);
  return xs.find((b) => b.nombre === a.nombre) || (generico(a) && xs.find(generico)) || null;
}

/** Puesto (1–3) que ocupó cada esfuerzo entre todas las actividades HASTA esa fecha. */
export function logros(a, acts) {
  const out = [];
  if (sinAnalizar(acts, deporte(a.deporte).grupo, a.inicio)) return out;   // con sesiones previas sin analizar, "mejor marca" podría ser falso
  for (const [nombre, t] of Object.entries(a.mejores || {})) {
    const previos = acts.filter((b) => b.id !== a.id && b.inicio < a.inicio && deporte(b.deporte).grupo === deporte(a.deporte).grupo && b.mejores?.[nombre]);
    const puesto = previos.filter((b) => b.mejores[nombre] <= t).length + 1;
    if (puesto <= 3 && previos.length >= 5) out.push({ nombre, t, puesto });
  }
  return out;
}

/** Tiempo para calcular el ritmo: en natación, solo nadando (sin descansos), igual que Coros. */
export const tiempoRitmo = (a) => a.activo || a.duracion;

/** Equipo que corresponde a una actividad: el elegido a mano o el predeterminado de su deporte desde esa fecha. */
export function equipoDe(a, equipos) {
  if (a.equipo !== undefined) return equipos.find((e) => e.id === a.equipo) || null;
  const g = deporte(a.deporte).grupo; const d = diaDe(a);
  return equipos.filter((e) => e.predeterminado && e.grupo === g && (!e.desde || diaDesdeISO(e.desde) <= d) && !(e.retirado && diaDesdeISO(e.retirado) < d))
    .sort((x, y) => String(y.desde || '').localeCompare(String(x.desde || '')))[0] || null;
}
export const usoEquipo = (e, acts, equipos) => {
  const suyas = acts.filter((a) => equipoDe(a, equipos)?.id === e.id);
  return { metros: (e.kmPrevios || 0) * 1000 + sumar(suyas, 'distancia'), cantidad: suyas.length };
};

/** Segundos en cada una de las 5 zonas. limites = inicio de Z2, Z3, Z4 y Z5. */
export function zonas(serie, limites) {
  const z = [0, 0, 0, 0, 0]; const m = serie.m || serie.t;
  for (let i = 1; i < m.length; i++) if (serie.fc?.[i]) z[limites.filter((l) => serie.fc[i] >= l).length] += m[i] - m[i - 1];
  return z;
}

/** Fusión por registro: gana el `u` (milisegundos) más reciente. Devuelve {out, cambioA, cambioB}. */
export function fusionar(a = {}, b = {}) {
  const out = {}; let cambioA = false; let cambioB = false;
  for (const col of new Set([...Object.keys(a), ...Object.keys(b)])) {
    out[col] = {};
    for (const id of new Set([...Object.keys(a[col] || {}), ...Object.keys(b[col] || {})])) {
      const x = a[col]?.[id]; const y = b[col]?.[id];
      const ganaB = !x || (y && ((y.u || 0) > (x.u || 0) || ((y.u || 0) === (x.u || 0) && JSON.stringify(y) > JSON.stringify(x))));
      out[col][id] = ganaB ? y : x;
      if (ganaB) cambioA = true;
      else if (!y || JSON.stringify(y) !== JSON.stringify(x)) cambioB = true;
    }
  }
  return { out, cambioA, cambioB };
}
