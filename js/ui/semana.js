// Inicio: la semana en curso (tiempo y carga frente a lo habitual) y la distancia semanal de cada deporte.
import { diaDe, hoyDia, lunesDe, sumar, porSemana, delGrupo, semanaCarga, tiempoRitmo } from '../calculos.js';
import { GRUPOS } from '../deportes.js';
import { icono, dur, ritmo, n, fDia, fMesCorto } from './base.js';
import { barras, tabla } from './graficas.js';

const DIAS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ───────── Esta semana ─────────
const VEREDICTO = { alta: ['Above your usual', 'sube'], adelante: ['Ahead of your usual pace', 'sube'], normal: ['In your usual range', 'bien'], ritmo: ['On your usual pace', 'bien'], atras: ['Behind your usual pace', 'baja'], baja: ['Below your usual', 'baja'], empieza: ['The week is just starting', 'calendario'] };

/** La carga con algo con qué compararla: tu rango habitual y lo que llevabas a estas alturas. */
function carga(acts) {
  const s = semanaCarga(acts); const ap = s.estimada ? '≈' : ''; const domingo = lunesDe(hoyDia()) + 6 === hoyDia(); const hoy = DIAS[(hoyDia() + 3) % 7];
  const notas = [s.estimada && '≈ part of it is estimated from heart rate until Coros sends its value.', s.sinDato && `${s.sinDato} ${s.sinDato === 1 ? 'workout' : 'workouts'} without heart rate not counted.`].filter(Boolean).join(' ');
  const cifra = `<div><span class="et">Training load</span><b class="cifra">${ap}${n(s.carga)}</b></div>`;
  if (!s.habitual) return `<div class="semcarga"><div class="sc-cab">${cifra}</div><p class="tenue">It takes three previous weeks with heart rate to tell whether that is a lot or a little. ${notas}</p></div>`;
  const tope = Math.max(s.hasta * 1.35, s.carga * 1.08); const p = (v) => (v / tope) * 100; const [titulo, ic] = VEREDICTO[s.nivel];
  const texto = s.nivel === 'alta' ? `${n(s.carga / s.habitual, 1)}× your usual week${domingo ? '' : `, and it’s only ${hoy}`}.`
    : s.nivel === 'baja' ? `${n(s.desde - s.carga)} short of your usual range.`
    : domingo ? 'A normal week for you.'
    : s.aHoy < 5 ? `You don’t usually have any load by ${hoy}.` : `By ${hoy} you usually have about ${n(s.aHoy)}.`;
  // El rótulo se centra bajo la franja sin salirse de los bordes
  const centro = Math.max(24, Math.min(76, p((s.desde + s.hasta) / 2)));
  return `<div class="semcarga ${s.nivel}"><div class="sc-cab">${cifra}<em>${icono(ic)}${titulo}</em></div>
    <div class="rango" role="img" aria-label="Load ${s.carga}. Your usual week is ${s.desde} to ${s.hasta}; by ${hoy} you usually have ${s.aHoy}."><u style="left:${p(s.desde)}%;width:${p(s.hasta - s.desde)}%"></u><i style="width:${p(s.carga)}%"></i>${domingo ? '' : `<s style="left:${p(s.aHoy)}%"></s>`}</div>
    <p class="rango-r" style="--x:${centro}%"><span>Your usual week <b>${n(s.desde)}–${n(s.hasta)}</b></span></p>
    <p class="sc-t">${texto}</p>${notas ? `<p class="tenue">${notas}</p>` : ''}
    <details><summary>How to read this</summary><p class="tenue">Load is one number for how hard your workouts were: longer and higher heart rate means more. It comes from Coros. The shaded band is the average of your last ${s.semanas} full weeks (${n(s.habitual)}), give or take 25%.${domingo ? '' : ` The dark tick is what you usually have by ${hoy}.`} It compares you with yourself; it doesn’t predict injuries.</p></details></div>`;
}

export function panelSemana(acts) {
  const hoy = hoyDia(); const l = lunesDe(hoy); const sem = acts.filter((a) => diaDe(a) >= l);
  // Promedio de las 4 semanas previas contando solo hasta este mismo día de la semana
  const previas = acts.filter((a) => { const d = diaDe(a); return d >= l - 28 && d < l && d - lunesDe(d) <= hoy - l; });
  const antes = (texto) => (previas.length ? `<small>${texto} on average</small>` : '');
  return `<div class="cab"><h2>This week</h2><span class="tenue">${fDia(l)} – ${fDia(l + 6)}</span></div>
    <dl class="pares"><div><dt>Time</dt><dd>${dur(sumar(sem, 'tiempo'), true)}</dd>${antes(dur(sumar(previas, 'tiempo') / 4, true))}</div><div><dt>Activities</dt><dd>${sem.length}</dd>${antes(n(previas.length / 4, previas.length % 4 ? 1 : 0))}</div></dl>
    ${previas.length ? `<p class="tenue nota-p">Averages: your last 4 weeks up to ${DIAS[hoy - l]}.</p>` : ''}${carga(acts)}`;
}

