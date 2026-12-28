import * as D from '../datos.js';
import { diaDe, hoyDia } from '../calculos.js';
import { cumplimiento } from '../plan.js';
import { calificar, molestiaSemana, consejoMolestia, porAmanecer } from '../nota.js';
import { mapaCuerpo, ZONAS, TIPOS } from './cuerpo.js';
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

const escala = (attr, valor) => `<div class="once">${Array.from({ length: 11 }, (_, v) => `<button type="button" data-${attr}="${v}" aria-pressed="${valor === v}">${v}</button>`).join('')}</div>`;

export function panelMolestia(a, acts) {
  if (a.molestia == null && hoyDia() - diaDe(a) > 7) return '';
  const peor = molestiaSemana(acts, diaDe(a));
  return `<section class="bloque molestia"><h2>Any pain?</h2><p class="tenue">0 is none, 10 is the worst.</p>
    ${escala('mol', a.molestia)}
    ${a.molestia > 0 ? `<h3>Where?</h3>${mapaCuerpo(a.zona)}<p class="tenue">${a.zona ? ZONAS[a.zona]?.[0] : 'Tap the spot.'}</p>
      <div class="tipos">${Object.entries(TIPOS).map(([k, t]) => `<button type="button" data-tipo="${k}" aria-pressed="${a.tipo === k}">${t}</button>`).join('')}</div>` : ''}
    ${a.manana == null ? '' : `<p>Next morning: <b>${a.manana}/10</b></p>`}
    ${peor == null ? '' : `<p>Worst that week: <b>${peor}/10</b>. ${consejoMolestia(peor)}</p>`}</section>`;
}
export function alTocarMolestia(cont, a) {
  const caja = cont.querySelector('.molestia'); if (!caja) return;
  const tocar = (e) => {
    const { mol, zona, tipo } = e.target.dataset;
    if (mol != null) D.editar(a.id, { molestia: Number(mol) });
    else if (zona) D.editar(a.id, { zona });
    else if (tipo) D.editar(a.id, { tipo });
  };
  caja.addEventListener('click', tocar);
  caja.addEventListener('keydown', (e) => { if (e.target.dataset.zona && ['Enter', ' '].includes(e.key)) { e.preventDefault(); tocar(e); } });
}

/** Pregunta de la mañana siguiente, para la pantalla de hoy. */
export function panelManana(acts) {
  const a = porAmanecer(acts);
  return a ? `<section class="bloque molestia manana" data-id="${a.id}"><h2>How is it this morning?</h2><p class="tenue">Any pain after yesterday’s ${esc(a.nombre)}? 0 is none.</p>${escala('man', null)}</section>` : '';
}
export function alTocarManana(cont) {
  const caja = cont.querySelector('.manana');
  caja?.addEventListener('click', (e) => { const v = e.target.dataset.man; if (v != null) D.editar(caja.dataset.id, { manana: Number(v) }); });
}

export function lineaMolestia(acts) {
  const peor = molestiaSemana(acts);
  return peor == null ? '' : `<p class="tenue">Pain this week: ${peor}/10. ${consejoMolestia(peor)}</p>`;
}
