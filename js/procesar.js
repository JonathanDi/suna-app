// Convierte un FIT (o GPX) en { resumen, serie }.
//   resumen: lo que va en actividades.json (ligero, se carga siempre)
//   serie:   lo que va en series/<id>.json (gráficas, parciales, largos; se carga al abrir la actividad)

import { desdeFit, deporte } from './deportes.js';

export const VERSION_SERIE = 2;   // al subirla, la sincronización reprocesa los originales guardados
const MAX_PUNTOS = 1200;
const PAUSA_S = 5;                 // hueco entre muestras que se considera pausa
const red = (x, n = 0) => (x == null || Number.isNaN(x) ? null : Math.round(x * 10 ** n) / 10 ** n);

export const ESFUERZOS = {
  correr: [['400 m', 400], ['1 km', 1000], ['1 milla', 1609.34], ['5 km', 5000], ['10 km', 10000], ['15 km', 15000], ['21,1 km', 21097.5], ['42,2 km', 42195]],
  bici: [['5 km', 5000], ['10 km', 10000], ['20 km', 20000], ['40 km', 40000], ['80 km', 80000]],
  nadar: [['100 m', 100], ['200 m', 200], ['400 m', 400], ['1.000 m', 1000], ['1.500 m', 1500]],
};

/** @param {object} fit resultado de leerFit  @param {Map<number,number>} [fcMinuto] pulso por minuto (clave: segundos Unix del minuto) */
export function procesarFit(fit, fcMinuto) {
  const s = (fit.sesion || [])[0];
  if (!s) throw new Error('El archivo no tiene resumen de sesión.');
  const dep = desdeFit(s.deporte, s.subdeporte);
  const act = (fit.actividad || [])[0];
  const tz = act?.local && act?.t ? Math.round((act.local - act.t) / 900) * 15 : -300;
  const puntos = (fit.punto || []).filter((p) => p.t).map((p) => ({
    t: p.t, d: p.dist ?? null, lat: p.lat ?? null, lng: p.lng ?? null, alt: p.altX ?? p.alt ?? null,
    vel: p.velX ?? p.vel ?? null, cad: p.cad ?? null, pot: p.pot ?? null, fc: p.fc ?? null,
  }));
  return procesar({
    dep, tz, puntos, fcMinuto,
    inicio: s.inicio, tiempo: s.tiempo, total: s.total, distancia: s.distancia, kcal: s.kcal, subida: s.subida, bajada: s.bajada,
    fcMedia: s.fcMedia, fcMax: s.fcMax, cad: s.cadMedia, temp: s.temp, piscina: s.piscina, velMax: s.velMax, te: s.te,
    largos: fit.largo, vueltas: fit.vuelta,
  });
}

/** Lee un GPX (texto). Usa DOMParser: solo navegador. */
export function procesarGpx(texto) {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('El archivo GPX no se pudo leer.');
  const num = (el, sel) => { const n = [...el.getElementsByTagName('*')].find((x) => x.localName === sel); return n ? Number(n.textContent) : null; };
  let d = 0; let prev = null;
  const puntos = [...doc.getElementsByTagName('trkpt')].map((el) => {
    const t = Date.parse(el.getElementsByTagName('time')[0]?.textContent || '') / 1000;
    const p = { t, lat: Number(el.getAttribute('lat')), lng: Number(el.getAttribute('lon')), alt: num(el, 'ele'), fc: num(el, 'hr'), cad: num(el, 'cad'), pot: num(el, 'power'), vel: null };
    if (prev) { const m = metros(prev, p); d += m; p.vel = p.t > prev.t ? m / (p.t - prev.t) : 0; }
    p.d = d; prev = p;
    return p;
  }).filter((p) => p.t);
  if (puntos.length < 2) throw new Error('El GPX no tiene puntos con hora.');
  const tipo = (doc.querySelector('trk > type')?.textContent || '').toLowerCase();
  const dep = /rid|cycl|bik|^1$/.test(tipo) ? 'bici' : /swim/.test(tipo) ? 'aguas' : /walk/.test(tipo) ? 'caminata' : /hik/.test(tipo) ? 'senderismo' : 'correr';
  const r = procesar({ dep, tz: -new Date(puntos[0].t * 1000).getTimezoneOffset(), puntos, inicio: puntos[0].t, total: puntos.at(-1).t - puntos[0].t, distancia: d });
  r.resumen.nombre = doc.querySelector('trk > name')?.textContent?.trim() || '';
  return r;
}

