import * as D from '../datos.js';
import { diaDe, hoyDia } from '../calculos.js';
import { cumplimiento } from '../plan.js';
import { calificar, molestiaSemana, consejoMolestia } from '../nota.js';
import { deporte } from '../deportes.js';
import { esc } from './base.js';

const FALTA = {
  esfuerzo: 'Add how it felt (Edit, then Effort) to get a score.',
  pulso: 'The heart rate of this session is doubtful, so it is not scored.',
  serie: 'The heart rate detail isn’t available yet, so it is not scored.',
  objetivo: 'The plan has no heart rate or effort target to score against.',
  distinto: 'This was a different workout than the one planned that day, so it is not scored.',
};

export function panelNota(a, acts, serie) {
  const p = cumplimiento(D.planeado(), acts).find((x) => x.actividad === a.id);
  const n = calificar(p, a, serie);
  if (!n) return '';
  return `<section class="bloque nota-entreno"><h2>How you did against the plan</h2>
    ${n.puntos == null ? `<p>${FALTA[n.falta] || 'Not enough data to score.'}</p>` : `<p class="puntos">${n.puntos}<small> / 100</small></p>`}
    ${n.partes.map((x) => `<p>${x.nombre}: <b>${x.puntos}</b> <span class="tenue">${esc(x.dato)}</span></p>`).join('')}
    ${n.consejos.length ? `<h3>Next time</h3><ul>${n.consejos.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : n.puntos >= 85 ? '<p>On target. Nothing to correct.</p>' : ''}
    <p class="tenue">Planned: ${esc(p.nombre)}.${n.puntos == null ? '' : ' Duration counts 40% and intensity 60%, a rule of thumb.'}</p></section>`;
}

const conImpacto = (a) => ['correr', 'bici'].includes(deporte(a.deporte).grupo);
export function panelMolestia(a, acts) {
  if (!conImpacto(a) || (a.molestia == null && hoyDia() - diaDe(a) > 7)) return '';
  const peor = molestiaSemana(acts, diaDe(a));
  return `<section class="bloque molestia"><h2>Any pain?</h2><p class="tenue">0 is none, 10 is the worst.</p>
    <div class="once">${Array.from({ length: 11 }, (_, v) => `<button type="button" data-mol="${v}" aria-pressed="${a.molestia === v}">${v}</button>`).join('')}</div>
    ${peor == null ? '' : `<p>Worst that week: <b>${peor}/10</b>. ${consejoMolestia(peor)}</p>`}</section>`;
}
export function alTocarMolestia(cont, a) {
  cont.querySelector('.molestia')?.addEventListener('click', (e) => { const v = e.target.dataset.mol; if (v != null) D.editar(a.id, { molestia: Number(v) }); });
}
export function lineaMolestia(acts) {
  const peor = molestiaSemana(acts);
  return peor == null ? '' : `<p class="tenue">Pain this week: ${peor}/10. ${consejoMolestia(peor)}</p>`;
}
