// Plan contra lo hecho. Sin pantalla: se puede probar en Node.
import { diaDe, diaDesdeISO, hoyDia, lunesDe } from './calculos.js';
import { deporte } from './deportes.js';

const grupoDe = (d) => (d === 'fuerza' ? 'fuerza' : deporte(d).grupo);

/**
 * Cada entrenamiento programado con su estado: 'hecho' (hay una actividad del mismo deporte ese día),
 * 'hoy', 'proximo' o 'sin' (pasó y no hay registro, que no es lo mismo que no haberlo hecho).
 * Una actividad solo cumple un entrenamiento.
 */
export function cumplimiento(plan, acts, hoy = hoyDia()) {
  const usadas = new Set();
  return [...plan].sort((a, b) => a.dia.localeCompare(b.dia)).map((p) => {
    const d = diaDesdeISO(p.dia); const g = grupoDe(p.deporte);
    const a = acts.find((x) => !usadas.has(x.id) && !x.excluida && diaDe(x) === d && (g === 'otro' || grupoDe(x.deporte) === g));
    if (a) usadas.add(a.id);
    return { ...p, d, estado: a ? 'hecho' : d === hoy ? 'hoy' : d > hoy ? 'proximo' : 'sin', actividad: a?.id || null };
  });
}
/** De la semana (lunes a domingo): cuántos van hechos de los programados. */
export function semanaPlan(filas, hoy = hoyDia()) {
  const l = lunesDe(hoy); const s = filas.filter((p) => p.d >= l && p.d < l + 7);
  return { total: s.length, hechos: s.filter((p) => p.estado === 'hecho').length, minutos: s.reduce((t, p) => t + (p.min || 0), 0) };
}
