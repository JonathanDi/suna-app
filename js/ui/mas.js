import * as D from '../datos.js';
import { usoEquipo, METRICAS, delGrupo, hoyDia } from '../calculos.js';
import { GRUPOS } from '../deportes.js';
import { decodificar, procesarFit, procesarGpx } from '../procesar.js';
import { leerFit } from '../fit.js';
import { esc, icono, n, hoja, aviso, datosForm, confirmar, isoDe, segmento, alSegmento } from './base.js';
import { crearMapa } from './mapa.js';
import { tiraObjetivo } from './inicio.js';
import { disponible } from '../anual.js';
import { editarActividad } from './detalle.js';

const volver = (t, extra = '') => `<div class="titulo"><a class="redondo" href="#/mas" aria-label="Back">${icono('atras')}</a><h1>${t}</h1>${extra}</div>`;
const sel = (nombre, ops, v) => `<select name="${nombre}">${Object.entries(ops).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

export function mas(cont) {
  const it = [...(disponible() ? [['anual', `Your ${new Date().getFullYear()}`, 'Your year in review, ready to share. December only']] : []), ['plan', 'Training plan', 'What’s planned in Coros and what you’ve done'], ['objetivos', 'Goals', 'Targets by week, month or year'], ['equipo', 'Gear', 'Shoes and bikes, with their mileage'], ['mapa', 'Route map', 'All your routes together'], ['importar', 'Import files', 'FIT or GPX from another watch or app'], ['ajustes', 'Settings', 'Coros, repository, zones and theme']];
  cont.innerHTML = `<div class="titulo"><h1>More</h1></div><ul class="menu">${it.map(([h, t, s]) => `<li><a href="#/${h}"><i class="m-ic">${icono({ anual: 'compartir', plan: 'calendario', objetivos: 'meta', equipo: 'zapato', mapa: 'mapa', importar: 'subir', ajustes: 'ajustes' }[h])}</i><span><b>${t}</b><small>${s}</small></span>${icono('adelante')}</a></li>`).join('')}</ul>`;
}

export function objetivos(cont) {
  const acts = D.actividades(); const xs = D.objetivos();
  cont.innerHTML = `${volver('Goals', '<button class="btn" data-n>New</button>')}${xs.map((o) => `<button class="bloque clic" data-id="${o.id}">${tiraObjetivo(o, acts)}</button>`).join('') || '<p class="vacio">No goals yet.</p>'}<p class="tenue">The vertical mark is where you should be today to finish on time.</p>`;
  cont.querySelector('[data-n]').onclick = () => form({ grupo: 'nadar', metrica: 'cantidad', periodo: 'semana', meta: 4 });
  cont.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => form(xs.find((o) => o.id === b.dataset.id)); });
  function form(o) {
    const F = { distancia: 1000, tiempo: 3600, cantidad: 1, subida: 1, carga: 1 }; const U = { distancia: 'km', tiempo: 'hours', cantidad: 'times', subida: 'm', carga: 'points' };
    const h = hoja(o.id ? 'Edit goal' : 'New goal', `<form class="form"><label>Sport${sel('grupo', { todos: 'All', ...GRUPOS }, o.grupo)}</label><label>Measure${sel('metrica', Object.fromEntries(Object.entries(METRICAS).map(([k, m]) => [k, m.nombre])), o.metrica)}</label><label>Every${sel('periodo', { semana: 'Week', mes: 'Month', anio: 'Year' }, o.periodo)}</label><label>Target <output>${U[o.metrica]}</output><input type="number" name="meta" min="0.1" step="any" required value="${o.meta / F[o.metrica]}" inputmode="decimal"></label><div class="acciones"><button class="btn">Save</button>${o.id ? '<button type="button" class="btn peligro" data-b>Delete</button>' : ''}</div></form>`);
    const f = h.el.querySelector('form'); f.metrica.onchange = () => { f.querySelector('output').textContent = U[f.metrica.value]; };
    f.onsubmit = async (e) => { e.preventDefault(); const v = datosForm(f); await D.guardarObjetivo({ id: o.id, ...v, meta: Number(v.meta) * F[v.metrica] }); h.cerrar(); };
    h.el.querySelector('[data-b]')?.addEventListener('click', async () => { if (await confirmar('Delete goal', 'Your activities don’t change.', 'Delete')) { await D.borrarDe('objetivos', o.id); h.cerrar(); } });
  }
}

export function equipo(cont) {
  const acts = D.actividades(); const E = D.equipo();
  cont.innerHTML = `${volver('Gear', '<button class="btn" data-n>Add</button>')}${E.map((e) => { const u = usoEquipo(e, acts, E); const k = u.metros / 1000; const p = e.limite ? k / e.limite : 0; return `<button class="bloque clic objetivo g-${e.grupo}" data-id="${e.id}"><div><b>${esc(e.nombre)}</b><span>${n(k, 0)} km${e.limite ? ` of ${n(e.limite)}` : ''} · ${u.cantidad} ${u.cantidad === 1 ? 'activity' : 'activities'}${e.retirado ? ' · retired' : ''}</span></div>${e.limite ? `<div class="medidor"><i style="width:${Math.min(100, p * 100)}%"></i></div>${p >= 0.9 ? `<small>${p >= 1 ? 'Past' : 'Close to'} its limit: check the wear.</small>` : ''}` : ''}</button>`; }).join('') || '<p class="vacio">Add your shoes or bike to track their mileage.</p>'}`;
  cont.querySelector('[data-n]').onclick = () => form({ grupo: 'correr', predeterminado: true, limite: 700, desde: isoDe(hoyDia()) });
  cont.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => form(E.find((e) => e.id === b.dataset.id)); });
  function form(e) {
    const h = hoja(e.id ? 'Edit gear' : 'Add gear', `<form class="form"><label>Name<input name="nombre" required maxlength="60" value="${esc(e.nombre || '')}"></label><label>Used for${sel('grupo', GRUPOS, e.grupo)}</label><div class="par"><label>Previous km<input type="number" name="kmPrevios" min="0" step="any" value="${e.kmPrevios || 0}"></label><label>Alert at (km)<input type="number" name="limite" min="0" value="${e.limite || ''}"></label></div><label>In use since<input type="date" name="desde" value="${e.desde || ''}"></label><label>Retired on<input type="date" name="retirado" value="${e.retirado || ''}"></label><label class="check"><input type="checkbox" name="predeterminado"${e.predeterminado ? ' checked' : ''}> Use by default for this sport</label><div class="acciones"><button class="btn">Save</button>${e.id ? '<button type="button" class="btn peligro" data-b>Delete</button>' : ''}</div></form>`);
    const f = h.el.querySelector('form');
    f.onsubmit = async (x) => { x.preventDefault(); const v = datosForm(f); if (!v.nombre.trim()) { aviso('Give it a name.', true); return; } await D.guardarEquipo({ id: e.id, nombre: v.nombre.trim(), grupo: v.grupo, kmPrevios: Number(v.kmPrevios) || 0, limite: Number(v.limite) || null, desde: v.desde || null, retirado: v.retirado || null, predeterminado: Boolean(v.predeterminado) }); h.cerrar(); };
    h.el.querySelector('[data-b]')?.addEventListener('click', async () => { if (await confirmar('Delete gear', 'Its activities are kept, with no gear assigned.', 'Delete')) { await D.borrarDe('equipo', e.id); h.cerrar(); } });
  }
}

let grupoMapa = 'todos';
export function mapa(cont) {
  const pintar = () => {
    const xs = delGrupo(D.actividades(), grupoMapa).filter((a) => a.linea);
    cont.innerHTML = `${volver('Route map')}${segmento('g', { todos: 'All', correr: 'Run', bici: 'Ride', nadar: 'Open water', otros: 'Other' }, grupoMapa)}<div class="m-g"></div><p class="tenue">${xs.length} routes. The brightest stretches are the ones you repeat most.</p>`;
    if (!xs.length) return;
    const ls = xs.map((a) => ({ pts: decodificar(a.linea), clase: 'calor' }));
    // Encuadra la zona con más recorridos, no todo el país
    const cerca = ls.map((l) => ls.filter((q) => Math.abs(q.pts[0][0] - l.pts[0][0]) < 0.2 && Math.abs(q.pts[0][1] - l.pts[0][1]) < 0.2)).sort((p, q) => q.length - p.length)[0];
    cont.querySelector('.m-g').append(crearMapa(ls, { alto: Math.max(360, innerHeight - 330), encuadrar: cerca.flatMap((l) => l.pts) }).el);
  };
  if (!cont.dataset.map) { cont.dataset.map = 1; alSegmento(cont, (s, v) => { if (location.hash === '#/mapa') { grupoMapa = v; pintar(); } }); }
  pintar();
}

export function importar(cont) {
  cont.innerHTML = `${volver('Import files')}<section class="bloque"><p>Choose one or more <b>.fit</b>, <b>.fit.gz</b> or <b>.gpx</b> files. If an activity already exists (same start time), it’s skipped.</p><label class="btn">Choose files<input type="file" class="oculto" multiple accept=".fit,.gpx,.gz,application/octet-stream"></label><ul class="res-imp"></ul></section>`;
  const ul = cont.querySelector('.res-imp');
  cont.querySelector('input').onchange = async (e) => {
    for (const f of e.target.files) {
      const li = document.createElement('li'); li.textContent = `${f.name}: reading…`; ul.append(li);
      try {
        let b = f; let nom = f.name.toLowerCase(); if (nom.endsWith('.gz')) { b = await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); nom = nom.slice(0, -3); }
        const { resumen, serie } = nom.endsWith('.gpx') ? procesarGpx(await b.text()) : procesarFit(leerFit(await b.arrayBuffer()));
        if (D.ocultas().some((a) => Math.abs(a.inicio - resumen.inicio) < 120)) { li.textContent = `${f.name}: you hid this activity, restore it in Settings`; continue; }
        if (D.actividades().some((a) => Math.abs(a.inicio - resumen.inicio) < 120)) { li.textContent = `${f.name}: already exists, skipped`; continue; }
        await D.crear({ ...resumen, nombre: resumen.nombre || f.name.replace(/\.(fit|gpx)(\.gz)?$/i, ''), fuente: 'archivo' }, serie); li.textContent = `${f.name}: imported`;
      } catch (x) { console.warn(x); li.textContent = `${f.name}: couldn’t read this file. Is it a complete .fit or .gpx?`; li.className = 'mal'; }
    }
  };
}

function enlaceCoros(e) {
  if (e.conexion !== 'esperando' || !e.enlace || e.vence < Date.now()) return '';
  let u = null; try { u = new URL(e.enlace); } catch { /* enlace dañado */ }
  const ok = u?.protocol === 'https:' && /(^|\.)coros\.com$/.test(u.hostname);
  return `<div class="franja"><p>${ok ? 'Sign in to Coros and authorize. You’ll come back to Suna when done.' : `Coros sent a link to a site I don’t recognize (${esc(u?.host || 'invalid address')}). Don’t open it without checking.`}</p>${ok ? `<a class="btn" href="${esc(e.enlace)}">Authorize in Coros</a>` : ''}</div>`;
}

/** Al cambiar la sincronización solo se renuevan los dos pasos: el resto de la pantalla (zonas a medio escribir, foco) no se toca. */
export function refrescarPasos(vista) {
  const t = document.createElement('div'); ajustes(t);
  const viejos = vista.querySelectorAll('.paso'); const nuevos = t.querySelectorAll('.paso');
  viejos.forEach((v, i) => {
    if (v.isEqualNode(nuevos[i]) || (i === 0 && v.classList.contains('listo') === nuevos[0].classList.contains('listo'))) return;
    const foco = v.contains(document.activeElement); v.replaceWith(nuevos[i]);
    if (foco) { nuevos[i].tabIndex = -1; nuevos[i].focus({ preventScroll: true }); }
  });
}

export function ajustes(cont) {
  const c = D.configuracion(); const e = D.estadoCoros(); const z = D.ajuste('zonas'); const oc = D.ocultas();
  const activa = e.conexion === 'activa'; const enlace = enlaceCoros(e); const espera = D.sync.coros;
  const crear = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: 'Suna', expires_in: 366, contents: 'write', actions: 'write' })}`;
  const paso = (num, titulo, listo, cuerpo) => `<section class="bloque paso${listo ? ' listo' : ''}"><h2><span>${listo ? '✓' : num}</span>${titulo}</h2>${cuerpo}</section>`;
  const formRepo = `<form class="form" data-repo><label>Repository<input name="repo" value="${esc(c.repo || 'JonathanDi/suna-data')}" autocapitalize="off" autocomplete="off" spellcheck="false" required></label><label>GitHub access token<input name="token" type="password" autocomplete="off" placeholder="${c.token ? 'Saved on this device' : 'github_pat_…'}"></label><div class="acciones"><button class="btn${c.repo ? ' sec' : ''}">${c.repo ? 'Update' : 'Connect GitHub'}</button>${c.repo ? '<button type="button" class="btn sec" data-off>Disconnect</button>' : ''}</div></form>`;
  const pasosClave = `<ol class="pasos"><li><a href="${crear}" target="_blank" rel="noopener">Create the token on GitHub</a>. Under <i>Repository access</i> pick only <b>suna-data</b>.</li><li>Check that Contents and Actions say <i>Read and write</i>.</li><li>Copy it and paste it here. It stays on this device.</li></ol>`;
  cont.innerHTML = `${volver('Settings')}<div class="rejilla dos-c">
    ${paso(1, 'Your data on GitHub', c.repo, c.repo ? `<p>Connected to <b>${esc(c.repo)}</b>.</p><details><summary>Change token or disconnect</summary>${pasosClave}${formRepo}</details>` : `<p>Suna stores everything in your private repository, for free.</p>${pasosClave}${formRepo}`)}
    ${paso(2, 'Coros workouts', activa, !c.repo ? '<p class="tenue">Unlocks once step 1 is done.</p>' : `<p>${espera === 'conectar' ? 'Preparing the Coros link. Usually under a minute; keep Suna open.' : espera ? 'Fetching your workouts. It may take a few minutes.' : activa ? `Connected. Last check: ${e.ultima ? new Date(e.ultima).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'pending'}. It checks on its own several times a day.` : enlace ? '' : 'Bring in your workouts automatically.'}${!espera && e.faltan ? ` ${e.faltan} still to complete; Coros delivers about 45 a day.` : ''}</p>${e.error && !espera ? `<p class="mal">${esc(e.error)}</p>` : ''}${espera ? '' : enlace}<div class="acciones"><button class="btn${enlace && !espera ? ' sec' : ''}"${espera ? ' disabled' : ''} data-co="${activa ? 'sincronizar' : 'conectar'}">${espera ? 'Waiting…' : activa ? 'Fetch new activities now' : enlace ? 'Request another link' : 'Connect Coros'}</button></div>${activa && !espera ? '<details><summary>Connection problems</summary><button class="btn sec" data-co="conectar">Authorize again</button></details>' : ''}`)}
    <section class="bloque"><h2>Heart rate zones</h2><form class="form" data-zonas><div class="par">${z.map((v, i) => `<label>Z${i + 2} from<input type="number" name="z${i}" value="${v}" min="60" max="230" required></label>`).join('')}</div><p class="tenue">Set them from your threshold: Z5 starts just above it.</p><button class="btn sec">Save zones</button></form></section>
    <section class="bloque"><h2>Appearance</h2>${segmento('tema', { auto: 'Auto', claro: 'Light', oscuro: 'Dark' }, D.ajuste('tema'))}<h2>Backup</h2><p class="tenue">Your data already lives in your repository. This downloads a copy of the summaries and your notes.</p><button class="btn sec" data-resp>Download backup</button></section>
    ${oc.length ? `<section class="bloque"><h2>Hidden activities</h2><ul class="filas">${oc.map((a) => `<li><span class="f-n">${esc(a.nombre)}</span><button class="btn sec" data-ver="${a.id}">Restore</button></li>`).join('')}</ul></section>` : ''}</div>`;
  cont.querySelector('[data-repo]').onsubmit = async (x) => { x.preventDefault(); const v = datosForm(x.target); if (!v.token.trim() && !c.token) { aviso('Paste the access token to continue.', true); x.target.token.focus(); return; } const b = x.target.querySelector('button'); b.disabled = true; try { await D.configurar(v.repo.trim(), v.token.trim() || c.token || ''); aviso('GitHub connected. Now Coros.'); if (location.hash === '#/ajustes') ajustes(cont.isConnected ? cont : document.querySelector('.p-ajustes')); } catch (y) { aviso(y.message, true); b.disabled = false; } };
  cont.querySelector('[data-off]')?.addEventListener('click', async () => { if (await confirmar('Disconnect', 'The token is forgotten on this device. Your data stays in the repository.', 'Disconnect')) { await D.configurar('', ''); ajustes(cont); } });
  cont.querySelectorAll('[data-co]').forEach((b) => { b.onclick = async () => {
        try {
      const r = await D.pedirCoros(b.dataset.co); aviso(r.conexion === 'esperando' ? 'Ready: now authorize in Coros' : 'Coros is up to date');
    } catch (y) { aviso(y.message, true); }
  }; });
  cont.querySelector('[data-zonas]').onsubmit = async (x) => { x.preventDefault(); const v = Object.values(datosForm(x.target)).map(Number); if (v.some((q, i) => i && q <= v[i - 1])) { aviso('Each zone must start higher than the one before.', true); return; } await D.ajustar('zonas', v); aviso('Zones saved'); };
  cont.querySelectorAll('[data-seg=tema] button').forEach((b) => { b.onclick = async () => { await D.ajustar('tema', b.dataset.v); document.querySelector(`[data-seg=tema] [data-v=${D.ajuste('tema')}]`)?.focus({ preventScroll: true }); }; });
  cont.querySelector('[data-resp]').onclick = async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await D.respaldo())], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = `suna-${isoDe(hoyDia())}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  cont.querySelectorAll('[data-ver]').forEach((b) => { b.onclick = async () => { await D.editar(b.dataset.ver, { oculta: false }); ajustes(cont); }; });
}
export { editarActividad };