function procesar(o) {
  const { dep, puntos } = o;
  const grupo = deporte(dep).grupo;
  // Saltos del GPS: más rápido de lo humanamente posible. Se descuentan los metros sobrantes, también del total.
  const tope = { correr: 9, bici: 25, otros: 9 }[grupo]; let sobra = 0;
  if (tope && !['cinta', 'rodillo'].includes(dep)) puntos.forEach((p, i) => { const q = puntos[i - 1]; if (p.d == null) return; p.d0 = p.d; if (q?.d0 != null) { const dt = Math.max(1, p.t - q.t); const dd = p.d0 - q.d0; if (dd > 30 && dd / dt > tope) sobra += dd; } p.d -= sobra; });
  // Tiempo activo acumulado (sin pausas)
  let m = 0;
  puntos.forEach((p, i) => {
    if (i) { const dt = p.t - puntos[i - 1].t; if (dt <= PAUSA_S) m += dt; }
    p.m = m;
    if (p.fc == null && o.fcMinuto) p.fc = o.fcMinuto.get(Math.floor(p.t / 60) * 60) ?? null;
  });
  const fcs = puntos.map((p) => p.fc).filter(Boolean);
  const gps = puntos.filter((p) => p.lat != null && p.lng != null);
  const desnivel = o.subida == null && gps.length ? subidaDe(puntos) : null;

  const an = grupo === 'nadar' ? {} : metricasTierra(grupo, puntos); const hz = histograma(puntos);
  const largos = o.largos ? analizarLargos(o.largos, o.piscina || 25) : null;
  const resumen = limpiar({
    deporte: dep, inicio: Math.round(o.inicio), tz: o.tz,
    duracion: red(o.tiempo ?? m), total: red(o.total), distancia: red(o.distancia - sobra) || null, gps: sobra > 30 ? red(sobra) : null,
    kcal: o.kcal, subida: o.subida ?? desnivel?.subida, bajada: o.bajada ?? desnivel?.bajada,
    fcMedia: o.fcMedia ?? red(media(fcs)), fcMax: o.fcMax ?? (fcs.length ? Math.max(...fcs) : null),
    cad: o.cad ? (grupo === 'correr' ? o.cad * 2 : o.cad) : null, temp: o.temp, velMax: red(o.velMax, 2),
    pot: red(media(puntos.map((p) => p.pot).filter(Boolean))),
    linea: gps.length > 10 ? codificar(simplificar(gps, 120)) : null,
    mejores: mejoresDe(grupo, dep, puntos, largos),
    piscina: largos ? o.piscina : null, activo: largos?.activo, swolf: largos?.swolf, dobles: largos?.dobles || null, falsos: largos?.falsos || null, ajuste: largos?.ajuste || null, duda: largos?.duda || null, brz: largos?.brz, an: conDatos({ ...an, ...largos?.an, hz }), tira: largos?.tira,
  });

  const paso = Math.max(1, Math.ceil(puntos.length / MAX_PUNTOS));
  const corte = puntos.filter((_, i) => i % paso === 0 || i === puntos.length - 1);
  const col = (k, n) => { const c = corte.map((p) => red(p[k], n)); return c.some((x) => x != null) ? c : undefined; };
  const serie = {
    v: VERSION_SERIE, t: corte.map((p) => p.t - resumen.inicio), m: col('m'), d: col('d'), alt: col('alt', 1), vel: col('vel', 2),
    cad: col('cad'), pot: col('pot'), fc: col('fc'), lat: col('lat', 5), lng: col('lng', 5),
    parciales: largos ? undefined : parciales(puntos, grupo === 'bici' ? 5000 : 1000),
    vueltas: (o.vueltas || []).filter((x) => x.tiempo).map((x) => limpiar({ t: red(x.tiempo), d: red(x.distancia), i: x.inicio - o.inicio, largos: x.largosActivos, fc: x.fcMedia ?? red(mediaFc(puntos, x.inicio, x.fin)) })),
    largos: largos?.lista,
  };
  return { resumen, serie: limpiar(serie) };
}

const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const mediaFc = (pts, a, b) => media(pts.filter((p) => p.fc && p.t >= a && p.t <= b).map((p) => p.fc));
const mediana = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
function limpiar(o) { for (const k of Object.keys(o)) if (o[k] == null || (Array.isArray(o[k]) && !o[k].length)) delete o[k]; return o; }

