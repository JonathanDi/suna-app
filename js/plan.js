// Plan contra lo hecho. Sin pantalla: se puede probar en Node.
import { diaDe, diaDesdeISO, hoyDia, lunesDe } from './calculos.js';
import { deporte } from './deportes.js';

const llano = (t = '') => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const grupoDe = (d) => (d === 'fuerza' ? 'fuerza' : deporte(d).grupo);

/**
 * Cada entrenamiento programado con su estado: 'hecho' (hay una actividad del mismo deporte ese día),
 * 'hoy', 'proximo' o 'sin' (pasó y no hay registro, que no es lo mismo que no haberlo hecho).
 * Una actividad solo cumple un entrenamiento.
 */
export function cumplimiento(plan, acts, hoy = hoyDia()) {
  const usadas = new Set(); const nombres = new Set(plan.map((p) => llano(p.nombre)));
  const filas = [...plan].sort((a, b) => a.dia.localeCompare(b.dia)).map((p) => ({ ...p, d: diaDesdeISO(p.dia) }));
  const libres = (p) => acts.filter((x) => !usadas.has(x.id) && !x.excluida && diaDe(x) === p.d && (grupoDe(p.deporte) === 'otro' || grupoDe(x.deporte) === grupoDe(p.deporte)));
  const par = new Map();
  const tomar = (p, a) => { if (a) { usadas.add(a.id); par.set(p, a); } };
  // Primero por nombre; lo que quede, por deporte y la duración más parecida
  for (const p of filas) tomar(p, libres(p).find((x) => llano(x.nombre) === llano(p.nombre)));
  const lejos = (p, x) => Math.abs((x.duracion || 0) - (p.min || 0) * 60);
  for (const p of filas) if (!par.has(p)) tomar(p, libres(p).sort((x, y) => lejos(p, x) - lejos(p, y))[0]);
  return filas.map((p) => {
    const a = par.get(p);
    // Se llama como otro entrenamiento del plan: cuenta como hecho, pero no se califica contra este
    const distinto = !!a && llano(a.nombre) !== llano(p.nombre) && nombres.has(llano(a.nombre));
    return { ...p, estado: a ? 'hecho' : p.d === hoy ? 'hoy' : p.d > hoy ? 'proximo' : 'sin', actividad: a?.id || null, distinto };
  });
}
/** De la semana (lunes a domingo): cuántos van hechos de los programados. */
export function semanaPlan(filas, hoy = hoyDia()) {
  const l = lunesDe(hoy); const s = filas.filter((p) => p.d >= l && p.d < l + 7);
  return { total: s.length, hechos: s.filter((p) => p.estado === 'hecho').length, minutos: s.reduce((t, p) => t + (p.min || 0), 0) };
}
