// Limpieza de datos: única puerta entre lo que registró el reloj y todo lo que la app muestra o calcula.
// Nunca borra ni cambia el registro original: devuelve una copia con `limpieza: [{tipo, texto, estado}]`.
//   estado 'corregido' → se aplicó solo porque es seguro · 'revisar' → hay indicios, decides tú · 'aparte' → no entra en la analítica
// Orden de prioridad: lo que tú corriges a mano > corrección automática > reloj.
import { deporte } from './deportes.js';

const SIN_DISTANCIA = ['fuerza', 'cardio', 'padel', 'otro'];
const RITMO_IMPOSIBLE = { correr: 150, nadar: 80 };        // s/km y s/100 m: por debajo no es creíble en una sesión entera
const pl = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** @param {object} a registro crudo  @param {object} e lo que tú editaste (distancia, limpiar:false para volver al reloj) */
export function limpiarActividad(a, e = {}) {
  const r = { ...a }; const L = []; const g = deporte(a.deporte).grupo; const manual = e.distancia != null;
  if (a.alias && a.nombre) r.nombre = a.alias;
  if (a.piscina && a.ajuste && !manual) {
    const real = a.distancia + a.piscina * a.ajuste; const m = pl(Math.abs(a.ajuste), 'largo', 'largos');
    if (e.limpiar === false) L.push({ tipo: 'giros', estado: 'revisar', texto: `Dejaste los ${a.distancia} m del reloj, aunque ${a.ajuste > 0 ? 'parecen faltar' : 'parecen sobrar'} ${m}.` });
    else { r.distancia = real; r.distanciaReloj = a.distancia; L.push({ tipo: 'giros', estado: 'corregido', texto: a.ajuste > 0 ? `El reloj no vio ${pl(a.ajuste, 'giro', 'giros')}: ${a.distancia} → ${real} m.` : `El reloj contó ${m} de más: ${a.distancia} → ${real} m.` }); }
  }
  if (a.duda && !manual) L.push({ tipo: 'giros', estado: 'revisar', texto: `${pl(a.duda, 'largo dudoso', 'largos dudosos')}: puede ser un giro mal contado o un ejercicio de técnica.` });
  if (a.fechaReloj) L.push({ tipo: 'fecha', estado: 'corregido', texto: `Estaba en el ${a.fechaReloj}: la grabación quedó abierta varios días y se movió a la fecha en que terminó.` });
  if (a.gps) L.push({ tipo: 'gps', estado: 'corregido', texto: `Se descontaron ${a.gps} m de saltos imposibles del GPS.` });
  if (a.distancia && SIN_DISTANCIA.includes(a.deporte)) { delete r.distancia; L.push({ tipo: 'distancia', estado: 'corregido', texto: `Se quitó la distancia (${a.distancia} m): en ${deporte(a.deporte).nombre.toLowerCase()} no significa nada.` }); }
  if (a.fcMax > 215 || a.fcMedia > 205) { delete r.fcMax; if (a.fcMedia > 205) delete r.fcMedia; L.push({ tipo: 'pulso', estado: 'corregido', texto: 'Se descartó un pulso imposible.' }); }

  if (a.an?.peg >= 0.5) { r.pulsoDudoso = true; L.push({ tipo: 'pulso', estado: 'revisar', texto: `El pulso coincide con la cadencia el ${Math.round(a.an.peg * 100)} % del tiempo: el sensor pudo contar pasos. No cuenta para los análisis de pulso.` }); }

  const ritmo = r.distancia ? (g === 'nadar' ? 100 : 1000) * ((a.activo || a.duracion) / r.distancia) : null;
  if (!manual && ritmo && ritmo < (RITMO_IMPOSIBLE[g] || 0) && a.duracion > 120) { r.ritmoDudoso = true; L.push({ tipo: 'ritmo', estado: 'revisar', texto: `Ritmo poco creíble (${Math.floor(ritmo / 60)}:${String(Math.round(ritmo % 60)).padStart(2, '0')} por ${g === 'nadar' ? '100 m' : 'km'}): la distancia seguramente está mal. No cuenta para ritmos.` }); }
  if (a.duracion < 60 || (a.duracion < 120 && (a.distancia || 0) < 200)) { r.excluida = 'prueba'; L.push({ tipo: 'prueba', estado: 'aparte', texto: `Dura ${a.duracion} s: parece un inicio accidental o una prueba.` }); }
  const V = e.revisado ? L.filter((x) => x.estado !== 'revisar') : L; if (e.revisado) { delete r.ritmoDudoso; delete r.pulsoDudoso; }
  if (V.length) r.limpieza = V;
  return r;
}

/** Mismo deporte y horarios que se pisan más de la mitad: es la misma sesión grabada dos veces. Queda la de más detalle. */
export function sinDuplicados(todas) {
  const orden = [...todas].sort((a, b) => a.inicio - b.inicio); const fuera = new Set();
  const peso = (a) => (a.detalle ? 4 : 0) + (a.fuente === 'coros' ? 2 : 0) + (a.sinHora ? 0 : 1);
  for (let i = 0; i < orden.length; i++) for (let j = i + 1; j < orden.length; j++) {
    const a = orden[i]; const b = orden[j]; const finA = a.inicio + (a.total || a.duracion);
    if (b.inicio >= finA) break;
    if (a.sinHora || b.sinHora || deporte(a.deporte).grupo !== deporte(b.deporte).grupo) continue;
    const solape = Math.min(finA, b.inicio + (b.total || b.duracion)) - b.inicio;
    if (solape > 0.5 * Math.min(a.total || a.duracion, b.total || b.duracion)) fuera.add(peso(a) >= peso(b) ? b.id : a.id);
  }
  return fuera;
}

export function resumenLimpieza(acts, duplicadas = 0) {
  const c = { corregido: [], revisar: [], aparte: [] };
  for (const a of acts) for (const x of a.limpieza || []) c[x.estado].push({ a, ...x });
  const metros = acts.reduce((s, a) => s + (a.distanciaReloj != null && a.ajuste ? a.distancia - a.distanciaReloj : 0), 0);
  return { ...c, duplicadas, metros, detalle: acts.filter((a) => a.detalle).length, total: acts.length, conPulso: acts.filter((a) => a.fcMedia).length };
}
