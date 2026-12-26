// Formato, íconos y piezas comunes de la interfaz.
import { deporte } from '../deportes.js';
import { fechaDe, diaDe, hoyDia } from '../calculos.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const nodo = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const n = (x, d = 0) => (x == null ? '–' : x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));

export function dur(s, corto = false) {
  if (s == null) return '–';
  s = Math.round(s); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = String(s % 60).padStart(2, '0');
  if (corto) return h ? `${h} h ${m ? `${m} min` : ''}`.trim() : `${m} min`;
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}
export const dist = (m, dep) => (m == null ? '–' : (dep && deporte(dep).grupo === 'nadar') || m < 1000 ? `${n(m)} m` : `${n(m / 1000, 2)} km`);
/** Velocidad según el deporte, desde metros y segundos. */
export function ritmo(m, s, dep) {
  const med = deporte(dep).medida;
  if (!m || !s || !med) return null;
  if (med === 'velocidad') return { v: n((m / s) * 3.6, 1), u: 'km/h', nombre: 'Speed' };
  const base = med === 'ritmo100' ? 100 : 1000;
  return { v: dur((s / m) * base), u: base === 100 ? '/100 m' : '/km', nombre: 'Pace' };
}
/** Las claves de las marcas se guardan como '21,1 km' o '1 milla': solo se traducen al pintar. */
const DISTANCIAS = { '1 milla': '1 mile', '21,1 km': '21.1 km', '42,2 km': '42.2 km', '1.000 m': '1,000 m', '1.500 m': '1,500 m' };
export const distancia = (k) => DISTANCIAS[k] || k;
export const valorMetrica = (v, metrica, grupo) => (metrica === 'distancia' ? (grupo === 'nadar' ? `${n(v)} m` : `${n(v / 1000, 1)} km`) : metrica === 'tiempo' ? dur(v, true) : metrica === 'subida' ? `${n(v)} m` : n(v));

const f = (o) => { const x = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }); return (dia) => x.format(fechaDe(dia)); };
export const fDia = f({ day: 'numeric', month: 'short' });
export const fDiaAnio = f({ day: 'numeric', month: 'short', year: 'numeric' });
export const fLargo = f({ weekday: 'long', day: 'numeric', month: 'long' });
export const fMes = f({ month: 'long', year: 'numeric' });
export const fMesCorto = f({ month: 'short' });
export const fechaCorta = (dia) => fechaDe(dia).getUTCDate();
export const hora = (a) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date((a.inicio + (a.tz ?? -300) * 60) * 1000));
export function cuando(a) { const d = diaDe(a); const h = hoyDia() - d; return `${h === 0 ? 'Today' : h === 1 ? 'Yesterday' : `${fLargo(d)}${isoDe(d).slice(0, 4) !== isoDe(hoyDia()).slice(0, 4) ? `, ${isoDe(d).slice(0, 4)}` : ''}`}${a.sinHora ? '' : ` at ${hora(a)}`}`; }
export const isoDe = (dia) => fechaDe(dia).toISOString().slice(0, 10);

