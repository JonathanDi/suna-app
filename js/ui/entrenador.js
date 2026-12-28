import * as D from '../datos.js';
import { hoyDia, lunesDe } from '../calculos.js';
import { cumplimiento } from '../plan.js';
import { calificar } from '../nota.js';
import { semaforo, propuesta } from '../entrenador.js';
import { recuperacion, descanso, cargaReciente } from '../estado.js';
import { deporte, GRUPOS } from '../deportes.js';
import { esc, fDia } from './base.js';

const COLOR = { verde: 'Green', amarillo: 'Yellow', rojo: 'Red' };
const senales = (acts, hoy) => ({ recuperacion: recuperacion(D.dormido(), hoy).valor ?? null, sueno: descanso(D.dormido(), hoy).valor ?? null, carga: cargaReciente(acts, hoy)?.cambio ?? null });

export function panelSemaforo(acts) {
  const hoy = hoyDia(); const s = senales(acts, hoy);
  const filas = cumplimiento(D.planeado(), acts).filter((p) => p.d === hoy && p.estado !== 'hecho');
  return filas.map((p) => { const x = semaforo(p, acts, s, hoy); return `<section class="bloque semaforo ${x.color}"><h2><i></i>${COLOR[x.color]}: ${esc(p.nombre)}</h2><p><b>${x.consejo}</b></p>${x.motivos.length ? `<p class="tenue">Because of ${x.motivos.join(', ')}.</p>` : ''}${x.falta?.length ? `<p class="tenue">Without last night’s ${x.falta.join(' and ')}.</p>` : ''}</section>`; }).join('');
}

const TITULO = { subir: 'Move up', repetir: 'Repeat last week', bajar: 'Ease off', igual: 'As planned' };

/** Llena `caja` con la propuesta: la semana que viene, o la que empieza hoy si es lunes. */
export async function ponerPropuesta(caja) {
  const acts = D.actividades(); const hoy = hoyDia(); const lunes = lunesDe(hoy) === hoy ? hoy : lunesDe(hoy) + 7;
  const filas = cumplimiento(D.planeado(), acts);
  const notas = new Map();
  for (const p of filas.filter((x) => x.actividad && x.d > hoy - 14)) {
    const a = acts.find((x) => x.id === p.actividad);
    notas.set(a.id, calificar(p, a, await D.serie(a).catch(() => null)).puntos);
  }
  const xs = propuesta(filas, acts, notas, senales(acts, hoy), lunes, hoy);
  if (!xs.length) return;
  caja.innerHTML = `<section class="bloque propuesta"><div class="cab"><h2>Week of ${fDia(lunes)}</h2><span class="tenue">Suggestion</span></div>
    ${xs.map((x) => `<article><h3>${GRUPOS[x.g] || deporte(x.g).nombre}: ${TITULO[x.accion]}</h3><p><b>${x.min === x.plan ? `${x.plan} min` : `${x.plan} → ${x.min} min`}</b></p>${x.razones.map((r) => `<p class="tenue">${esc(r)}</p>`).join('')}</article>`).join('')}
    <p class="tenue">Nothing changes on your watch. If you agree, edit it in the Coros app.</p></section>`;
}