// ───────── Distancia semanal ─────────
const SEMANAS = 12; const ULT = SEMANAS - 1;
const km = { g: null, i: ULT };                      // se recuerda al redibujar; i = semana elegida (ULT = la actual)
const CON_DISTANCIA = ['correr', 'bici', 'nadar'];
const cifra = (g, v) => (g === 'nadar' ? [n(v), 'm'] : [n(v / 1000, !v || v >= 1e5 ? 0 : 1), 'km']);

/** Distancia por semana de un deporte, como en Strava: elige deporte y toca una semana. */
export function panelDistancia(caja, acts) {
  const validas = acts.filter((a) => !a.excluida); const desde = lunesDe(hoyDia()) - 7 * ULT;
  const hay = CON_DISTANCIA.map((g) => [g, delGrupo(validas, g).filter((a) => a.distancia)]).filter(([, xs]) => xs.length);
  if (!hay.length) { caja.hidden = true; return; }
  // Al abrir: el deporte en el que más has entrenado en las 12 semanas
  if (!hay.some(([g]) => g === km.g)) { const t = (xs) => sumar(xs.filter((a) => diaDe(a) >= desde), 'tiempo'); km.g = [...hay].sort(([, a], [, b]) => t(b) - t(a))[0][0]; }
  caja.innerHTML = `<div class="cab"><h2>Weekly distance</h2><a href="#/analitica/volumen">More</a></div>
    <div class="deps" role="group" aria-label="Sport">${hay.map(([g]) => `<button type="button" class="g-${g}" data-dep="${g}">${icono(g)}${GRUPOS[g]}</button>`).join('')}</div><div data-km-c></div>`;
  const zona = caja.querySelector('[data-km-c]');
  const pintar = () => {
    const g = km.g; const todas = delGrupo(validas, g); const filas = porSemana(todas, SEMANAS, 'distancia');
    const semanas = filas.map((f) => todas.filter((a) => lunesDe(diaDe(a)) === f.lunes));
    const media = filas.slice(0, ULT).reduce((s, x) => s + x.total, 0) / ULT; const fv = (v, eje) => (eje ? n(g === 'nadar' ? v : v / 1000) : cifra(g, v).join(' '));
    caja.querySelectorAll('[data-dep]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.dep === g));
    zona.className = `g-${g}`; zona.innerHTML = '<div data-cab aria-live="polite"></div><div data-g></div>'; const cab = zona.querySelector('[data-cab]');
    const leer = () => {
      const f = filas[km.i]; const xs = semanas[km.i]; const [v, u] = cifra(g, f.total); const con = xs.filter((a) => a.distancia); const r = f.total && ritmo(f.total, con.reduce((s, a) => s + tiempoRitmo(a), 0), con[0].deporte); const dif = f.total - media; const subida = sumar(xs, 'subida');
      const frente = !media ? '' : Math.abs(dif) < media * 0.05 ? 'Right at your average' : `${fv(Math.abs(dif))} ${dif > 0 ? 'over' : 'under'} your average${km.i === ULT && dif < 0 ? ' so far' : ''}`;
      cab.innerHTML = `<p class="km-s">${km.i === ULT ? 'This week' : km.i === ULT - 1 ? 'Last week' : `${fDia(f.lunes)} – ${fDia(f.lunes + 6)}`}</p><p class="km-v"><b>${v}</b> ${u}</p>${frente ? `<p class="km-f">${frente}</p>` : ''}
        <dl class="km-d">${[['Time', dur(sumar(xs, 'tiempo'), true)], ['Sessions', xs.length], r ? [`Avg ${r.nombre.toLowerCase()}`, `${r.v} <small>${r.u}</small>`] : [g === 'bici' ? 'Avg speed' : 'Avg pace', '–'], g !== 'nadar' && ['Elevation', `${n(subida)} m`]].filter(Boolean).map(([k, w]) => `<div><dt>${k}</dt><dd>${w}</dd></div>`).join('')}</dl>`;
    };
    let mes = '';
    zona.querySelector('[data-g]').append(barras(filas.map((x) => { const m = fMesCorto(x.lunes); const et = m !== mes ? m : ''; mes = m; return { etiqueta: et, titulo: `${fDia(x.lunes)} – ${fDia(x.lunes + 6)}`, total: x.total, partes: [{ clase: `c-${g}`, nombre: GRUPOS[g], v: x.total }] }; }),
      { alto: 168, margen: g === 'nadar' ? 42 : 28, fy: fv, elegida: km.i, media: { v: media, texto: `Average ${fv(media)}` }, etiqueta: `Weekly ${GRUPOS[g].toLowerCase()} distance, last ${SEMANAS} weeks`, alElegir: (i) => { km.i = i; leer(); } }));
    leer();
    zona.insertAdjacentHTML('beforeend', `<p class="tenue">Tap a week to see it. The average covers the ${ULT} weeks before this one, weeks off included.</p>${tabla(['Week of', 'Distance'], filas.slice().reverse().map((x) => [fDia(x.lunes), fv(x.total)]))}`);
  };
  caja.onclick = (e) => { const b = e.target.closest('[data-dep]'); if (b && b.dataset.dep !== km.g) { km.g = b.dataset.dep; pintar(); } };
  pintar();
}
