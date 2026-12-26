// Racha y calendario de Inicio: la semana en curso o un mes entero, con las mismas fichas. La línea amarilla une las semanas de la racha.
import { racha, diaDe, hoyDia, lunesDe, sumar, primerDiaMes } from '../calculos.js';
import { deporte, GRUPOS } from '../deportes.js';
import { esc, icono, dur, fechaCorta, fDia, fMes } from './base.js';

// Se recuerda al redibujar (sincronización) y al volver de una actividad. mes = su primer día; null = el actual
const cal = { abierto: false, mes: null };
const SEMANA = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const breve = (s) => { const m = Math.floor(s / 60); return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const plural = (k, uno, varios = `${uno}s`) => `${k} ${k === 1 ? uno : varios}`;

/** Actividades por día (la más larga primero) y tiempo por semana: se arma una vez por pantalla, no en cada mes. */
function indice(acts) {
  const dias = new Map(); const semanas = new Map();
  for (const a of acts) { const d = diaDe(a); if (!dias.has(d)) dias.set(d, []); dias.get(d).push(a); const l = lunesDe(d); semanas.set(l, (semanas.get(l) || 0) + (a.duracion || 0)); }
  for (const xs of dias.values()) xs.sort((x, y) => y.duracion - x.duracion);
  return { dias, semanas, primero: Math.min(...dias.keys()), racha: racha(acts) };
}

function ficha(ix, d, hoy, m0, m1) {
  const xs = ix.dias.get(d); const num = fechaCorta(d); const cls = `${d === hoy ? ' hoy' : ''}${d > hoy ? ' futuro' : ''}${m0 != null && (d < m0 || d > m1) ? ' ajeno' : ''}`;
  if (!xs) return `<li class="ficha${cls}"><span aria-label="${fDia(d)}: ${d > hoy ? 'upcoming' : 'no activity'}">${num}</span></li>`;
  const g = deporte(xs[0].deporte).grupo;
  return `<li class="ficha con g-${g}${cls}"><a href="${xs.length === 1 ? `#/actividad/${xs[0].id}` : `#/dia/${d}`}" aria-label="${fDia(d)}: ${xs.map((a) => esc(a.nombre)).join(', ')}">${icono(g)}<span>${num}</span>${xs.length > 1 ? `<em>${xs.length}</em>` : ''}</a></li>`;
}
/** Una semana completa, también si cruza de mes: así el total de la derecha siempre es el de sus siete días. */
function fila(ix, l, hoy, m0, m1) {
  const t = ix.semanas.get(l);
  return `<ol class="sem${t ? ' si' : ''}">${Array.from({ length: 7 }, (_, i) => ficha(ix, l + i, hoy, m0, m1)).join('')}<li class="sem-t">${t ? `<b>${breve(t)}</b><span class="oculto"> trained this week</span>` : ''}</li></ol>`;
}
const cabecera = `<div class="sem sem-dias" aria-hidden="true">${SEMANA.map((d) => `<span>${d[0]}</span>`).join('')}<span>Time</span></div>`;

function mes(ix, hoy) {
  const actual = primerDiaMes(hoy); const primero = primerDiaMes(Math.min(hoy, ix.primero));
  const m = Math.max(primero, Math.min(actual, cal.mes ?? actual)); const fin = primerDiaMes(m, 1) - 1;
  const del = []; let activos = 0; for (let d = m; d <= fin; d++) { const xs = ix.dias.get(d); if (xs) { activos++; del.push(...xs); } }
  let filas = ''; for (let l = lunesDe(m); l <= fin; l += 7) filas += fila(ix, l, hoy, m, fin);
  const flecha = (k, ic, texto, no) => `<button type="button" class="cal-f" data-mes="${primerDiaMes(m, k)}" aria-label="${texto}"${no ? ' disabled' : ''}>${icono(ic)}</button>`;
  const deportes = Object.keys(GRUPOS).map((g) => [g, del.filter((a) => deporte(a.deporte).grupo === g)]).filter(([, xs]) => xs.length).sort(([, x], [, y]) => sumar(y, 'tiempo') - sumar(x, 'tiempo'));
  return `<div class="cal-cab">${flecha(-1, 'atras', 'Previous month', m <= primero)}<h2 aria-live="polite">${fMes(m)}</h2>${flecha(1, 'adelante', 'Next month', m >= actual)}</div>
    <p class="cal-res"><b>${plural(activos, 'day')}</b> ${plural(del.length, 'activity', 'activities')}<span>${dur(sumar(del, 'tiempo'), true)}</span></p>
    <div class="cal">${cabecera}${filas}</div>
    ${deportes.length ? `<ul class="cal-dep">${deportes.map(([g, xs]) => `<li class="g-${g}"><i>${icono(g)}</i><span>${GRUPOS[g]}<small>${xs.length} · ${dur(sumar(xs, 'tiempo'), true)}</small></span></li>`).join('')}</ul>` : ''}
    ${m < actual ? `<button type="button" class="cal-hoy" data-mes="${actual}">Back to ${fMes(actual).split(' ')[0]}</button>` : ''}`;
}

function contenido(ix) {
  const r = ix.racha; const hoy = hoyDia();
  const pie = r.estaSemana ? 'This week is secured.' : r.semanas ? `Train ${r.diasRestantes ? `by Sunday (${r.diasRestantes + 1} days)` : 'today'} to keep it.` : 'One activity this week starts it.';
  const nota = `${r.inicio != null ? ` ${plural(r.actividades, 'activity', 'activities')} since ${fDia(r.inicio)}${r.inicio === lunesDe(ix.primero) ? ', where your data starts' : ''}.` : ''}${r.mejor > r.semanas ? ` Your best streak: ${r.mejor}.` : ''}`;
  return `<div class="racha-n"><b>${r.semanas}</b><span>week<br>streak</span><button type="button" class="ver-mes" data-ver aria-expanded="${cal.abierto}">${icono('calendario')}${cal.abierto ? 'Week' : 'Month'}</button></div>
    ${cal.abierto ? mes(ix, hoy) : `<div class="cal">${cabecera}${fila(ix, lunesDe(hoy), hoy)}</div>`}<p class="racha-p"><b>${pie}</b>${nota}</p>`;
}

/** Llena la sección de la racha. Un solo escucha: al cambiar de mes solo se redibuja su contenido. */
export function panelRacha(caja, acts) {
  const ix = indice(acts); const pintar = () => { caja.innerHTML = contenido(ix); };
  const ir = (d) => { cal.mes = d === primerDiaMes(hoyDia()) ? null : d; pintar(); };
  caja.addEventListener('click', (e) => {
    const ver = e.target.closest('[data-ver]'); const b = e.target.closest('[data-mes]'); if (!ver && !b) return;
    if (ver) { cal.abierto = !cal.abierto; cal.mes = null; pintar(); } else ir(Number(b.dataset.mes));
    // El foco vuelve al mismo botón; si quedó desactivado (primer o último mes), al otro
    const foco = ver ? '[data-ver]' : `[aria-label="${b.getAttribute('aria-label')}"]:not(:disabled)`;
    (caja.querySelector(foco) || caja.querySelector('.cal-f:not(:disabled)') || caja.querySelector('[data-ver]')).focus({ preventScroll: true });
  });
  // Deslizar de lado cambia de mes, como en Strava
  let x0 = null; let y0 = 0;
  caja.addEventListener('touchstart', (e) => { x0 = cal.abierto && e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  caja.addEventListener('touchend', (e) => {
    if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; const dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx) / 2) return;
    const b = caja.querySelectorAll('.cal-f')[dx > 0 ? 0 : 1]; if (b && !b.disabled) ir(Number(b.dataset.mes));
  }, { passive: true });
  pintar();
}
