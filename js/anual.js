// Resumen del año: solo cuentas, sin pantalla. Recibe la lista ya limpia de D.actividades().
import { deporte, GRUPOS } from './deportes.js';
import { METRICAS, sumar, delGrupo, diaDe, hoyDia, anioDe, fechaDe, lunesDe, racha, porSemana, records, sinAnalizar, diaDesdeISO } from './calculos.js';

/** El resumen existe solo en diciembre, según la hora del dispositivo. */
export const disponible = (fecha = new Date()) => fecha.getMonth() === 11;

export const MARATON = 42195;
const PRINCIPALES = ['nadar', 'correr', 'bici'];
const NOMBRE_OTRO = 'Other sports';

/** Reparto por tiempo (la fuerza no tiene distancia). Carrera junta calle, pista y banda; natación junta piscina y mar. */
function reparto(acts) {
  const m = new Map(); const total = sumar(acts, 'tiempo') || 1;
  for (const a of acts) {
    const d = deporte(a.deporte); const k = PRINCIPALES.includes(d.grupo) ? d.grupo : d.nombre === 'Other' ? 'otro' : a.deporte;
    if (!m.has(k)) m.set(k, { id: k, grupo: d.grupo, nombre: k === 'otro' ? NOMBRE_OTRO : GRUPOS[k] || d.nombre, tiempo: 0, distancia: 0, cantidad: 0 });
    const x = m.get(k); x.tiempo += a.duracion || 0; x.distancia += a.distancia || 0; x.cantidad++;
  }
  return [...m.values()].map((x) => ({ ...x, parte: x.tiempo / total })).sort((a, b) => b.tiempo - a.tiempo);
}

/** Lo que recorrí, dicho con una distancia exacta: maratones de 42,195 km o vueltas a una pista de 400 m. */
export function equivalencia(metros) {
  if (metros >= MARATON) { const n = Math.floor(metros / MARATON); return { tipo: 'maraton', n, resto: metros - n * MARATON }; }
  return metros >= 400 ? { tipo: 'pista', n: Math.floor(metros / 400), resto: metros % 400 } : null;
}

/** Sesiones cuya marca podría existir pero no se conoce: sin detalle de Coros o traídas de Strava solo con totales. */
const faltaDetalle = (acts, g) => delGrupo(acts, g).filter((a) => !a.detalle && !a.mejores && a.distancia && a.duracion && !['cinta', 'rodillo', 'aguas'].includes(a.deporte));

/**
 * Marcas de records(), que solo salen de las sesiones con detalle. Se quitan las que la propia lista desmiente:
 * si una sesión sin detalle fue, en promedio, más rápida que la marca en esa distancia, la marca es falsa.
 * Con más de la mitad de las sesiones sin detalle, la muestra es pequeña: solo quedan las de 5 km o más, porque en
 * tramos cortos el promedio de una sesión no alcanza a desmentir nada. En natación no aplica: ahí no hay marcas largas.
 */
export function marcasFiables(acts) {
  return PRINCIPALES.map((g) => {
    const sin = faltaDetalle(acts, g);
    const marcas = records(acts, g).filter((r) => !sin.some((a) => a.distancia >= r.metros && (a.duracion / a.distancia) * r.metros < r.marcas[0].t))
      .map((r) => ({ nombre: r.nombre, metros: r.metros, t: r.marcas[0].t, dia: r.marcas[0].dia, id: r.marcas[0].id }));
    return { grupo: g, nombre: GRUPOS[g], marcas, provisional: sin.length > 0 || sinAnalizar(acts, g) > 0, sinDetalle: sin.length, sesiones: delGrupo(acts, g).length };
  }).map((x) => (x.sinDetalle <= x.sesiones / 2 ? x : { ...x, marcas: x.marcas.filter((m) => m.metros >= 5000) })).filter((x) => x.marcas.length);
}

/** Franja del día, nunca la hora: mañana hasta las 12, tarde hasta las 18, noche después. */
const franja = (a) => { const h = Math.floor((((a.inicio + (a.tz ?? -300) * 60) % 86400) + 86400) % 86400 / 3600); return h < 12 ? 'mañana' : h < 18 ? 'tarde' : 'noche'; };

export const REGLAS = { sesionesDeporte: 5, dominio: 0.7, franja: 0.5, constancia: 0.9, conHora: 0.75 };
/** Perfil con reglas fijas y a la vista: qué deportes repito, a qué hora entreno y cuántas semanas fallo. */
export function perfil(acts, deportes, semanasActivas, semanas) {
  const R = REGLAS; const fr = { mañana: 0, tarde: 0, noche: 0 };
  const conHora = acts.filter((a) => !a.sinHora); for (const a of conHora) fr[franja(a)]++;      // las de Strava traen una hora ficticia
  const [cual, veces] = Object.entries(fr).sort((a, b) => b[1] - a[1])[0]; const parteFranja = conHora.length ? veces / conHora.length : 0;
  const frecuentes = deportes.filter((d) => d.cantidad >= R.sesionesDeporte); const primero = deportes[0];
  const tri = PRINCIPALES.every((g) => frecuentes.some((d) => d.id === g));
  const solo = primero.parte >= R.dominio;
  const base = tri ? 'Triathlete' : solo && PRINCIPALES.includes(primero.id) ? { nadar: 'Swimmer', correr: 'Runner', bici: 'Cyclist' }[primero.id] : frecuentes.length >= 3 ? 'All-rounder' : solo ? `${primero.nombre} devotee` : 'Mixed athlete';
  const parteSemanas = semanasActivas / semanas; const constante = parteSemanas >= R.constancia;
  const horaFiable = conHora.length >= acts.length * R.conHora;      // con pocas horas conocidas, decir "de mañana" sería adivinar
  const cuando = horaFiable ? (parteFranja >= R.franja ? { mañana: 'in the morning', tarde: 'in the afternoon', noche: 'at night' }[cual] : 'around the clock') : constante ? 'every week' : '';
  return {
    titulo: `${base} ${cuando}`.trim(), conHora: conHora.length, base, cuando, constante, horaFiable, franja: cual, parteFranja, franjas: fr, frecuentes, semanasActivas, semanas, parteSemanas,
    motivo: tri ? 'tri' : solo ? 'dominio' : frecuentes.length >= 3 ? 'variedad' : 'mixto',
  };
}

