// Mapa ligero sin librerías: teselas de OpenStreetMap + trazos en SVG. Arrastrar, rueda, botones y pellizco.
import { nodo } from './base.js';

const S = 256;
export const proy = (lat, lng, z) => { const e = S * 2 ** z; const s = Math.sin((lat * Math.PI) / 180); return [((lng + 180) / 360) * e, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * e]; };
export const tesela = (x, y, z) => { const t = 2 ** z; return `https://tile.openstreetmap.org/${z}/${((x % t) + t) % t}/${y}.png`; };
/** Zoom y centro (en píxeles) para que la línea quepa en w×h. */
export function encuadre(pts, w, h, margen = 28, max = 17) {
  for (let z = max; ; z--) {
    let a = Infinity; let b = Infinity; let c = -Infinity; let d = -Infinity;
    for (const [la, ln] of pts) { const [x, y] = proy(la, ln, z); a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }
    if (z <= 2 || (c - a <= w - 2 * margen && d - b <= h - 2 * margen)) return { z, cx: (a + c) / 2, cy: (b + d) / 2 };
  }
}

/** lineas: [{pts:[[lat,lng]…], clase}] */
export function crearMapa(lineas, { alto = 300, extremos = false, encuadrar } = {}) {
  const el = nodo(`<div class="mapa" style="height:${alto}px" tabindex="0" aria-label="Mapa del recorrido"><div class="teselas"></div><svg aria-hidden="true"><g></g><circle class="cursor" r="7" hidden></circle></svg><div class="mapa-zoom"><button type="button" aria-label="Acercar">+</button><button type="button" aria-label="Alejar">−</button></div><a class="credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div>`);
  const capa = el.querySelector('.teselas'); const svg = el.querySelector('svg'); const g = svg.querySelector('g'); const cur = svg.querySelector('.cursor');
  const imgs = new Map(); let w = 0; let h = 0; let v = null; let cursor = null; let zDibujado = null;

  function pintar() {
    if (!w || !v) return;
    const x0 = v.cx - w / 2; const y0 = v.cy - h / 2; const quiero = new Set(); const lim = 2 ** v.z;
    for (let x = Math.floor(x0 / S); x <= Math.floor((x0 + w) / S); x++) for (let y = Math.max(0, Math.floor(y0 / S)); y <= Math.min(lim - 1, Math.floor((y0 + h) / S)); y++) {
      const k = `${v.z}/${x}/${y}`; quiero.add(k);
      let im = imgs.get(k);
      if (!im) { im = new Image(S, S); im.alt = ''; im.draggable = false; im.referrerPolicy = 'strict-origin-when-cross-origin'; im.src = tesela(x, y, v.z); imgs.set(k, im); capa.append(im); }
      im.style.transform = `translate(${Math.round(x * S - x0)}px,${Math.round(y * S - y0)}px)`;
    }
    for (const [k, im] of imgs) if (!quiero.has(k)) { im.remove(); imgs.delete(k); }
    if (zDibujado !== v.z) {
      zDibujado = v.z; g.replaceChildren();
      const [ox, oy] = [Math.round(v.cx), Math.round(v.cy)]; g.dataset.o = `${ox},${oy}`;
      const pto = (p) => { const [x, y] = proy(p[0], p[1], v.z); return `${(x - ox).toFixed(1)},${(y - oy).toFixed(1)}`; };
      g.innerHTML = lineas.map((l) => `${extremos ? `<polyline class="borde" points="${l.pts.map(pto).join(' ')}"/>` : ''}<polyline class="${l.clase || ''}" points="${l.pts.map(pto).join(' ')}"/>`).join('')
        + (extremos ? [[lineas[0].pts[0], 'ini'], [lineas[0].pts.at(-1), 'fin']].map(([p, c]) => { const [x, y] = pto(p).split(','); return `<circle class="${c}" cx="${x}" cy="${y}" r="6"/>`; }).join('') : '');
    }
    const [ox, oy] = g.dataset.o.split(',').map(Number);
    g.setAttribute('transform', `translate(${ox - x0},${oy - y0})`);
    if (cursor) { const [x, y] = proy(cursor[0], cursor[1], v.z); cur.setAttribute('cx', x - x0); cur.setAttribute('cy', y - y0); }
    cur.toggleAttribute('hidden', !cursor);
  }
  function zoom(dz, px = w / 2, py = h / 2) {
    const z = Math.max(3, Math.min(18, v.z + dz)); if (z === v.z) return;
    const k = 2 ** (z - v.z); v = { z, cx: (v.cx + px - w / 2) * k - (px - w / 2), cy: (v.cy + py - h / 2) * k - (py - h / 2) }; pintar();
  }
  new ResizeObserver(() => { const r = el.getBoundingClientRect(); w = r.width; h = r.height; if (!v && w) v = encuadre(encuadrar || lineas.flatMap((l) => l.pts), w, h); pintar(); }).observe(el);

  const dedos = new Map(); let sep = 0;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a')) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); sep = 0; });
  el.addEventListener('pointermove', (e) => {
    const a = dedos.get(e.pointerId); if (!a) return;
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    if (dedos.size === 1) { v.cx -= e.clientX - a[0]; v.cy -= e.clientY - a[1]; pintar(); return; }
    const [p, q] = [...dedos.values()]; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (!sep) { sep = d; return; }
    const r = el.getBoundingClientRect(); const m = [(p[0] + q[0]) / 2 - r.left, (p[1] + q[1]) / 2 - r.top];
    if (d > sep * 1.5) { zoom(1, ...m); sep = d; } else if (d < sep / 1.5) { zoom(-1, ...m); sep = d; }
  });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => dedos.delete(e.pointerId));
  let rueda = 0;
  el.addEventListener('wheel', (e) => { e.preventDefault(); rueda += e.deltaY; if (Math.abs(rueda) < 60) return; const r = el.getBoundingClientRect(); zoom(rueda < 0 ? 1 : -1, e.clientX - r.left, e.clientY - r.top); rueda = 0; }, { passive: false });
  el.querySelectorAll('.mapa-zoom button').forEach((b, i) => { b.onclick = () => zoom(i ? -1 : 1); });
  el.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (m) { e.preventDefault(); v.cx += m[0]; v.cy += m[1]; pintar(); } else if (e.key === '+') zoom(1); else if (e.key === '-') zoom(-1); });
  return { el, senalar(p) { cursor = p; pintar(); } };
}

/** Dibujo de la ruta sin mapa (tarjetas): instantáneo y sin internet. */
export function rutaSvg(pts, w = 320, h = 150, clase = '') {
  const { z, cx, cy } = encuadre(pts, w * 4, h * 4, 60, 20);
  const p = pts.map(([a, b]) => { const [x, y] = proy(a, b, z); return [(x - cx) / 4 + w / 2, (y - cy) / 4 + h / 2]; });
  // Ajuste fino: el zoom es entero, así que se escala hasta llenar
  const mx = Math.max(...p.map((q) => Math.abs(q[0] - w / 2))) || 1; const my = Math.max(...p.map((q) => Math.abs(q[1] - h / 2))) || 1;
  const k = Math.min((w / 2 - 14) / mx, (h / 2 - 14) / my);
  const s = p.map((q) => `${((q[0] - w / 2) * k + w / 2).toFixed(1)},${((q[1] - h / 2) * k + h / 2).toFixed(1)}`);
  return `<svg class="ruta ${clase}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${s.join(' ')}"/><circle cx="${s[0].split(',')[0]}" cy="${s[0].split(',')[1]}" r="3.500"/></svg>`;
}