const conDatos = (o) => { limpiar(o); return Object.keys(o).length ? o : null; };
/** Segundos por franja de 5 ppm desde 80: permite recalcular zonas aunque cambien los límites. */
function histograma(pts) {
  const h = []; for (let i = 1; i < pts.length; i++) { const dt = pts[i].m - pts[i - 1].m; if (pts[i].fc && dt) { const k = Math.max(0, Math.floor((pts[i].fc - 80) / 5)); h[k] = (h[k] || 0) + dt; } }
  return h.length ? Array.from(h, (x) => red(x || 0)) : null;
}
/**
 * Carrera y bici: deriva cardiaca (cuánto cae la velocidad por latido en la segunda mitad), altitud media y
 * bloques de ~5 min [velocidad m/s, pulso, cadencia, desnivel m/km] sin los primeros 5 min (el pulso aún sube).
 */
function metricasTierra(grupo, pts) {
  const alt = media(pts.map((p) => p.alt).filter((x) => x != null)); const p = pts.filter((q) => q.d != null); const out = { alt: red(alt) };
  if (!['correr', 'bici'].includes(grupo) || p.length < 60) return out;
  const tramo = (a, b) => { const s = p.filter((q) => q.m >= a && q.m <= b); if (s.length < 20) return null; const t = s.at(-1).m - s[0].m; const f = media(s.map((q) => q.fc).filter(Boolean)); const h = s.filter((q) => q.alt != null); const d = s.at(-1).d - s[0].d; return { v: d / t, f, c: media(s.map((q) => q.cad).filter(Boolean)), s: h.length ? ((h.at(-1).alt - h[0].alt) / d) * 1000 : null, t }; };
  const fin = p.at(-1).m; const blo = [];
  for (let a = 300; a + 240 <= fin; a += 300) { const x = tramo(a, Math.min(fin, a + 300)); if (x?.f && x.v > 0.5) blo.push([red(x.v, 2), red(x.f), x.c ? red(grupo === 'correr' ? x.c * 2 : x.c) : null, red(x.s)]); }
  if (blo.length) out.blo = blo;
  // El sensor de muñeca a veces cuenta pasos en vez de latidos: parte del tiempo en que pulso y cadencia coinciden (±3)
  const pc = grupo === 'correr' ? p.filter((q) => q.fc && q.cad > 70) : []; if (pc.length > 300) out.peg = red(pc.filter((q) => Math.abs(q.fc - q.cad * 2) <= 3).length / pc.length, 2);
  if (fin >= 1800) { const a = tramo(300, (fin + 300) / 2); const b = tramo((fin + 300) / 2, fin); if (a?.f && b?.f && a.v && b.v) { out.deriva = red((1 - (b.v / b.f) / (a.v / a.f)) * 100, 1); out.split = red((b.v / a.v - 1) * 100, 1); } }
  return out;
}

function subidaDe(pts) {
  let subida = 0; let bajada = 0; let ref = null;
  for (const p of pts) {
    if (p.alt == null) continue;
    if (ref == null) ref = p.alt;
    const dif = p.alt - ref;
    if (Math.abs(dif) >= 3) { if (dif > 0) subida += dif; else bajada -= dif; ref = p.alt; }
  }
  return { subida: Math.round(subida), bajada: Math.round(bajada) };
}

/** Parciales por km (5 km en bici). El último tramo se incluye si pasa del 10 %. */
function parciales(pts, metrosTramo) {
  const conD = pts.filter((p) => p.d != null);
  const out = [];
  let ini = conD[0];
  if (!ini) return out;
  let meta = metrosTramo;
  const cerrar = (p) => {
    const sub = conD.filter((q) => q.t >= ini.t && q.t <= p.t);
    out.push(limpiar({ d: red(p.d - ini.d), t: red(p.m - ini.m), fc: red(media(sub.map((q) => q.fc).filter(Boolean))), alt: (() => { const h = sub.filter((q) => q.alt != null); return h.length ? red(h.at(-1).alt - h[0].alt) : null; })() }));
    ini = p;
  };
  for (const p of conD) if (p.d >= meta) { cerrar(p); meta += metrosTramo; }
  const fin = conD.at(-1);
  if (fin.d - ini.d > metrosTramo * 0.1) cerrar(fin);
  return out;
}

