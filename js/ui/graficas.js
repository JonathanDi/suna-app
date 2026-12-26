// Gráficas en SVG con lectura al pasar el dedo o el ratón. Un solo eje por gráfica.
import { nodo, esc } from './base.js';

const paso = (max, n) => { const b = max / n; const e = 10 ** Math.floor(Math.log10(b || 1)); return [1, 2, 2.5, 5, 10].map((k) => k * e).find((k) => k >= b) || 1; };

/**
 * series: [{nombre, clase, pts:[[x,y|null]…]}]. op: {alto, fx, fy, invertir, area, y:[min,max], marcasX:[[x,texto]], alPasar(x|null), etiqueta}
 */
export function lineas(series, op) {
  const el = nodo(`<div class="graf" role="img" aria-label="${esc(op.etiqueta || '')}"><svg></svg><div class="globo" hidden></div></div>`);
  const svg = el.querySelector('svg'); const globo = el.querySelector('.globo'); const H = op.alto || 160; const M = { a: 10, d: 10, b: 22, i: op.margen || 44 };
  const xs = series.flatMap((s) => [s.pts[0][0], s.pts.at(-1)[0]]); const x0 = Math.min(...xs); const x1 = Math.max(...xs) || 1;
  const ys = series.flatMap((s) => s.pts.map((p) => p[1]).filter((y) => y != null));
  let [y0, y1] = op.y || [Math.min(...ys), Math.max(...ys)]; if (y0 === y1) { y0 -= 1; y1 += 1; }
  const tick = op.pasoY || paso(y1 - y0, 3); if (!op.y) { y0 = Math.floor(y0 / tick) * tick; y1 = Math.ceil(y1 / tick) * tick; }
  let W = 0; const X = (x) => M.i + ((x - x0) / (x1 - x0)) * (W - M.i - M.d); const Y = (y) => { const k = (Math.min(y1, Math.max(y0, y)) - y0) / (y1 - y0); return M.a + (op.invertir ? k : 1 - k) * (H - M.a - M.b); };
  function pintar() {
    const w = el.clientWidth; if (!w || w === W) return; W = w; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H}px`;
    let h = '';
    for (let y = Math.ceil(y0 / tick) * tick; y <= y1 + 1e-9; y += tick) h += `<line class="reja" x1="${M.i}" x2="${W - M.d}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${M.i - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(op.fy(y, true))}</text>`;
    const nx = Math.max(2, Math.min(6, Math.floor((W - M.i) / 95))); const mx = Array.from({ length: nx + 1 }, (_, k) => { const x = x0 + ((x1 - x0) * k) / nx; return [x, op.fx(x)]; });
    for (const [x, t] of mx) { const px = X(x);  h += `<text x="${px}" y="${H - 5}" text-anchor="${px < M.i + 12 ? 'start' : px > W - 30 ? 'end' : 'middle'}">${esc(t)}</text>`; }
    for (const s of series) {
      let d = ''; let pluma = false; const base = Y(op.invertir ? y1 : y0); let area = ''; let ini = null; let fin = null;
      for (const [x, y] of s.pts) { if (y == null) { pluma = false; continue; } const q = `${X(x).toFixed(1)},${Y(y).toFixed(1)}`; d += `${pluma ? 'L' : 'M'}${q}`; if (op.area) { area += `${ini == null ? 'M' : 'L'}${q}`; ini ??= X(x); fin = X(x); } pluma = true; }
      if (area) h += `<path class="area ${s.clase}" d="${area}L${fin},${base}L${ini},${base}Z"/>`;
      h += `<path class="lin ${s.clase}" d="${d}"/>`;
    }
    svg.innerHTML = `${h}<line class="guia" y1="${M.a}" y2="${H - M.b}" hidden></line>`;
  }
  new ResizeObserver(pintar).observe(el);
  const cerca = (pts, x) => { let a = 0; let b = pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pts[m][0] < x) a = m; else b = m; } return Math.abs(pts[a][0] - x) < Math.abs(pts[b][0] - x) ? pts[a] : pts[b]; };
  function mostrar(x) {
    const guia = svg.querySelector('.guia'); if (!guia) return;
    if (x == null) { guia.setAttribute('hidden', ''); globo.hidden = true; return; }
    guia.removeAttribute('hidden'); guia.setAttribute('x1', X(x)); guia.setAttribute('x2', X(x));
    globo.hidden = false; globo.innerHTML = `<b>${esc(op.fx(x))}</b>${series.map((s) => { const p = cerca(s.pts, x); return `<span><i class="${s.clase}"></i>${series.length > 1 ? `${esc(s.nombre)} ` : ''}<strong>${p[1] == null ? '–' : esc(op.fy(p[1]))}</strong></span>`; }).join('')}`;
    globo.style.left = `${Math.max(0, Math.min(W - globo.offsetWidth, X(x) - globo.offsetWidth / 2))}px`;
  }
  const mover = (e) => { const r = svg.getBoundingClientRect(); const x = x0 + ((Math.max(M.i, Math.min(W - M.d, e.clientX - r.left)) - M.i) / (W - M.i - M.d)) * (x1 - x0); (op.alPasar || mostrar)(x); };
  el.addEventListener('pointermove', mover); el.addEventListener('pointerdown', mover); el.addEventListener('pointerleave', () => (op.alPasar || mostrar)(null));
  el.mostrar = mostrar;
  return el;
}

