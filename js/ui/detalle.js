import * as D from '../datos.js';
import { panelNota, panelMolestia, alTocarMolestia } from './nota.js';
import { comoLlegaste } from './sueno.js';
import { deporte, DEPORTES } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { hoyDia, parecida, tiempoRitmo, diaDe, equipoDe, zonas, logros } from '../calculos.js';
import { esc, nodo, icono, iconoDep, dist, dur, ritmo, cuando, n, fDia, hoja, aviso, datosForm, confirmar, distancia } from './base.js';
import { crearMapa } from './mapa.js';
import { lineas, tiraLargos } from './graficas.js';
import { datosClave, NOMBRE_PUESTO, cargarFotos } from './inicio.js';
import { abrirCompartir } from './compartir.js';

const ESF = ['', 'Very easy', 'Easy', 'Easy', 'Moderate', 'Moderate', 'Somewhat hard', 'Hard', 'Very hard', 'Very hard', 'Max'];

// El enfoque se guarda como texto: los registros viejos lo traen en español
const ENFOQUES = { Umbral: 'Threshold', 'VO₂ máx': 'VO₂ max', 'Anaeróbico': 'Anaerobic', 'Recuperación': 'Recovery', Suave: 'Easy' };

let tocada = null;      // tras corregir desde la franja plegada, sigue abierta al redibujar
export async function detalle(cont, id) {
  const a = D.actividad(id); const acts = D.actividades();
  if (!a) { cont.innerHTML = '<p class="vacio">This activity doesn’t exist or is hidden.</p>'; return; }
  const g = deporte(a.deporte).grupo; const eq = equipoDe(a, D.equipo()); const L = logros(a, acts);
  const datos = (xs) => xs.filter((x) => x[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const clave = datos([
    ['Avg HR', a.fcMedia && `${a.fcMedia} bpm${a.pulsoDudoso ? ' (doubtful)' : ''}`], ['Max HR', a.fcMax && `${a.fcMax} bpm`], ['Load', a.carga && n(a.carga)], ['Elevation', a.subida != null && (a.linea || a.fuente === 'strava') && `${n(a.subida)} m`], ['Calories', a.kcal && n(a.kcal)],
    ['Effort', a.esfuerzo && `${ESF[a.esfuerzo]} (${a.esfuerzo}/10)`], ['Gear', eq && esc(eq.nombre)],
  ]);
  const mas = datos([
    ['Focus', ENFOQUES[a.enfoque] || a.enfoque], ['Aerobic effect (0 to 5)', a.te && n(a.te, 1)], ['Cadence', a.cad && g !== 'otros' && `${a.cad} ${g === 'correr' ? 'spm' : g === 'nadar' ? 'strokes/min' : 'rpm'}`], ['Power', a.pot && `${a.pot} W`],
    ['SWOLF (seconds + strokes per length)', a.swolf], ['Pool', a.piscina && `${a.piscina} m`], [g === 'nadar' ? 'Water' : 'Temperature', a.temp && `${a.temp} °C`], ['Elapsed time', a.total && a.total - a.duracion > 20 && dur(a.total)], ['Swimming', a.activo && a.piscina && dur(a.activo)],
  ]);
  cont.innerHTML = `<article class="detalle g-${g}"><div class="titulo"><a class="redondo" href="#/actividades" data-volver aria-label="Back">${icono('atras')}</a>${iconoDep(a.deporte)}<div class="t-t"><h1>${esc(a.nombre)}</h1><p>${esc(cuando(a))}</p></div></div>
    <dl class="claves grandes">${datosClave(a).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${frente(a, acts)}
    ${comoLlegaste(a)}
    <div class="acciones tres"><button class="btn" data-a="compartir">${icono('compartir')} Share</button><button class="btn sec" data-a="foto">${icono('foto')} Photo</button><button class="btn sec" data-a="editar">${icono('editar')} Edit</button><input type="file" accept="image/*" multiple hidden></div>
    ${a.nota ? `<p class="nota grande">${esc(a.nota)}</p>` : ''}
    ${a.esfuerzo || hoyDia() - diaDe(a) > 7 ? '' : `<section class="bloque sentir"><h2>How did it feel?</h2><div class="cinco">${[[2, 'Easy'], [4, 'Moderate'], [6, 'Somewhat hard'], [8, 'Very hard'], [10, 'Max']].map(([v, t]) => `<button type="button" data-esf="${v}">${t}</button>`).join('')}</div></section>`}
    <div data-nota></div>
    ${panelMolestia(a, acts)}
    ${porConfirmar(a) ? franjaLimpieza(a) : ''}
    <div class="fotos">${(a.fotos || []).map((f) => `<button type="button" class="foto" data-foto="${esc(f)}" aria-label="View photo"></button>`).join('')}</div>
    <div class="cols"><div data-mapa></div><div class="col-r">
    ${clave || mas ? `<section class="bloque">${clave ? `<dl class="datos">${clave}</dl>` : ''}${mas ? `<details${innerWidth >= 1000 ? ' open' : ''}><summary>More stats</summary><dl class="datos">${mas}</dl></details>` : ''}</section>` : ''}
    ${Object.values(a.mejores || {}).some((t) => t <= a.duracion * 1.02) ? `<section class="bloque"><h2>Best efforts in this session</h2><ul class="tramos">${Object.entries(a.mejores).filter(([, t]) => t <= a.duracion * 1.02).map(([k, t]) => { const p = L.find((x) => x.nombre === k)?.puesto; return `<li><span>${distancia(k)}</span><b>${dur(t)}</b>${p ? `<em>${NOMBRE_PUESTO[p]}</em>` : ''}</li>`; }).join('')}</ul></section>` : ''}<div data-lado></div></div>
    ${porConfirmar(a) || !a.limpieza?.length ? '' : `<details class="limpio"${tocada === a.id ? ' open' : ''}><summary>What was cleaned in this session</summary>${franjaLimpieza(a)}</details>`}<div data-serie>${a.detalle ? '<p class="tenue">Loading charts…</p>' : a.fuente === 'strava' ? '<p class="tenue">Imported from Strava: only date, time, distance and elevation.</p>' : a.fuente === 'coros' ? '<p class="tenue">The details (route, charts and splits) haven’t arrived from Coros yet. Coros delivers up to 50 files a day, so history fills in over several days.</p>' : ''}</div></div></article>`;
  cargarFotos(cont);
  alTocarMolestia(cont, a);
  cont.querySelector('[data-volver]').onclick = (e) => { if (history.length > 1 && document.referrer !== '' || history.state?.interno) { e.preventDefault(); history.back(); } };
  cont.querySelector('.cinco')?.addEventListener('click', async (e) => {
    const v = Number(e.target.dataset.esf); if (!v) return;
    await D.editar(a.id, { esfuerzo: v });
    const h = hoja('Saved', `<form class="form"><p>${ESF[v]} (${v}/10). You can change it in Edit.</p><label>Anything to note? (optional)<textarea name="nota" rows="3" placeholder="Niggles, weather, how you felt">${esc(a.nota || '')}</textarea></label><div class="acciones"><button class="btn">Save note</button><button type="button" class="btn sec" data-des>Undo effort</button></div></form>`);
    h.el.querySelector('form').onsubmit = async (x) => { x.preventDefault(); await D.editar(a.id, { nota: x.target.nota.value.trim() }); h.cerrar(); };
    h.el.querySelector('[data-des]').onclick = async () => { await D.editar(a.id, { esfuerzo: null, nota: h.el.querySelector('[name=nota]').value.trim() }); h.cerrar(); };
  });
  const entrada = cont.querySelector('input[type=file]');
  cont.querySelector('.acciones').addEventListener('click', (e) => { const q = e.target.closest('[data-a]')?.dataset.a; if (q === 'compartir') abrirCompartir(a); if (q === 'foto') entrada.click(); if (q === 'editar') editarActividad(a); });
  entrada.onchange = async () => { try { for (const f of entrada.files) await D.agregarFoto(a.id, await reducir(f)); aviso('Photo added'); } catch (e) { aviso(e.message, true); } };
  cont.querySelectorAll('[data-lim]').forEach((b) => { b.onclick = () => { tocada = a.id; D.editar(a.id, { reloj: { limpiar: false }, corregir: { limpiar: null }, bien: { revisado: true }, sumar: { distancia: a.distancia + a.piscina, revisado: true } }[b.dataset.lim]); }; });
  cont.querySelectorAll('.fotos .foto').forEach((b) => { b.onclick = async () => { const h = hoja('Photo', `<img class="foto-grande" src="${await D.urlFoto(b.dataset.foto)}" alt=""><div class="acciones"><button class="btn peligro" data-q>Remove photo</button></div>`, { ancha: true }); h.el.querySelector('[data-q]').onclick = async () => { await D.editar(a.id, { fotos: a.fotos.filter((f) => f !== b.dataset.foto) }); h.cerrar(); }; }; });

  let mapa = null;
  const s = await D.serie(a).catch((e) => { aviso(e.message, true); return null; });
  if (!cont.querySelector('[data-serie]')) return;
  cont.querySelector('[data-nota]').innerHTML = panelNota(a, acts, s);
  const pts = s?.lat ? s.lat.map((x, i) => [x, s.lng[i]]).filter((p) => p[0] != null) : a.linea ? decodificar(a.linea) : null;
  if (pts?.length > 1) { mapa = crearMapa([{ pts, clase: 'trazo' }], { alto: innerWidth > 900 ? 380 : 280, extremos: true }); cont.querySelector('[data-mapa]').append(mapa.el); }
  const zona = cont.querySelector('[data-serie]'); if (!s) { if (a.detalle) zona.innerHTML = '<p class="tenue">Charts aren’t available offline.</p>'; return; }
  const partes = [...graficasDe(a, s, mapa), ...tablasDe(a, s)];
  zona.replaceChildren(...partes.filter((p) => !p.dataset.r)); cont.querySelector('[data-lado]').replaceChildren(...partes.filter((p) => p.dataset.r));
}

const porConfirmar = (a) => (a.limpieza || []).some((x) => x.estado === 'revisar');

/** Lo que la limpieza hizo o duda de esta sesión, siempre con la opción de revertirlo. */
function franjaLimpieza(a) {
  const L = a.limpieza || []; if (!L.length) return '';
  const giros = L.find((x) => x.tipo === 'giros' && x.estado === 'corregido'); const deja = a.ajuste && !giros && L.some((x) => x.texto.startsWith('You kept')); const duda = L.some((x) => x.estado === 'revisar');
  return `<div class="franja"><h2>Data cleanup</h2>${L.map((x) => `<p>${esc(x.texto)}</p>`).join('')}<div class="acciones">${giros ? `<button class="btn sec" data-lim="reloj">Use the watch’s ${n(a.distanciaReloj)} m</button>` : ''}${deja ? `<button class="btn sec" data-lim="corregir">Correct to ${n(a.distancia + a.piscina * a.ajuste)} m</button>` : ''}${duda && !deja && a.duda && a.piscina ? `<button class="btn sec" data-lim="sumar">Add a length</button>` : ''}${duda ? '<button class="btn sec" data-lim="bien">It’s fine as is</button>' : ''}</div></div>`;
}

/** Una frase que compara con la sesión anterior parecida. Sin colores: ir más lento puede ser el plan. */
function frente(a, acts) {
  const b = parecida(a, acts); if (!b) return '';
  const med = deporte(a.deporte).medida; const x = [];
  const v = (q) => q.distancia / tiempoRitmo(q);
  if (med === 'velocidad') { const d = (v(a) - v(b)) * 3.6; x.push(Math.abs(d) < 0.2 ? 'same speed' : `${n(Math.abs(d), 1)} km/h ${d > 0 ? 'faster' : 'slower'}`); } else if (med) { const k = med === 'ritmo100' ? 100 : 1000; const d = Math.round(k / v(a)) - Math.round(k / v(b)); x.push(Math.abs(d) < 2 ? 'same pace' : `${Math.abs(d)} s/${k === 100 ? '100 m' : 'km'} ${d < 0 ? 'faster' : 'slower'}`); }
  if (a.fcMedia && b.fcMedia && !a.pulsoDudoso && !b.pulsoDudoso) { const d = a.fcMedia - b.fcMedia; x.push(Math.abs(d) < 3 ? 'similar heart rate' : `${Math.abs(d)} bpm ${d > 0 ? 'higher' : 'lower'}`); }
  return x.length ? `<p class="frente">Vs. your <a href="#/actividad/${b.id}">similar session on ${fDia(diaDe(b))}</a>: ${x.join(' and ')}.</p>` : '';
}

function suave(xs, k) { return xs.map((x, i) => { if (x == null) return null; let t = 0; let c = 0; for (let j = Math.max(0, i - k); j <= Math.min(xs.length - 1, i + k); j++) if (xs[j] != null) { t += xs[j]; c++; } return t / c; }); }

function graficasDe(a, s, mapa) {
  const g = deporte(a.deporte).grupo; const med = deporte(a.deporte).medida; const porDist = s.d && ['correr', 'bici'].includes(g);
  const x = porDist ? s.d.map((d) => d ?? 0) : s.m || s.t; const fx = porDist ? (v) => `${n(v / 1000, 1)} km` : (v) => dur(v);
  const defs = [];
  if (s.vel && med && !s.largos) {
    const v = suave(s.vel, 6); const b = med === 'ritmo100' ? 100 : 1000;
    if (med === 'velocidad') defs.push(['Speed', 'dep-lin', v.map((q) => (q == null ? null : q * 3.6)), (q, eje) => `${n(q, eje ? 0 : 1)}${eje ? '' : ' km/h'}`, {}]);
    else { const r = v.map((q) => (q > 0.25 ? b / q : null)); const o = r.filter(Boolean).sort((p, q) => p - q); if (o.length > 10) { const lo = o[Math.floor(o.length * 0.02)]; const hi = o[Math.floor(o.length * 0.95)]; const pasoY = [15, 30, 60, 120, 300].find((k) => (hi - lo) / k <= 4) || 600; defs.push(['Pace', 'dep-lin', r, (q, eje) => `${dur(q)}${eje ? '' : b === 100 ? ' /100 m' : ' /km'}`, { invertir: true, pasoY, y: [Math.floor(lo / pasoY) * pasoY, Math.ceil(hi / pasoY) * pasoY] }]); } }
  }
  if (s.fc) defs.push(['Heart rate', 'pulso-lin', s.fc, (q, eje) => `${n(q)}${eje ? '' : ' bpm'}`, {}]);
  if (s.alt && a.linea) defs.push(['Altitude', 'alt-lin', suave(s.alt, 3), (q, eje) => `${n(q)}${eje ? '' : ' m'}`, { area: true }]);
  if (s.cad && g === 'correr') defs.push(['Cadence', 'cad-lin', suave(s.cad.map((c) => (c ? c * 2 : null)), 5), (q, eje) => `${n(q)}${eje ? '' : ' spm'}`, {}]);
  if (s.pot) defs.push(['Power', 'cad-lin', suave(s.pot, 6), (q, eje) => `${n(q)}${eje ? '' : ' W'}`, {}]);
  const gs = [];
  const pasar = (v) => { gs.forEach((q) => q.mostrar(v)); if (mapa) { if (v == null) mapa.senalar(null); else { let i = x.findIndex((q) => q >= v); if (i < 0) i = x.length - 1; mapa.senalar(s.lat[i] != null ? [s.lat[i], s.lng[i]] : null); } } };
  const out = defs.map(([nom, clase, ys, fy, op]) => { const sec = nodo(`<section class="bloque"><h2>${nom}${nom === 'Heart rate' && a.pulsoDudoso ? ' <small class="tenue">doubtful: the sensor may have counted steps</small>' : ''}</h2></section>`); const q = lineas([{ nombre: nom, clase, pts: x.map((v, i) => [v, ys[i]]) }], { alto: 150, fx, fy, alPasar: pasar, etiqueta: `${nom} during the activity`, ...op }); gs.push(q); sec.append(q); return sec; });
  if (s.fc) {
    const lim = D.ajuste('zonas'); const z = zonas(s, lim); const t = z.reduce((p, q) => p + q, 0) || 1; const nz = ['Recovery', 'Endurance', 'Tempo', 'Threshold', 'Max'];
    out.push(nodo(`<section class="bloque" data-r="1"><h2>Heart rate zones${a.pulsoDudoso ? ' <small class="tenue">(doubtful)</small>' : ''}</h2><ul class="zonas">${z.map((q, i) => `<li><span>Z${i + 1} ${nz[i]}<small>${i === 0 ? `under ${lim[0]}` : i === 4 ? `${lim[3]} and up` : `${lim[i - 1]} to ${lim[i] - 1}`}</small></span><div class="medidor"><i class="z${i + 1}" style="width:${(q / t) * 100}%"></i></div><b>${dur(q)}</b></li>`).join('')}</ul><p class="tenue">Coros reports heart rate as a per-minute average; short spikes don’t show.</p></section>`));
  }
  return out;
}

function tablasDe(a, s) {
  const out = [];
  const tb = (tit, cab, filas, clase = '') => nodo(`<section class="bloque"><h2>${tit}</h2><div class="rodar"><table class="${clase}"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div></section>`);
  if (s.parciales?.length > 1) {
    const v = s.parciales.map((p) => p.d / p.t); const max = Math.max(...v); const bici = deporte(a.deporte).grupo === 'bici';
    let ac = 0;
    out.push(tb(bici ? 'Every 5 km' : 'Splits per km', ['Km', deporte(a.deporte).medida === 'velocidad' ? 'Speed (km/h)' : 'Pace', '', 'Elev.', 'HR'], s.parciales.map((p, i) => { const r = ritmo(p.d, p.t, a.deporte); ac += p.d; return `<tr><td>${p.d > 0.98 * (bici ? 5000 : 1000) ? n(Math.round(ac / 1000)) : n(ac / 1000, 2)}</td><td><b>${r?.v || dur(p.t)}</b></td><td class="t-b"><i style="width:${(v[i] / max) * 100}%"></i></td><td>${p.alt == null ? '–' : `${p.alt > 0 ? '+' : ''}${n(p.alt)} m`}</td><td>${p.fc || '–'}</td></tr>`; }), 'parc'));
  }
  const auto = s.parciales && s.vueltas?.slice(0, -1).every((q) => Math.abs(q.d - 1000) < 5);   // vueltas automáticas de 1 km = parciales
  const corregido = (a.limpieza || []).some((x) => x.tipo === 'giros' && x.estado === 'corregido');   // si volviste al dato del reloj, no se suma nada
  if (s.vueltas?.length > 1 && !auto) out.push(tb('Laps', ['#', 'Distance', 'Time', 'Pace', 'HR'], s.vueltas.map((q0, i) => {
      // Cada giro no visto dentro de la vuelta suma un largo (≈)
      const g = corregido && q0.d && a.piscina ? s.largos.filter((l) => l.e === 'doble' && l.i >= q0.i - 1 && l.i < q0.i + q0.t - 1).length : 0; const q = g ? { ...q0, d: q0.d + g * a.piscina } : q0; const ap = g ? '≈' : '';
      const r = q.d && !(s.largos && (q.t / q.d) * 100 < 45) ? ritmo(q.d, q.t, a.deporte) : null;   // un ritmo imposible es un largo mal cortado
      return `<tr class="${q.d ? '' : 'pausa'}"><td>${i + 1}</td><td>${q.d ? ap + dist(q.d, a.deporte) : 'Rest'}</td><td>${dur(q.t)}</td><td>${r ? `${ap}${r.v} ${r.u}` : ''}</td><td>${q.fc || '–'}</td></tr>`; })));
  if (s.largos) {
    const max = Math.max(...s.largos.filter((l) => !l.e && l.t).map((l) => 1 / l.t)); let k = 0;
    const ts = s.largos.filter((l) => l.t && !l.e).map((l) => l.t); const caja = nodo(`<section class="bloque"><h2>Lengths</h2><p class="tenue">${s.largos.filter((l) => l.t).length} lengths${corregido && a.ajuste ? ` per the watch (${s.largos.filter((l) => l.t).length + a.ajuste} actual)` : ''}. Fastest ${n(Math.min(...ts), 1)} s, slowest ${n(Math.max(...ts), 1)} s.</p>${a.tira ? tiraLargos(a.tira, 600, 70) : ''}<details><summary>Show every length</summary></details></section>`);
    const tl = tb('Lengths', ['#', 'Time', '', 'Strokes', 'SWOLF'], s.largos.map((l) => (l.p ? `<tr class="pausa"><td></td><td>${dur(l.p)}</td><td colspan="3">Rest</td></tr>` : `<tr class="${l.e ? 'raro' : ''}"><td>${++k}</td><td><b>${n(l.t, 1)} s</b></td><td class="t-b"><i style="width:${l.e === 'falso' ? 0 : Math.min(100, (1 / l.t / max) * 100)}%"></i></td><td>${l.b ?? '–'}</td><td>${l.e === 'doble' ? 'Missed turn' : l.e === 'falso' ? 'Extra turn' : l.b ? Math.round(l.t + l.b) : '–'}</td></tr>`)), 'parc'); tl.querySelector('h2').remove(); caja.querySelector('details').append(...tl.childNodes); out.push(caja);
  }
  return out;
}

/** Reduce la foto a 1600 px y JPEG (corrige orientación y elimina la ubicación guardada en la foto). */
export async function reducir(file) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Couldn’t read that image. Try a JPG or PNG.'); });
  const k = Math.min(1, 1600 / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.84); });
}