/**
 * Largos de piscina. Detecta los dos errores típicos del reloj:
 *   doble → no vio el giro (mucho tiempo Y muchas brazadas a la vez)
 *   falso → inventó un giro (tiempo imposible)
 * `ajuste` = largos que faltan o sobran con seguridad (se corrigen solos); `duda` = indicios que no alcanzan para corregir.
 */
export function analizarLargos(lista, piscina) {
  const activos = lista.filter((l) => l.tipo === 1 && l.tiempo);
  if (!activos.length) return null;
  const normales = activos.filter((l) => l.tiempo > piscina * 0.9);
  const mt = mediana(normales.map((l) => l.tiempo));
  const mb = mediana(normales.map((l) => l.brazadas).filter(Boolean));
  const out = lista.filter((l) => l.tiempo).map((l) => {
    if (l.tipo !== 1) return { p: red(l.tiempo) };
    const e = l.tiempo > 1.6 * mt && l.brazadas > 1.6 * mb ? 'doble' : l.tiempo < 0.68 * mt && l.tiempo < piscina * 1.12 ? 'falso' : undefined;
    return limpiar({ t: red(l.tiempo, 1), b: l.brazadas, i: l.inicio, e });
  });
  // Varios "dobles" casi seguidos son un ejercicio de técnica (lento y con más brazadas), no giros perdidos.
  const D = out.map((l, i) => (l.e === 'doble' ? i : -1)).filter((i) => i >= 0);
  for (const i of D) if (D.some((j) => j !== i && Math.abs(j - i) <= 2)) delete out[i].e;
  const buenos = out.filter((l) => l.t && !l.e);
  // Largos de más o de menos: un doble suma 1; una racha de falsos (con su vecino alargado, si lo hay) se recalcula por tiempo.
  let ajuste = 0; let duda = 0;
  for (const l of out) if (l.e === 'doble') { if (l.t / mt >= 1.8 && l.t / mt <= 2.35 && l.b / mb >= 1.7 && l.b / mb <= 2.6) ajuste++; else { l.e = 'duda'; duda++; } }
  const soloL = out.filter((l) => l.t);
  for (let i = 0; i < soloL.length; i++) {
    if (soloL[i].e !== 'falso') continue;
    let j = i; while (soloL[j + 1]?.e === 'falso') j++;
    let suma = soloL.slice(i, j + 1).reduce((x, l) => x + l.t, 0); let k = j - i + 1;
    const lados = [soloL[i - 1], soloL[j + 1]].filter((l) => l && !l.e);
    const trozo = lados.find((l) => l.t < 0.78 * mt && Math.abs((l.t + suma) / mt - 1) < 0.2);   // dos trozos que juntos son un largo
    const vecino = trozo || lados.filter((l) => l.t > 1.2 * mt).sort((x, y) => y.t - x.t)[0];
    if (vecino) { suma += vecino.t; k++; }
    // Solo es seguro si lo que queda al unirlos se parece a largos enteros
    const v = suma / mt; const dif = Math.round(v) - k; if (dif && Math.abs(v - Math.round(v)) > 0.2 && v > 0.35) duda++; else ajuste += dif;
    i = j;
  }
  const base = out.find((l) => l.i)?.i || 0;
  out.forEach((l) => { if (l.i) l.i -= base; });
  return {
    lista: out, piscina, ajuste, duda, brz: red(media(buenos.map((l) => l.b).filter(Boolean)), 1), an: metricasNado(out, piscina), activo: red(activos.reduce((x, l) => x + l.tiempo, 0)),
    dobles: out.filter((l) => l.e === 'doble').length, falsos: out.filter((l) => l.e === 'falso').length,
    swolf: red(media(buenos.filter((l) => l.b).map((l) => l.t + l.b))),
    tira: out.filter((l) => l.t).map((l) => Math.round(l.e === 'doble' ? l.t / 2 : l.e === 'falso' ? mt : l.t)).slice(0, 160),
  };
}

/** Fatiga (primer y último tercio), tramo más largo sin parar y pares tiempo-brazadas de los largos fiables. */
function metricasNado(lista, piscina) {
  const b = lista.filter((l) => l.t && !l.e); const k = Math.floor(b.length / 3);
  const r = (x) => red((mediana(x.map((l) => l.t)) / piscina) * 100, 1);
  let cont = 0; let max = 0; for (const l of lista) { if (l.t) { cont += l.e === 'falso' ? 0 : piscina * (l.e === 'doble' ? 2 : 1); max = Math.max(max, cont); } else if (l.p > 3) cont = 0; }
  return limpiar({ t1: k >= 4 ? r(b.slice(0, k)) : null, t3: k >= 4 ? r(b.slice(-k)) : null, cont: max, tb: b.filter((l) => l.b).map((l) => [l.t, l.b]) });
}

