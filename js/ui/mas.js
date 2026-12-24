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

const volver = (t, extra = '') => `<div class="titulo"><a class="redondo" href="#/mas" aria-label="Volver">${icono('atras')}</a><h1>${t}</h1>${extra}</div>`;
const sel = (nombre, ops, v) => `<select name="${nombre}">${Object.entries(ops).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;

export function mas(cont) {
  const it = [...(disponible() ? [['anual', `Tu ${new Date().getFullYear()}`, 'El resumen de tu año, listo para compartir. Solo en diciembre']] : []), ['plan', 'Plan de entrenamiento', 'Lo programado en Coros y lo que ya hiciste'], ['objetivos', 'Objetivos', 'Metas por semana, mes o año'], ['equipo', 'Equipo', 'Tenis y bicis, con sus kilómetros'], ['mapa', 'Mapa de recorridos', 'Todas tus rutas juntas'], ['importar', 'Importar archivos', 'FIT o GPX de otro reloj o app'], ['ajustes', 'Ajustes', 'Coros, repositorio, zonas y tema']];
  cont.innerHTML = `<div class="titulo"><h1>Más</h1></div><ul class="menu">${it.map(([h, t, s]) => `<li><a href="#/${h}"><span><b>${t}</b><small>${s}</small></span>${icono('adelante')}</a></li>`).join('')}</ul>`;
}

export function objetivos(cont) {
  const acts = D.actividades(); const xs = D.objetivos();
  cont.innerHTML = `${volver('Objetivos', '<button class="btn" data-n>Nuevo</button>')}${xs.map((o) => `<button class="bloque clic" data-id="${o.id}">${tiraObjetivo(o, acts)}</button>`).join('') || '<p class="vacio">Aún no tienes objetivos.</p>'}<p class="tenue">La marca vertical es donde deberías ir hoy para llegar a tiempo.</p>`;
  cont.querySelector('[data-n]').onclick = () => form({ grupo: 'nadar', metrica: 'cantidad', periodo: 'semana', meta: 4 });
  cont.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => form(xs.find((o) => o.id === b.dataset.id)); });
  function form(o) {
    const F = { distancia: 1000, tiempo: 3600, cantidad: 1, subida: 1, carga: 1 }; const U = { distancia: 'km', tiempo: 'horas', cantidad: 'veces', subida: 'm', carga: 'puntos' };
    const h = hoja(o.id ? 'Editar objetivo' : 'Nuevo objetivo', `<form class="form"><label>Deporte${sel('grupo', { todos: 'Todos', ...GRUPOS }, o.grupo)}</label><label>Medida${sel('metrica', Object.fromEntries(Object.entries(METRICAS).map(([k, m]) => [k, m.nombre])), o.metrica)}</label><label>Cada${sel('periodo', { semana: 'Semana', mes: 'Mes', anio: 'Año' }, o.periodo)}</label><label>Meta <output>${U[o.metrica]}</output><input type="number" name="meta" min="0.1" step="any" required value="${o.meta / F[o.metrica]}" inputmode="decimal"></label><div class="acciones"><button class="btn">Guardar</button>${o.id ? '<button type="button" class="btn peligro" data-b>Eliminar</button>' : ''}</div></form>`);
    const f = h.el.querySelector('form'); f.metrica.onchange = () => { f.querySelector('output').textContent = U[f.metrica.value]; };
    f.onsubmit = async (e) => { e.preventDefault(); const v = datosForm(f); await D.guardarObjetivo({ id: o.id, ...v, meta: Number(v.meta) * F[v.metrica] }); h.cerrar(); };
    h.el.querySelector('[data-b]')?.addEventListener('click', async () => { if (await confirmar('Eliminar objetivo', 'Tus actividades no cambian.', 'Eliminar')) { await D.borrarDe('objetivos', o.id); h.cerrar(); } });
  }
}

export function equipo(cont) {
  const acts = D.actividades(); const E = D.equipo();
  cont.innerHTML = `${volver('Equipo', '<button class="btn" data-n>Agregar</button>')}${E.map((e) => { const u = usoEquipo(e, acts, E); const k = u.metros / 1000; const p = e.limite ? k / e.limite : 0; return `<button class="bloque clic objetivo g-${e.grupo}" data-id="${e.id}"><div><b>${esc(e.nombre)}</b><span>${n(k, 0)} km${e.limite ? ` de ${n(e.limite)}` : ''} · ${u.cantidad} actividades${e.retirado ? ' · retirado' : ''}</span></div>${e.limite ? `<div class="medidor"><i style="width:${Math.min(100, p * 100)}%"></i></div>${p >= 0.9 ? `<small>${p >= 1 ? 'Pasó' : 'Está cerca de'} su límite: revisa el desgaste.</small>` : ''}` : ''}</button>`; }).join('') || '<p class="vacio">Agrega tus tenis o tu bici para saber cuántos kilómetros llevan.</p>'}`;
  cont.querySelector('[data-n]').onclick = () => form({ grupo: 'correr', predeterminado: true, limite: 700, desde: isoDe(hoyDia()) });
  cont.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => form(E.find((e) => e.id === b.dataset.id)); });
  function form(e) {
    const h = hoja(e.id ? 'Editar equipo' : 'Agregar equipo', `<form class="form"><label>Nombre<input name="nombre" required maxlength="60" value="${esc(e.nombre || '')}"></label><label>Se usa en${sel('grupo', GRUPOS, e.grupo)}</label><div class="par"><label>Km previos<input type="number" name="kmPrevios" min="0" step="any" value="${e.kmPrevios || 0}"></label><label>Avisar a los (km)<input type="number" name="limite" min="0" value="${e.limite || ''}"></label></div><label>En uso desde<input type="date" name="desde" value="${e.desde || ''}"></label><label>Retirado el<input type="date" name="retirado" value="${e.retirado || ''}"></label><label class="check"><input type="checkbox" name="predeterminado"${e.predeterminado ? ' checked' : ''}> Usar por defecto en este deporte</label><div class="acciones"><button class="btn">Guardar</button>${e.id ? '<button type="button" class="btn peligro" data-b>Eliminar</button>' : ''}</div></form>`);
    const f = h.el.querySelector('form');
    f.onsubmit = async (x) => { x.preventDefault(); const v = datosForm(f); await D.guardarEquipo({ id: e.id, nombre: v.nombre.trim(), grupo: v.grupo, kmPrevios: Number(v.kmPrevios) || 0, limite: Number(v.limite) || null, desde: v.desde || null, retirado: v.retirado || null, predeterminado: Boolean(v.predeterminado) }); h.cerrar(); };
    h.el.querySelector('[data-b]')?.addEventListener('click', async () => { if (await confirmar('Eliminar equipo', 'Sus actividades se conservan, sin equipo asignado.', 'Eliminar')) { await D.borrarDe('equipo', e.id); h.cerrar(); } });
  }
}

let grupoMapa = 'todos';
export function mapa(cont) {
  const pintar = () => {
    const xs = delGrupo(D.actividades(), grupoMapa).filter((a) => a.linea);
    cont.innerHTML = `${volver('Mapa de recorridos')}${segmento('g', { todos: 'Todas', correr: 'Carrera', bici: 'Bicicleta', nadar: 'Aguas abiertas', otros: 'Otros' }, grupoMapa)}<div class="m-g"></div><p class="tenue">${xs.length} recorridos. Los tramos más intensos son los que más repites.</p>`;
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
  cont.innerHTML = `${volver('Importar archivos')}<section class="bloque"><p>Elige uno o varios archivos <b>.fit</b>, <b>.fit.gz</b> o <b>.gpx</b>. Si una actividad ya existe (misma hora de inicio), se omite.</p><label class="btn">Elegir archivos<input type="file" class="oculto" multiple accept=".fit,.gpx,.gz,application/octet-stream"></label><ul class="res-imp"></ul></section>`;
  const ul = cont.querySelector('.res-imp');
  cont.querySelector('input').onchange = async (e) => {
    for (const f of e.target.files) {
      const li = document.createElement('li'); li.textContent = `${f.name}: leyendo…`; ul.append(li);
      try {
        let b = f; let nom = f.name.toLowerCase(); if (nom.endsWith('.gz')) { b = await new Response(f.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); nom = nom.slice(0, -3); }
        const { resumen, serie } = nom.endsWith('.gpx') ? procesarGpx(await b.text()) : procesarFit(leerFit(await b.arrayBuffer()));
        if (D.actividades().some((a) => Math.abs(a.inicio - resumen.inicio) < 120)) { li.textContent = `${f.name}: ya existe, se omitió`; continue; }
        await D.crear({ nombre: resumen.nombre || f.name.replace(/\.(fit|gpx)(\.gz)?$/i, ''), ...resumen, fuente: 'archivo' }, serie); li.textContent = `${f.name}: importada`;
      } catch (x) { li.textContent = `${f.name}: ${x.message}`; li.className = 'mal'; }
    }
  };
}

function enlaceCoros(e) {
  if (e.conexion !== 'esperando' || !e.enlace || e.vence < Date.now()) return '';
  let u = null; try { u = new URL(e.enlace); } catch { /* enlace dañado */ }
  const ok = u?.protocol === 'https:' && /(^|\.)coros\.com$/.test(u.hostname);
  return `<div class="franja"><p>${ok ? 'Inicia sesión en Coros y autoriza. Al terminar volverás a Suna.' : `Coros envió un enlace a un sitio que no reconozco (${esc(u?.host || 'dirección no válida')}). No lo abras sin comprobarlo.`}</p>${ok ? `<a class="btn" href="${esc(e.enlace)}">Autorizar en Coros</a>` : ''}</div>`;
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
  const formRepo = `<form class="form" data-repo><label>Repositorio<input name="repo" value="${esc(c.repo || 'JonathanDi/suna-data')}" autocapitalize="off" autocomplete="off" spellcheck="false" required></label><label>Clave de acceso de GitHub (token)<input name="token" type="password" autocomplete="off" placeholder="${c.token ? 'Guardada en este dispositivo' : 'github_pat_…'}"></label><div class="acciones"><button class="btn${c.repo ? ' sec' : ''}">${c.repo ? 'Actualizar' : 'Conectar GitHub'}</button>${c.repo ? '<button type="button" class="btn sec" data-off>Desconectar</button>' : ''}</div></form>`;
  const pasosClave = `<ol class="pasos"><li><a href="${crear}" target="_blank" rel="noopener">Crea la clave en GitHub</a>. En <i>Repository access</i> elige solo <b>suna-data</b>.</li><li>Comprueba que Contents y Actions digan <i>Read and write</i>.</li><li>Cópiala y pégala aquí. Se queda en este dispositivo.</li></ol>`;
  cont.innerHTML = `${volver('Ajustes')}<div class="rejilla dos-c">
    ${paso(1, 'Tus datos en GitHub', c.repo, c.repo ? `<p>Conectado a <b>${esc(c.repo)}</b>.</p><details><summary>Cambiar la clave o desconectar</summary>${pasosClave}${formRepo}</details>` : `<p>Suna guarda todo en tu repositorio privado, gratis.</p>${pasosClave}${formRepo}`)}
    ${paso(2, 'Entrenamientos de Coros', activa, !c.repo ? '<p class="tenue">Se activa al terminar el paso 1.</p>' : `<p>${espera === 'conectar' ? 'Preparando el enlace de Coros. Suele tardar menos de un minuto; deja Suna abierta.' : espera ? 'Trayendo tus entrenamientos. Puede tardar unos minutos.' : activa ? `Conectado. Última consulta: ${e.ultima ? new Date(e.ultima).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : 'pendiente'}. Se consulta sola varias veces al día.` : enlace ? '' : 'Trae tus entrenamientos automáticamente.'}${!espera && e.faltan ? ` Faltan ${e.faltan} por completar; Coros entrega unas 45 al día.` : ''}</p>${e.error && !espera ? `<p class="mal">${esc(e.error)}</p>` : ''}${espera ? '' : enlace}<div class="acciones"><button class="btn${enlace && !espera ? ' sec' : ''}"${espera ? ' disabled' : ''} data-co="${activa ? 'sincronizar' : 'conectar'}">${espera ? 'Esperando…' : activa ? 'Traer lo nuevo ahora' : enlace ? 'Pedir otro enlace' : 'Conectar Coros'}</button></div>${activa && !espera ? '<details><summary>Problemas con la conexión</summary><button class="btn sec" data-co="conectar">Volver a autorizar</button></details>' : ''}`)}
    <section class="bloque"><h2>Zonas de pulso</h2><form class="form" data-zonas><div class="par">${z.map((v, i) => `<label>Z${i + 2} desde<input type="number" name="z${i}" value="${v}" min="60" max="230" required></label>`).join('')}</div><p class="tenue">Ajústalas con tu umbral: Z5 empieza justo por encima.</p><button class="btn sec">Guardar zonas</button></form></section>
    <section class="bloque"><h2>Apariencia</h2>${segmento('tema', { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' }, D.ajuste('tema'))}<h2>Respaldo</h2><p class="tenue">Tus datos ya quedan en tu repositorio. Esto descarga una copia de los resúmenes y tus notas.</p><button class="btn sec" data-resp>Descargar copia</button></section>
    ${oc.length ? `<section class="bloque"><h2>Actividades ocultas</h2><ul class="filas">${oc.map((a) => `<li><span class="f-n">${esc(a.nombre)}</span><button class="btn sec" data-ver="${a.id}">Recuperar</button></li>`).join('')}</ul></section>` : ''}</div>`;
  cont.querySelector('[data-repo]').onsubmit = async (x) => { x.preventDefault(); const v = datosForm(x.target); if (!v.token.trim() && !c.token) { aviso('Pega la clave de acceso para continuar.', true); x.target.token.focus(); return; } const b = x.target.querySelector('button'); b.disabled = true; try { await D.configurar(v.repo.trim(), v.token.trim() || c.token || ''); aviso('GitHub conectado. Sigue con Coros.'); if (location.hash === '#/ajustes') ajustes(cont.isConnected ? cont : document.querySelector('.p-ajustes')); } catch (y) { aviso(y.message, true); b.disabled = false; } };
  cont.querySelector('[data-off]')?.addEventListener('click', async () => { if (await confirmar('Desconectar', 'Se olvida la clave en este dispositivo. Tus datos siguen en el repositorio.', 'Desconectar')) { await D.configurar('', ''); ajustes(cont); } });
  cont.querySelectorAll('[data-co]').forEach((b) => { b.onclick = async () => {
        try {
      const r = await D.pedirCoros(b.dataset.co); aviso(r.conexion === 'esperando' ? 'Listo: ahora autoriza en Coros' : 'Coros al día');
    } catch (y) { aviso(y.message, true); }
  }; });
  cont.querySelector('[data-zonas]').onsubmit = async (x) => { x.preventDefault(); const v = Object.values(datosForm(x.target)).map(Number); if (v.some((q, i) => i && q <= v[i - 1])) { aviso('Cada zona debe empezar más arriba que la anterior.', true); return; } await D.ajustar('zonas', v); aviso('Zonas guardadas'); };
  cont.querySelectorAll('[data-seg=tema] button').forEach((b) => { b.onclick = async () => { await D.ajustar('tema', b.dataset.v); document.querySelector(`[data-seg=tema] [data-v=${D.ajuste('tema')}]`)?.focus({ preventScroll: true }); }; });
  cont.querySelector('[data-resp]').onclick = async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await D.respaldo())], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = `suna-${isoDe(hoyDia())}.json`; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  cont.querySelectorAll('[data-ver]').forEach((b) => { b.onclick = async () => { await D.editar(b.dataset.ver, { oculta: false }); ajustes(cont); }; });
}
export { editarActividad };