const opcionesDep = (v) => Object.entries(DEPORTES).map(([k, d]) => `<option value="${k}"${k === v ? ' selected' : ''}>${d.nombre}</option>`).join('');
export function editarActividad(a) {
  const nueva = !a; const E = D.equipo(); const eqSel = a?.equipo === undefined ? 'auto' : a.equipo || 'ninguno';
  const conFecha = nueva || a.fuente === 'manual';      // lo de Coros y Strava trae su fecha y duración
  const ultimo = D.actividades().find((x) => x.fuente === 'manual')?.deporte || 'correr';
  const local = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const ahora = local(nueva ? Date.now() : a.inicio * 1000); const dura = nueva ? 2700 : a.duracion;
  const h = hoja(nueva ? 'New activity' : 'Edit activity', `<form class="form"><label>Title<input name="nombre" maxlength="80" value="${esc(a?.nombre || '')}" ${nueva ? 'placeholder="Swim with Laura"' : ''}></label>
    <label>Sport<select name="deporte">${opcionesDep(a?.deporte || ultimo)}</select></label>
    ${conFecha ? `<label>Start<input type="datetime-local" name="inicio" value="${ahora}" required></label><div class="par"><label>Hours<input type="number" name="h" min="0" max="48" value="${Math.floor(dura / 3600)}" inputmode="numeric"></label><label>Minutes<input type="number" name="min" min="0" max="59" value="${Math.floor(dura / 60) % 60}" inputmode="numeric"></label></div>` : ''}
    ${nueva ? '<details><summary>More details (distance, note, effort)</summary><div class="form">' : ''}<div class="par"><label>Distance (m)<input type="number" name="distancia" min="0" step="1" value="${a?.distancia ?? ''}" inputmode="numeric"></label>${nueva ? '<label>Avg HR<input type="number" name="fcMedia" min="30" max="230" inputmode="numeric"></label>' : ''}</div>
    <label>Note<textarea name="nota" rows="3" placeholder="How you felt, niggles, weather">${esc(a?.nota || '')}</textarea></label>
    <label>Effort <output>${a?.esfuerzo ? `${a.esfuerzo}/10` : 'not set'}</output><input type="range" name="esfuerzo" min="0" max="10" value="${a?.esfuerzo || 0}"></label>
    <label>Gear<select name="equipo"><option value="auto"${eqSel === 'auto' ? ' selected' : ''}>Sport default</option><option value="ninguno"${eqSel === 'ninguno' ? ' selected' : ''}>None</option>${E.map((e) => `<option value="${e.id}"${eqSel === e.id ? ' selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>${nueva ? '</div></details>' : ''}
    <div class="acciones fijo"><button class="btn">Save</button>${nueva ? '' : '<button type="button" class="btn peligro" data-o>Hide</button>'}</div></form>`);
  const f = h.el.querySelector('form'); f.esfuerzo.oninput = () => { f.querySelector('output').textContent = Number(f.esfuerzo.value) ? `${f.esfuerzo.value}/10, ${ESF[f.esfuerzo.value].toLowerCase()}` : 'not set'; };
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = datosForm(f);
    const c = { nombre: v.nombre.trim() || deporte(v.deporte).nombre, deporte: v.deporte, nota: v.nota.trim(), esfuerzo: Number(v.esfuerzo), equipo: v.equipo === 'ninguno' ? null : v.equipo };
    const d = v.distancia === '' ? null : Number(v.distancia);
    try {
      const duracion = Number(v.h || 0) * 3600 + Number(v.min || 0) * 60; const t = conFecha ? new Date(v.inicio) : null;
      if (conFecha && !duracion) { aviso('Enter how long it lasted: at least 1 minute.', true); f.min.focus(); return; }
      if (conFecha && v.inicio !== ahora && t.getTime() > Date.now() + 5 * 60000) { aviso('The start can’t be in the future.', true); return; }
      if (nueva) { const { equipo, ...r } = c;
        const id = await D.crear({ ...r, ...(equipo !== 'auto' ? { equipo } : {}), inicio: t.getTime() / 1000, tz: -t.getTimezoneOffset(), duracion, total: duracion, distancia: d, fcMedia: Number(v.fcMedia) || null });
        h.cerrar(); location.hash = `#/actividad/${id}`;
      } else {
        if (d !== (a.distancia ?? null)) { if (d === null && a.fuente === 'manual') c.distancia = 0; else if (d === a.distanciaReloj) { c.distancia = null; c.limpiar = false; } else c.distancia = d; }
        if (conFecha && (v.inicio !== ahora || duracion !== Math.floor(dura / 60) * 60)) Object.assign(c, { inicio: t.getTime() / 1000, tz: -t.getTimezoneOffset(), duracion, total: duracion });
        await D.editar(a.id, c); h.cerrar(); aviso('Saved');
      }
    } catch (x) { aviso(x.message, true); }
  };
  h.el.querySelector('[data-o]')?.addEventListener('click', async () => { if (await confirmar('Hide activity', 'It will stop counting toward your totals and streak. You can restore it in Settings.', 'Hide')) { await D.editar(a.id, { oculta: true }); h.cerrar(); location.hash = '#/actividades'; } });
}
