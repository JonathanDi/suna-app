import * as D from '../datos.js';
import { deporte, DEPORTES } from '../deportes.js';
import { decodificar } from '../procesar.js';
import { equipoDe, zonas, distanciaCorregida, logros } from '../calculos.js';
import { esc, nodo, icono, iconoDep, dist, dur, ritmo, cuando, n, hoja, aviso, datosForm, confirmar } from './base.js';
import { crearMapa } from './mapa.js';
import { lineas } from './graficas.js';
import { datosClave, NOMBRE_PUESTO, cargarFotos } from './inicio.js';
import { abrirCompartir } from './compartir.js';

const ESF = ['', 'Muy suave', 'Suave', 'Suave', 'Moderado', 'Moderado', 'Algo duro', 'Duro', 'Muy duro', 'Muy duro', 'Máximo'];

export async function detalle(cont, id) {
  const a = D.actividad(id); const acts = D.actividades();
  if (!a) { cont.innerHTML = '<p class="vacio">Esta actividad no existe o está oculta.</p>'; return; }
  const g = deporte(a.deporte).grupo; const eq = equipoDe(a, D.equipo()); const L = logros(a, acts); const corr = distanciaCorregida(a);
  const otros = [
    ['Pulso medio', a.fcMedia && `${a.fcMedia} lpm`], ['Pulso máximo', a.fcMax && `${a.fcMax} lpm`], ['Carga', a.carga && n(a.carga)], ['Enfoque', a.enfoque], ['Efecto aeróbico', a.te && n(a.te, 1)],
    ['Desnivel', a.subida != null && a.linea && `${n(a.subida)} m`], ['Calorías', a.kcal && n(a.kcal)], ['Cadencia', a.cad && g !== 'otros' && `${a.cad} ${g === 'correr' ? 'ppm' : g === 'nadar' ? 'brazadas/min' : 'rpm'}`], ['Potencia', a.pot && `${a.pot} W`],
    ['SWOLF', a.swolf], ['Piscina', a.piscina && `${a.piscina} m`], [g === 'nadar' ? 'Agua' : 'Temperatura', a.temp && `${a.temp} °C`], ['Tiempo total', a.total && a.total - a.duracion > 20 && dur(a.total)], ['Nadando', a.activo && a.piscina && dur(a.activo)], ['Esfuerzo', a.esfuerzo && `${a.esfuerzo}/10, ${ESF[a.esfuerzo].toLowerCase()}`], ['Equipo', eq && esc(eq.nombre)],
  ].filter((x) => x[1]);
  cont.innerHTML = `<article class="detalle g-${g}"><div class="titulo"><a class="redondo" href="#/actividades" data-volver aria-label="Volver">${icono('atras')}</a>${iconoDep(a.deporte)}<div class="t-t"><h1>${esc(a.nombre)}</h1><p>${esc(cuando(a))}</p></div></div>
    <div class="acciones"><button class="btn" data-a="compartir">${icono('compartir')} Compartir</button><button class="btn sec" data-a="foto">${icono('foto')} Agregar foto</button><button class="btn sec" data-a="editar">${icono('editar')} Editar</button><input type="file" accept="image/*" multiple hidden></div>
    ${a.nota ? `<p class="nota grande">${esc(a.nota)}</p>` : ''}
    <dl class="claves grandes">${datosClave(a).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${corr ? `<div class="franja"><p>El reloj contó mal ${[a.dobles && `${a.dobles} ${a.dobles > 1 ? 'giros que no vio' : 'giro que no vio'}`, a.falsos && `${a.falsos} de más`].filter(Boolean).join(' y ')}. ${a.distanciaReloj ? `Ya está corregida (el reloj marcó ${n(a.distanciaReloj)} m).` : `Nadaste cerca de ${n(corr)} m.`}</p><button class="btn sec" data-a="corregir">${a.distanciaReloj ? 'Volver a la del reloj' : 'Corregir distancia'}</button></div>` : ''}
    <div class="fotos">${(a.fotos || []).map((f) => `<button type="button" class="foto" data-foto="${esc(f)}" aria-label="Ver foto"></button>`).join('')}</div>
    <div data-mapa></div>
    ${otros.length ? `<dl class="datos">${otros.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
    ${a.mejores ? `<section class="bloque"><h2>Mejores tramos de esta sesión</h2><ul class="tramos">${Object.entries(a.mejores).map(([k, t]) => { const p = L.find((x) => x.nombre === k)?.puesto; return `<li><span>${k}</span><b>${dur(t)}</b>${p ? `<em>${NOMBRE_PUESTO[p]}</em>` : ''}</li>`; }).join('')}</ul></section>` : ''}
    <div data-serie>${a.detalle ? '<p class="tenue">Cargando gráficas…</p>' : a.fuente === 'coros' ? '<p class="tenue">El detalle (ruta, gráficas y parciales) aún no ha llegado de Coros. Coros entrega hasta 50 archivos al día, así que el historial se completa en varios días.</p>' : ''}</div></article>`;
  cargarFotos(cont);
  cont.querySelector('[data-volver]').onclick = (e) => { if (history.length > 1 && document.referrer !== '' || history.state?.interno) { e.preventDefault(); history.back(); } };
  const entrada = cont.querySelector('input[type=file]');
  cont.querySelector('.acciones').addEventListener('click', (e) => { const q = e.target.closest('[data-a]')?.dataset.a; if (q === 'compartir') abrirCompartir(a); if (q === 'foto') entrada.click(); if (q === 'editar') editarActividad(a); });
  entrada.onchange = async () => { try { for (const f of entrada.files) await D.agregarFoto(a.id, await reducir(f)); aviso('Foto agregada'); } catch (e) { aviso(e.message, true); } };
  cont.querySelector('[data-a=corregir]')?.addEventListener('click', () => D.editar(a.id, { distancia: a.distanciaReloj ? null : corr }));
  cont.querySelectorAll('.fotos .foto').forEach((b) => { b.onclick = async () => { const h = hoja('Foto', `<img class="foto-grande" src="${await D.urlFoto(b.dataset.foto)}" alt=""><div class="acciones"><button class="btn peligro" data-q>Quitar foto</button></div>`, { ancha: true }); h.el.querySelector('[data-q]').onclick = async () => { await D.editar(a.id, { fotos: a.fotos.filter((f) => f !== b.dataset.foto) }); h.cerrar(); }; }; });

  let mapa = null;
  const s = await D.serie(a).catch((e) => { aviso(e.message, true); return null; });
  if (!cont.querySelector('[data-serie]')) return;
  const pts = s?.lat ? s.lat.map((x, i) => [x, s.lng[i]]).filter((p) => p[0] != null) : a.linea ? decodificar(a.linea) : null;
  if (pts?.length > 1) { mapa = crearMapa([{ pts, clase: 'trazo' }], { alto: innerWidth > 900 ? 380 : 280, extremos: true }); cont.querySelector('[data-mapa]').append(mapa.el); }
  const zona = cont.querySelector('[data-serie]'); if (!s) { if (a.detalle) zona.innerHTML = '<p class="tenue">No hay gráficas disponibles sin conexión.</p>'; return; }
  zona.replaceChildren(...graficasDe(a, s, mapa), ...tablasDe(a, s));
}

function suave(xs, k) { return xs.map((x, i) => { if (x == null) return null; let t = 0; let c = 0; for (let j = Math.max(0, i - k); j <= Math.min(xs.length - 1, i + k); j++) if (xs[j] != null) { t += xs[j]; c++; } return t / c; }); }

function graficasDe(a, s, mapa) {
  const g = deporte(a.deporte).grupo; const med = deporte(a.deporte).medida; const porDist = s.d && ['correr', 'bici'].includes(g);
  const x = porDist ? s.d.map((d) => d ?? 0) : s.m || s.t; const fx = porDist ? (v) => `${n(v / 1000, 1)} km` : (v) => dur(v);
  const defs = [];
  if (s.vel && med && !s.largos) {
    const v = suave(s.vel, 6); const b = med === 'ritmo100' ? 100 : 1000;
    if (med === 'velocidad') defs.push(['Velocidad', 'dep-lin', v.map((q) => (q == null ? null : q * 3.6)), (q, eje) => `${n(q, eje ? 0 : 1)}${eje ? '' : ' km/h'}`, {}]);
    else { const r = v.map((q) => (q > 0.25 ? b / q : null)); const o = r.filter(Boolean).sort((p, q) => p - q); if (o.length > 10) { const lo = o[Math.floor(o.length * 0.02)]; const hi = o[Math.floor(o.length * 0.95)]; const pasoY = [15, 30, 60, 120, 300].find((k) => (hi - lo) / k <= 4) || 600; defs.push(['Ritmo', 'dep-lin', r, (q, eje) => `${dur(q)}${eje ? '' : b === 100 ? ' /100 m' : ' /km'}`, { invertir: true, pasoY, y: [Math.floor(lo / pasoY) * pasoY, Math.ceil(hi / pasoY) * pasoY] }]); } }
  }
  if (s.fc) defs.push(['Pulso', 'pulso-lin', s.fc, (q, eje) => `${n(q)}${eje ? '' : ' lpm'}`, {}]);
  if (s.alt && a.linea) defs.push(['Altitud', 'alt-lin', suave(s.alt, 3), (q, eje) => `${n(q)}${eje ? '' : ' m'}`, { area: true }]);
  if (s.cad && g === 'correr') defs.push(['Cadencia', 'cad-lin', suave(s.cad.map((c) => (c ? c * 2 : null)), 5), (q, eje) => `${n(q)}${eje ? '' : ' ppm'}`, {}]);
  if (s.pot) defs.push(['Potencia', 'cad-lin', suave(s.pot, 6), (q, eje) => `${n(q)}${eje ? '' : ' W'}`, {}]);
  const gs = [];
  const pasar = (v) => { gs.forEach((q) => q.mostrar(v)); if (mapa) { if (v == null) mapa.senalar(null); else { let i = x.findIndex((q) => q >= v); if (i < 0) i = x.length - 1; mapa.senalar(s.lat[i] != null ? [s.lat[i], s.lng[i]] : null); } } };
  const out = defs.map(([nom, clase, ys, fy, op]) => { const sec = nodo(`<section class="bloque"><h2>${nom}</h2></section>`); const q = lineas([{ nombre: nom, clase, pts: x.map((v, i) => [v, ys[i]]) }], { alto: 150, fx, fy, alPasar: pasar, etiqueta: `${nom} durante la actividad`, ...op }); gs.push(q); sec.append(q); return sec; });
  if (s.fc) {
    const lim = D.ajuste('zonas'); const z = zonas(s, lim); const t = z.reduce((p, q) => p + q, 0) || 1; const nz = ['Recuperación', 'Resistencia', 'Tempo', 'Umbral', 'Máximo'];
    out.push(nodo(`<section class="bloque"><h2>Zonas de pulso</h2><ul class="zonas">${z.map((q, i) => `<li><span>Z${i + 1} ${nz[i]}<small>${i === 0 ? `menos de ${lim[0]}` : i === 4 ? `${lim[3]} o más` : `${lim[i - 1]} a ${lim[i] - 1}`}</small></span><div class="medidor"><i class="z${i + 1}" style="width:${(q / t) * 100}%"></i></div><b>${dur(q)}</b></li>`).join('')}</ul><p class="tenue">Coros entrega el pulso como promedio de cada minuto; los picos cortos no se ven.</p></section>`));
  }
  return out;
}

function tablasDe(a, s) {
  const out = [];
  const tb = (tit, cab, filas, clase = '') => nodo(`<section class="bloque"><h2>${tit}</h2><div class="rodar"><table class="${clase}"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.join('')}</tbody></table></div></section>`);
  if (s.parciales?.length > 1) {
    const v = s.parciales.map((p) => p.d / p.t); const max = Math.max(...v); const bici = deporte(a.deporte).grupo === 'bici';
    let ac = 0;
    out.push(tb(bici ? 'Cada 5 km' : 'Parciales por km', ['Km', 'Ritmo', '', 'Desnivel', 'Pulso'], s.parciales.map((p, i) => { const r = ritmo(p.d, p.t, a.deporte); ac += p.d; return `<tr><td>${p.d > 0.98 * (bici ? 5000 : 1000) ? n(Math.round(ac / 1000)) : n(ac / 1000, 2)}</td><td><b>${r?.v || dur(p.t)}</b></td><td class="t-b"><i style="width:${(v[i] / max) * 100}%"></i></td><td>${p.alt == null ? '–' : `${p.alt > 0 ? '+' : ''}${n(p.alt)} m`}</td><td>${p.fc || '–'}</td></tr>`; }), 'parc'));
  }
  const auto = s.parciales && s.vueltas?.slice(0, -1).every((q) => Math.abs(q.d - 1000) < 5);   // vueltas automáticas de 1 km = parciales
  if (s.vueltas?.length > 1 && !auto) out.push(tb('Vueltas', ['#', 'Distancia', 'Tiempo', 'Ritmo', 'Pulso'], s.vueltas.map((q, i) => { const r = q.d ? ritmo(q.d, q.t, a.deporte) : null; return `<tr class="${q.d ? '' : 'pausa'}"><td>${i + 1}</td><td>${q.d ? dist(q.d, a.deporte) : 'Descanso'}</td><td>${dur(q.t)}</td><td>${r ? `${r.v} ${r.u}` : ''}</td><td>${q.fc || '–'}</td></tr>`; })));
  if (s.largos) {
    const max = Math.max(...s.largos.filter((l) => !l.e && l.t).map((l) => 1 / l.t)); let k = 0;
    out.push(tb('Largos', ['#', 'Tiempo', '', 'Brazadas', 'SWOLF'], s.largos.map((l) => (l.p ? `<tr class="pausa"><td></td><td>${dur(l.p)}</td><td colspan="3">Descanso</td></tr>` : `<tr class="${l.e ? 'raro' : ''}"><td>${++k}</td><td><b>${n(l.t, 1)} s</b></td><td class="t-b"><i style="width:${l.e === 'falso' ? 0 : Math.min(100, (1 / l.t / max) * 100)}%"></i></td><td>${l.b ?? '–'}</td><td>${l.e === 'doble' ? 'Giro no visto' : l.e === 'falso' ? 'Giro de más' : l.b ? Math.round(l.t + l.b) : '–'}</td></tr>`)), 'parc'));
  }
  return out;
}

/** Reduce la foto a 1600 px y JPEG (corrige orientación y elimina la ubicación guardada en la foto). */
export async function reducir(file) {
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('No pude leer esa imagen. Prueba con JPG o PNG.'); });
  const k = Math.min(1, 1600 / Math.max(b.width, b.height)); const c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok) => { c.toBlob(ok, 'image/jpeg', 0.84); });
}

const opcionesDep = (v) => Object.entries(DEPORTES).map(([k, d]) => `<option value="${k}"${k === v ? ' selected' : ''}>${d.nombre}</option>`).join('');
export function editarActividad(a) {
  const nueva = !a; const E = D.equipo(); const eqSel = a?.equipo === undefined ? 'auto' : a.equipo || 'ninguno';
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const h = hoja(nueva ? 'Nueva actividad' : 'Editar actividad', `<form class="form"><label>Título<input name="nombre" maxlength="80" value="${esc(a?.nombre || '')}" ${nueva ? 'placeholder="Natación con Laura"' : ''}></label>
    <label>Deporte<select name="deporte">${opcionesDep(a?.deporte || 'fuerza')}</select></label>
    ${nueva ? `<label>Inicio<input type="datetime-local" name="inicio" value="${ahora}" required></label><div class="par"><label>Horas<input type="number" name="h" min="0" max="48" value="0" inputmode="numeric"></label><label>Minutos<input type="number" name="min" min="0" max="59" value="45" inputmode="numeric"></label></div>` : ''}
    <div class="par"><label>Distancia (m)<input type="number" name="distancia" min="0" step="1" value="${a?.distancia ?? ''}" inputmode="numeric"></label>${nueva ? '<label>Pulso medio<input type="number" name="fcMedia" min="30" max="230" inputmode="numeric"></label>' : ''}</div>
    <label>Nota<textarea name="nota" rows="3" placeholder="Cómo te sentiste, molestias, clima">${esc(a?.nota || '')}</textarea></label>
    <label>Esfuerzo <output>${a?.esfuerzo ? `${a.esfuerzo}/10` : 'sin marcar'}</output><input type="range" name="esfuerzo" min="0" max="10" value="${a?.esfuerzo || 0}"></label>
    <label>Equipo<select name="equipo"><option value="auto"${eqSel === 'auto' ? ' selected' : ''}>Predeterminado del deporte</option><option value="ninguno"${eqSel === 'ninguno' ? ' selected' : ''}>Ninguno</option>${E.map((e) => `<option value="${e.id}"${eqSel === e.id ? ' selected' : ''}>${esc(e.nombre)}</option>`).join('')}</select></label>
    <div class="acciones"><button class="btn">Guardar</button>${nueva ? '' : '<button type="button" class="btn peligro" data-o>Ocultar</button>'}</div></form>`);
  const f = h.el.querySelector('form'); f.esfuerzo.oninput = () => { f.querySelector('output').textContent = Number(f.esfuerzo.value) ? `${f.esfuerzo.value}/10, ${ESF[f.esfuerzo.value].toLowerCase()}` : 'sin marcar'; };
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = datosForm(f);
    const c = { nombre: v.nombre.trim() || deporte(v.deporte).nombre, deporte: v.deporte, nota: v.nota.trim(), esfuerzo: Number(v.esfuerzo), equipo: v.equipo === 'auto' ? undefined : v.equipo === 'ninguno' ? null : v.equipo };
    const d = v.distancia === '' ? null : Number(v.distancia);
    try {
      if (nueva) {
        const duracion = Number(v.h || 0) * 3600 + Number(v.min || 0) * 60; if (!duracion) { aviso('Escribe cuánto duró.', true); return; }
        const t = new Date(v.inicio); const { equipo, ...r } = c;
        const id = await D.crear({ ...r, ...(equipo !== undefined ? { equipo } : {}), inicio: t.getTime() / 1000, tz: -t.getTimezoneOffset(), duracion, total: duracion, distancia: d, fcMedia: Number(v.fcMedia) || null });
        h.cerrar(); location.hash = `#/actividad/${id}`;
      } else {
        if (d !== a.distancia) c.distancia = d === a.distanciaReloj ? null : d;
        await D.editar(a.id, c); h.cerrar(); aviso('Guardado');
      }
    } catch (x) { aviso(x.message, true); }
  };
  h.el.querySelector('[data-o]')?.addEventListener('click', async () => { if (await confirmar('Ocultar actividad', 'Dejará de contar en tus totales y en la racha. Puedes recuperarla en Ajustes.', 'Ocultar')) { await D.editar(a.id, { oculta: true }); h.cerrar(); location.hash = '#/actividades'; } });
}