/** Con ritmo dudoso la distancia no es fiable: cuenta el tiempo, pero ni sus metros ni sus marcas. */
const fiable = (a) => { if (!a.ritmoDudoso) return a; const { distancia, mejores, ...r } = a; return r; };

/**
 * Datos de todas las tarjetas. `parcial` = {desde} cuando el registro arranca después del 31 de enero:
 * en ese caso nada se puede presentar como si fuera el año completo.
 */
export function resumenAnual(todas, anio, hoy = hoyDia()) {
  const ini = diaDesdeISO(`${anio}-01-01`); const fin = diaDesdeISO(`${anio}-12-31`); const hasta = Math.min(hoy, fin);
  const acts = todas.filter((a) => !a.excluida && anioDe(diaDe(a)) === anio && diaDe(a) <= hasta).map(fiable).sort((a, b) => a.inicio - b.inicio);
  if (!acts.length) return { anio, vacio: true };
  const primero = diaDe(acts[0]); const parcial = primero > diaDesdeISO(`${anio}-01-31`) ? { desde: primero } : null;
  const desde = parcial ? primero : ini;

  const porDia = new Map(); for (const a of acts) porDia.set(diaDe(a), (porDia.get(diaDe(a)) || 0) + (a.duracion || 0));
  const dias = []; for (let d = ini; d <= fin; d++) dias.push({ dia: d, tiempo: porDia.get(d) || 0, estado: d < desde ? 'sin' : d > hasta ? 'futuro' : porDia.has(d) ? 'activo' : 'descanso' });
  const semanaTipo = Array.from({ length: 7 }, () => ({ activos: 0, total: 0 }));       // lunes a domingo
  for (const d of dias) if (d.estado === 'activo' || d.estado === 'descanso') { const x = semanaTipo[(d.dia + 3) % 7]; x.total++; if (d.estado === 'activo') x.activos++; }

  const masActivos = Math.max(...semanaTipo.map((x) => x.activos)); const diasFuertes = semanaTipo.flatMap((x, i) => (x.activos === masActivos ? [i] : []));   // puede haber empate

  const nSem = (lunesDe(hasta) - lunesDe(desde)) / 7 + 1; const semanas = porSemana(acts, nSem, 'tiempo', hasta);
  const mejor = semanas.reduce((m, s) => (s.total > m.total ? s : m)); const enMejor = acts.filter((a) => lunesDe(diaDe(a)) === mejor.lunes);
  const ra = racha(acts, hasta);

  const deportes = reparto(acts); const distancia = sumar(acts, 'distancia'); const tiempo = sumar(acts, 'tiempo');
  const larga = acts.reduce((m, a) => ((a.duracion || 0) > (m.duracion || 0) ? a : m));
  const carga = METRICAS.carga.de; const conCarga = acts.filter((a) => carga(a) > 0 && !a.pulsoDudoso);
  const dura = conCarga.length ? conCarga.reduce((m, a) => (carga(a) > carga(m) ? a : m)) : null;
  // Solo deporte y fecha: los nombres de Coros traen la ciudad
  const ficha = (a) => ({ id: a.id, deporte: deporte(a.deporte).nombre, grupo: deporte(a.deporte).grupo, dep: a.deporte, dia: diaDe(a), duracion: a.duracion, distancia: a.distancia || 0, fcMedia: a.fcMedia || null, carga: carga(a), estimada: a.carga == null });
  const activas = semanas.filter((s) => s.cantidad).length;

  return {
    anio, vacio: false, parcial, desde, hasta, completo: hasta === fin,
    cantidad: acts.length, tiempo, distancia, diasActivos: porDia.size, diasPosibles: hasta - desde + 1,
    minutosPorSesion: Math.floor(tiempo / acts.length / 60), deportes,
    distancias: ['correr', 'nadar', 'bici', 'otros'].map((g) => ({ grupo: g, metros: sumar(delGrupo(acts, g), 'distancia') })).filter((x) => x.metros >= 100),
    equivalencia: equivalencia(distancia), dias, semanaTipo, diasFuertes,
    semanas, semanasActivas: activas, racha: { mejor: ra.mejor, actual: ra.semanas, viva: ra.semanas > 0 && ra.semanas === ra.mejor, todas: activas === nSem },
    mejorSemana: { lunes: mejor.lunes, tiempo: mejor.total, distancia: sumar(enMejor, 'distancia'), cantidad: enMejor.length, dias: new Set(enMejor.map(diaDe)).size },
    larga: ficha(larga), dura: dura && ficha(dura), marcas: marcasFiables(acts), sinPulso: acts.length - conCarga.length,
    sinDetalle: PRINCIPALES.map((g) => ({ nombre: GRUPOS[g], n: faltaDetalle(acts, g).length })).filter((x) => x.n), perfil: perfil(acts, deportes, activas, nSem),
    mesInicial: fechaDe(desde).getUTCMonth(), mesFinal: fechaDe(hasta).getUTCMonth(),
  };
}