function mejoresDe(grupo, dep, pts, largos) {
  const metas = ESFUERZOS[grupo];
  if (!metas || ['cinta', 'rodillo', 'aguas'].includes(dep)) return null;
  const out = {};
  if (largos) {
    // Acumulado por largo; un doble vale dos largos. Una ventana con un largo falso no cuenta.
    const L = largos.lista; const mt = mediana(L.filter((l) => l.t && !l.e).map((l) => l.t));
    const cortes = new Set(L.map((l, i) => (l.e === 'falso' || (l.t && l.t < 0.78 * mt) ? i : -1)).filter((i) => i >= 0));   // un largo sospechosamente rápido tampoco da marcas
    for (const [nombre, meta] of metas) {
      let mejor = Infinity;
      for (let i = 0; i < L.length; i++) {
        if (!L[i].t || cortes.has(i)) continue;
        let d = 0; let t = 0;
        for (let j = i; j < L.length && !cortes.has(j); j++) {
          t += L[j].t || L[j].p || 0;
          if (L[j].e === 'duda') break; if (L[j].t) d += largos.piscina * (L[j].e === 'doble' ? 2 : 1);
          if (d >= meta) { if (d === meta) mejor = Math.min(mejor, t); break; }
        }
      }
      if (mejor < Infinity) out[nombre] = red(mejor);
    }
  } else {
    const p = pts.filter((q) => q.d != null);
    for (const [nombre, meta] of metas) {
      let mejor = Infinity; let i = 0;
      for (let j = 0; j < p.length; j++) {
        while (i < j && p[j].d - p[i + 1].d >= meta) i++;
        const dd = p[j].d - p[i].d;
        // Interpola el sobrante para no premiar ni castigar la muestra
        if (dd >= meta) mejor = Math.min(mejor, (p[j].t - p[i].t) * (meta / dd));
      }
      if (mejor < Infinity) out[nombre] = red(mejor);
    }
  }
  return Object.keys(out).length ? out : null;
}

// ───────── Geografía ─────────
export function metros(a, b) {
  const r = Math.PI / 180; const dLat = (b.lat - a.lat) * r; const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(h));
}

/** Douglas-Peucker con tolerancia creciente hasta quedar en `max` puntos. */
export function simplificar(pts, max) {
  const k = Math.cos((pts[0].lat * Math.PI) / 180);
  let tol = 0.00003; let out = pts.map((p) => [p.lat, p.lng]);
  while (out.length > max) { out = dp(out, tol, k); tol *= 1.6; }
  return out;
}
function dp(p, tol, k) {
  const guarda = new Uint8Array(p.length); guarda[0] = guarda[p.length - 1] = 1;
  const pila = [[0, p.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop(); let max = 0; let idx = -1;
    const [ay, ax] = p[a]; const dx = (p[b][1] - ax) * k; const dy = p[b][0] - ay; const l2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const px = (p[i][1] - ax) * k; const py = p[i][0] - ay;
      const u = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0;
      const e = Math.hypot(px - u * dx, py - u * dy);
      if (e > max) { max = e; idx = i; }
    }
    if (max > tol) { guarda[idx] = 1; pila.push([a, idx], [idx, b]); }
  }
  return p.filter((_, i) => guarda[i]);
}

/** Polilínea codificada (formato de Google, precisión 5). */
export function codificar(pts) {
  let s = ''; let la = 0; let ln = 0;
  const parte = (n) => { let v = n < 0 ? ~(n << 1) : n << 1; while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); };
  for (const [a, b] of pts) { const x = Math.round(a * 1e5); const y = Math.round(b * 1e5); parte(x - la); parte(y - ln); la = x; ln = y; }
  return s;
}
export function decodificar(s) {
  const out = []; let i = 0; let la = 0; let ln = 0;
  const parte = () => { let r = 0; let b; let k = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 0x1f) << k; k += 5; } while (b >= 0x20); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < s.length) { la += parte(); ln += parte(); out.push([la / 1e5, ln / 1e5]); }
  return out;
}