const T = {
  inicio: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>', lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', progreso: '<path d="M4 19 9 12l4 4 7-10M15 6h5v5"/>',
  mas: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', suma: '<path d="M12 5v14M5 12h14"/>',
  correr: '<circle cx="15" cy="4.5" r="1.7"/><path d="m8 9 4-2 3 2 1 3 3 1M12 7l-2 6 4 3 1 5M10 13l-2 4-4 1"/>', nadar: '<circle cx="17" cy="8" r="1.8"/><path d="m4 13 6-5 4 5M3 17c2 0 2-1.3 4.500-1.300S10 17 12 17s2.500-1.300 4.500-1.300S19 17 21 17M3 21c2 0 2-1.300 4.500-1.300S10 21 12 21s2.500-1.300 4.500-1.300S19 21 21 21"/>',
  bici: '<circle cx="6" cy="16" r="3.500"/><circle cx="18" cy="16" r="3.500"/><path d="m6 16 4-7h5l3 7M10 9l3 7H6M15 9l-1-3h3M8.500 7h3"/>', otros: '<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',
  compartir: '<path d="M12 15V4M8 7.500 12 4l4 3.500M6 11v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8"/>', editar: '<path d="m5 19 1-4L16 5l3 3L9 18Z"/>', atras: '<path d="m14 6-6 6 6 6"/>', adelante: '<path d="m10 6 6 6-6 6"/>',
  sube: '<path d="M7 17 17 7M9 7h8v8"/>', baja: '<path d="M7 7l10 10M17 9v8H9"/>', bien: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  cerrar: '<path d="M6 6l12 12M18 6 6 18"/>', foto: '<rect x="3" y="6" width="18" height="14" rx="2"/><circle cx="12" cy="13" r="3.500"/><path d="M8 6l1.500-2h5L16 6"/>', sync: '<path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0 0 14.500 3.500L20 15M20 20v-5h-5"/>',
};
// Iconos del menú More
Object.assign(T, {
  meta: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".5"/>',
  zapato: '<path d="M3 17v-7l4 1 3-3 3 4 6 2a3 3 0 0 1 2 3v1H3ZM10 12l2-1.5M12.500 13.500l2-1.500"/>',
  mapa: '<path d="m9 5-5 2v12l5-2 6 2 5-2V5l-5 2ZM9 5v12M15 7v12"/>',
  subir: '<path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
});
export const icono = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${T[k] || T.otros}</svg>`;
export const iconoDep = (d) => `<span class="dep g-${deporte(d).grupo}" title="${deporte(d).nombre}">${icono(deporte(d).grupo)}</span>`;

export function aviso(texto, error = false) {
  const el = nodo(`<div class="aviso${error ? ' mal' : ''}"${error ? ' role="alert"' : ''}>${esc(texto)}</div>`);
  // Un <dialog> abierto tapa todo lo de afuera: el aviso va dentro del último que se abrió
  ([...document.querySelectorAll('dialog[open] > .avisos')].at(-1) || document.getElementById('avisos')).append(el);
  setTimeout(() => el.remove(), error ? 7000 : 3500);
}

/** Hoja modal. Devuelve {el, cerrar}. Si hay algo escrito, tocar afuera, Esc o la X preguntan antes de descartar. */
export function hoja(titulo, cuerpo, { ancha = false, alCerrar } = {}) {
  const d = nodo(`<dialog class="hoja${ancha ? ' ancha' : ''}" aria-label="${esc(titulo)}"><header><h2>${esc(titulo)}</h2><button type="button" class="redondo" data-cerrar aria-label="Close">${icono('cerrar')}</button></header><div class="hoja-cuerpo"></div><div class="avisos" aria-live="polite"></div></dialog>`);
  const c = d.querySelector('.hoja-cuerpo'); if (typeof cuerpo === 'string') c.innerHTML = cuerpo; else c.append(cuerpo);
  const origen = document.activeElement; let sucio = false;
  document.body.append(d); d.showModal();
  const cerrar = () => d.close();
  const intentar = () => {
    if (!sucio) { cerrar(); return; }
    if (d.querySelector('.descartar')) return;
    const p = nodo('<div class="descartar" role="alert"><b>Discard changes?</b><button type="button" class="btn sec" data-no>Keep editing</button><button type="button" class="btn peligro" data-si>Discard</button></div>');
    d.append(p); p.querySelector('[data-no]').onclick = () => p.remove(); p.querySelector('[data-si]').onclick = cerrar; p.querySelector('[data-no]').focus();
  };
  c.addEventListener('invalid', (e) => { const p = e.target.closest('details'); if (p) p.open = true; }, true);   // un dato inválido plegado bloquearía Guardar sin explicación
  c.addEventListener('input', (e) => { if (e.target.closest('.form')) sucio = true; });
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); intentar(); } });   // Chrome deja de respetar 'cancel' tras varios Esc
  d.addEventListener('cancel', (e) => { if (e.target !== d) return; e.preventDefault(); intentar(); });
  d.addEventListener('close', () => { document.getElementById('avisos').append(...d.querySelectorAll('.aviso')); d.remove(); if (origen?.isConnected) origen.focus({ preventScroll: true }); alCerrar?.(); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-cerrar]')) intentar(); });
  return { el: d, cerrar };
}
export function confirmar(titulo, texto, boton) {
  return new Promise((ok) => {
    let si = false;
    const h = hoja(titulo, `<p>${esc(texto)}</p><div class="acciones"><button class="btn sec" data-cerrar>Cancel</button><button class="btn peligro" data-si>${esc(boton)}</button></div>`, { alCerrar: () => ok(si) });
    h.el.querySelector('[data-si]').onclick = () => { si = true; h.cerrar(); };
  });
}
export const datosForm = (f) => Object.fromEntries(new FormData(f));
export const segmento = (nombre, opciones, valor) => `<div class="seg" role="group" data-seg="${nombre}">${Object.entries(opciones).map(([k, v]) => `<button type="button" data-v="${k}" aria-pressed="${k === valor}">${esc(v)}</button>`).join('')}</div>`;
export const alSegmento = (raiz, fn) => raiz.addEventListener('click', (e) => { const b = e.target.closest('[data-seg] button'); if (!b) return; const { seg } = b.parentElement.dataset; const { v } = b.dataset; fn(seg, v); if (!b.isConnected) raiz.querySelector(`[data-seg="${seg}"] [data-v="${v}"]`)?.focus({ preventScroll: true }); });