/**
 * Barras apiladas. filas: [{etiqueta, titulo, partes:[{clase, nombre, v}], total}].
 * op: {alto, fy, minimo, pasoY, media: {v, texto}, vacio, elegida, alElegir}. Con `alElegir`, la barra se elige tocando o con las flechas del teclado;
 * `el.elegir(i)` cambia la elegida sin volver a dibujar.
 */
export function barras(filas, op) {
  const el = nodo(`<div class="graf barras" role="${op.alElegir ? 'slider' : 'img'}" aria-label="${esc(op.etiqueta || '')}"><svg></svg><div class="globo" hidden></div></div>`);
  const svg = el.querySelector('svg'); const globo = el.querySelector('.globo'); const H = op.alto || 170; const M = { a: 10, b: 22, i: op.margen || 44, d: 4 };
  const max = Math.max(...filas.map((f) => f.total), op.media?.v || 0, op.minimo || 1); const tick = op.pasoY?.(max) || paso(max, 3); const tope = Math.ceil(max / tick) * tick; let W = 0; let sel = op.elegida;
  const Y = (v) => M.a + (1 - v / tope) * (H - M.a - M.b);
  function pintar() {
    const w = el.clientWidth; if (!w || w === W) return; W = w; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H}px`;
    const paso_ = (W - M.i - M.d) / filas.length; const ancho = Math.min(op.alElegir ? 22 : 26, paso_ - 3); let h = '';
    for (let y = 0; y <= tope + 1e-9; y += tick) h += `<line class="reja" x1="${M.i}" x2="${W}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${M.i - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(op.fy(y, true))}</text>`;
    let ult = -99;
    filas.forEach((f, i) => {
      const cx = M.i + paso_ * (i + 0.5); let y = 0; const ps = f.partes.filter((p) => p.v > 0);
      h += `<g class="col" data-c="${i}">`; if (sel != null) h += `<rect class="foco" x="${cx - paso_ / 2 + 0.5}" y="0" width="${paso_ - 1}" height="${H}" rx="6"/>`;
      ps.forEach((p, k) => {
        const arriba = Y(y + p.v); const abajo = Y(y) - (k ? 2 : 0); y += p.v; const alt = Math.max(1, abajo - arriba); const r = k === ps.length - 1 ? Math.min(4, alt, ancho / 2) : 0; const x = cx - ancho / 2;
        h += `<path class="barra ${p.clase}" d="M${x},${arriba + alt}v${-(alt - r)}q0,${-r} ${r},${-r}h${ancho - 2 * r}q${r},0 ${r},${r}v${alt - r}z"/>`;
      });
      if (f.etiqueta && cx - ult > 38) { ult = cx; h += `<text x="${cx}" y="${H - 5}" text-anchor="middle">${esc(f.etiqueta)}</text>`; }
      h += `</g><rect class="toque" data-i="${i}" x="${cx - paso_ / 2}" y="0" width="${paso_}" height="${H}"/>`;
    });
    // La referencia va encima de las barras y debajo de la zona de toque; su nombre lleva halo para leerse sobre ellas
    if (op.media?.v) { const y = Y(op.media.v); h += `<g class="media"><line x1="${M.i}" x2="${W}" y1="${y}" y2="${y}"/><text x="${M.i + 4}" y="${y < 22 ? y + 14 : y - 5}">${esc(op.media.texto)}</text></g>`; }
    svg.innerHTML = h; marcar();
  }
  const marcar = () => { svg.classList.toggle('con-foco', sel != null); svg.querySelectorAll('.col').forEach((g, i) => g.classList.toggle('sel', i === sel)); if (op.alElegir) { el.ariaValueNow = sel; el.ariaValueText = `${filas[sel].titulo}: ${op.fy(filas[sel].total)}`; } };
  el.elegir = (i) => { sel = i; marcar(); };
  new ResizeObserver(pintar).observe(el);
  if (op.alElegir) {
    el.tabIndex = 0; el.ariaValueMin = 0; el.ariaValueMax = filas.length - 1; marcar();
    const ir = (i) => { const k = Math.max(0, Math.min(filas.length - 1, i)); if (k !== sel) { el.elegir(k); op.alElegir(k); } };
    el.addEventListener('click', (e) => { const i = e.target.dataset?.i; if (i != null) ir(Number(i)); });
    el.addEventListener('keydown', (e) => { const k = { ArrowLeft: sel - 1, ArrowDown: sel - 1, ArrowRight: sel + 1, ArrowUp: sel + 1, Home: 0, End: filas.length - 1 }[e.key]; if (k != null) { e.preventDefault(); ir(k); } });
  }
  // Si tocar elige, con el dedo la lectura ya sale arriba de la gráfica: el globo queda para el ratón
  const leer = (e) => { if (!op.alElegir || e.pointerType === 'mouse') ver(e); };
  el.addEventListener('pointermove', leer); el.addEventListener('pointerdown', leer); el.addEventListener('pointerleave', () => { globo.hidden = true; });
  function ver(e) {
    const i = e.target.dataset?.i; if (i == null) return; const f = filas[i]; globo.hidden = false;
    globo.innerHTML = `<b>${esc(f.titulo)}</b>${f.partes.filter((p) => p.v > 0).map((p) => `<span><i class="${p.clase}"></i>${esc(p.nombre)} <strong>${esc(op.fy(p.v))}</strong></span>`).join('') || `<span>${esc(f.vacio || 'No activities')}</span>`}`;
    const cx = Number(e.target.getAttribute('x')) + Number(e.target.getAttribute('width')) / 2; globo.style.left = `${Math.max(0, Math.min(W - globo.offsetWidth, cx - globo.offsetWidth / 2))}px`;
  }
  return el;
}
/** Tira de largos de piscina: cada barra es un largo; más alta = más rápido. */
export function tiraLargos(t, w = 320, h = 90) {
  const max = Math.max(...t); const min = Math.min(...t); const p = w / t.length;
  return `<svg class="tira" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${t.map((x, i) => { const a = h * (0.3 + 0.62 * ((max - x) / (max - min || 1))); return `<rect x="${(i * p).toFixed(2)}" y="${(h - a).toFixed(1)}" width="${Math.max(1, p - 1.500).toFixed(2)}" height="${a.toFixed(1)}" rx="1"/>`; }).join('')}</svg>`;
}
export const leyenda = (xs) => `<div class="leyenda">${xs.map(([c, t]) => `<span><i class="${c}"></i>${esc(t)}</span>`).join('')}</div>`;
export const tabla = (cab, filas, resumen = 'View as table') => `<details class="tabla-alt"><summary>${resumen}</summary><div class="rodar"><table><thead><tr>${cab.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;

/**
 * Nube de puntos. pts: [{x, y, clase, titulo, id}] (hueco: true = punto sin relleno). op: {fx, fy, invertir, recta, etiqueta, nx, ny}
 * Tocar cerca de un punto lo describe; Enter o tocarlo de nuevo abre la actividad.
 */
export function puntos(pts, op) {
  const el = nodo(`<div class="graf nube" role="img" aria-label="${esc(op.etiqueta || '')}"><svg></svg><div class="globo" hidden></div></div>`);
  const svg = el.querySelector('svg'); const globo = el.querySelector('.globo'); const H = op.alto || 220; const M = { a: op.ny ? 24 : 12, d: 12, b: op.ny ? 38 : 24, i: op.margen || 48 };
  const lim = (k) => { const v = pts.map((p) => p[k]); let a = Math.min(...v); let b = Math.max(...v); if (a === b) { a -= 1; b += 1; } const m = (b - a) * 0.05; return [a - m, b + m]; };
  const [x0_, x1] = lim('x'); const x0 = op.min0 ? Math.max(0, x0_) : x0_; const [y0, y1] = lim('y'); const ty = op.pasoY || paso(y1 - y0, 4); let W = 0; let sel = null;
  const X = (x) => M.i + ((x - x0) / (x1 - x0)) * (W - M.i - M.d); const Y = (y) => { const k = (y - y0) / (y1 - y0); return M.a + (op.invertir ? k : 1 - k) * (H - M.a - M.b); };
  function pintar() {
    const w = el.clientWidth; if (!w || w === W) return; W = w; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H}px`; let h = '';
    for (let y = Math.ceil(y0 / ty) * ty; y <= y1; y += ty) h += `<line class="reja" x1="${M.i}" x2="${W - M.d}" y1="${Y(y)}" y2="${Y(y)}"/><text x="${M.i - 6}" y="${Y(y) + 4}" text-anchor="end">${esc(op.fy(y, true))}</text>`;
    const k = Math.max(2, Math.min(5, Math.floor((W - M.i) / 100))); for (let i = 0; i <= k; i++) { const x = x0 + ((x1 - x0) * i) / k; h += `<text x="${X(x)}" y="${H - (op.ny ? 20 : 5)}" text-anchor="${i === 0 ? 'start' : i === k ? 'end' : 'middle'}">${esc(op.fx(x, true))}</text>`; }
    if (op.ny) h += `<text x="0" y="11">${esc(op.ny)}</text>`;
    if (op.ny) h += `<text x="${(M.i + W) / 2}" y="${H - 4}" text-anchor="middle">${esc(op.nx)}</text>`;
    if (op.recta) { const a = Math.max(y0, Math.min(y1, op.recta(x0))); const b = Math.max(y0, Math.min(y1, op.recta(x1))); h += `<line class="tend" x1="${X(x0)}" x2="${X(x1)}" y1="${Y(a)}" y2="${Y(b)}"/>`; }
    h += pts.map((p) => `<circle class="pto ${p.clase || ''}${p.hueco ? ' hueco' : ''}" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4.5"/>`).join('');
    svg.innerHTML = `${h}<circle class="aro" r="8" hidden></circle>`;
  }
  new ResizeObserver(pintar).observe(el);
  function ver(e) {
    const r = svg.getBoundingClientRect(); const mx = e.clientX - r.left; const my = e.clientY - r.top; let m = null; let dm = 900;
    for (const p of pts) { const d = (X(p.x) - mx) ** 2 + (Y(p.y) - my) ** 2; if (d < dm) { dm = d; m = p; } }
    const aro = svg.querySelector('.aro'); if (!m) { globo.hidden = true; aro?.setAttribute('hidden', ''); return null; }
    aro.removeAttribute('hidden'); aro.setAttribute('cx', X(m.x)); aro.setAttribute('cy', Y(m.y)); globo.hidden = false;
    globo.innerHTML = `<b>${esc(m.titulo)}</b><span>${op.ny ? `${esc(op.ny)} ` : ''}<strong>${esc(op.fy(m.y))}</strong></span>${op.ny ? `<span>${esc(op.nx)} <strong>${esc(op.fx(m.x))}</strong></span>` : ''}`;
    globo.style.left = `${Math.max(0, Math.min(W - globo.offsetWidth, X(m.x) - globo.offsetWidth / 2))}px`; return m;
  }
  el.addEventListener('pointermove', ver); el.addEventListener('click', (e) => { const m = ver(e); if (m && m === sel && m.id) location.hash = `#/actividad/${m.id}`; sel = m; });
  el.addEventListener('pointerleave', () => { globo.hidden = true; svg.querySelector('.aro')?.setAttribute('hidden', ''); });
  return el;
}

/** Barras horizontales con su cifra al lado (no necesita globo). filas: [[nombre, valor, texto, clase]] */
export const barrasH = (filas, max = Math.max(...filas.map((f) => f[1]), 1)) => `<ul class="barh">${filas.map(([k, v, t, c]) => `<li><span>${esc(k)}</span><div><i class="${c || 'c-tinta'}" style="width:${Math.max(v ? 1 : 0, (v / max) * 100).toFixed(1)}%"></i></div><b>${esc(t)}</b></li>`).join('')}</ul>`;
