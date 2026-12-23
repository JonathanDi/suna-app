import * as D from './datos.js';
import { esc, aviso, icono } from './ui/base.js';
import { inicio } from './ui/inicio.js';
import { lista, registro, dia } from './ui/lista.js';
import { detalle, editarActividad } from './ui/detalle.js';
import { progreso } from './ui/progreso.js';
import { mas, objetivos, equipo, mapa, importar, ajustes } from './ui/mas.js';

const RUTAS = { '': inicio, actividades: lista, registro, dia, actividad: detalle, progreso, mas, objetivos, equipo, mapa, importar, ajustes };
const PADRE = { actividad: 'actividades', dia: 'registro', objetivos: 'mas', equipo: 'mas', mapa: 'mas', importar: 'mas', ajustes: 'mas' };
const vista = document.getElementById('vista'); let actual = null; const alturas = new Map();

function pintar(conservar = false) {
  const [, r = '', arg] = location.hash.split('/'); const fn = RUTAS[r] || inicio; const clave = location.hash || '#/';
  if (!conservar && actual) alturas.set(actual, scrollY);
  const cont = document.createElement('div'); cont.className = `pag p-${r || 'inicio'}`;
  const y = conservar ? scrollY : actual === clave ? scrollY : alturas.get(clave) && r !== 'actividad' ? alturas.get(clave) : 0; actual = clave;
  vista.replaceChildren(cont);
  Promise.resolve(fn(cont, arg)).catch((e) => { console.error(e); cont.innerHTML = `<p class="vacio">Algo falló al abrir esta pantalla: ${esc(e.message)}</p>`; });
  document.querySelectorAll('nav a').forEach((a) => { const h = a.getAttribute('href').slice(2); if (h === (PADRE[r] || r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  scrollTo(0, y);
}
const tema = () => { const t = D.ajuste('tema'); if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t; };
const boton = document.getElementById('estado');
function estado() {
  const s = D.sync; boton.dataset.e = s.estado;
  boton.querySelector('span').textContent = { apagado: 'Sin conectar', listo: 'Al día', sincronizando: 'Sincronizando', error: 'Error', prueba: 'Datos locales' }[s.estado];
}
boton.onclick = () => { if (['apagado', 'prueba'].includes(D.sync.estado)) location.hash = '#/ajustes'; else D.sincronizar().then(() => aviso('Al día'), (e) => aviso(e.message, true)); };
document.getElementById('nuevo').onclick = () => editarActividad(null);

// Regreso de Coros: ?code=…&state=… Se quita de la dirección enseguida y se entrega al workflow, que es quien puede usarlo.
const regreso = new URLSearchParams(location.search);
if (regreso.has('state')) history.replaceState(null, '', `${location.pathname}#/ajustes`);

await D.iniciar(); tema(); estado(); pintar();
if (regreso.has('state')) {
  if (!regreso.get('code')) aviso('Coros no dio la autorización. Puedes intentarlo de nuevo.', true);
  else if (!D.configuracion().repo) aviso('Suna no está conectada a tu repositorio en este navegador. Abre el enlace desde el mismo navegador donde la configuraste.', true);
  else { aviso('Coros autorizó. Trayendo tus entrenamientos…'); D.pedirCoros('canjear', { codigo: regreso.get('code'), estado: regreso.get('state') }).then(() => aviso('Coros quedó conectado'), (e) => aviso(e.message, true)); }
}
addEventListener('hashchange', () => { history.replaceState({ interno: true }, ''); pintar(); });
D.alCambiar((q) => {
  estado(); tema();
  // No se redibuja mientras hay un formulario abierto o escribiendo: se perdería lo escrito
  if (q === 'sync' && (location.hash !== '#/ajustes' || document.querySelector('[name=token]')?.value)) return;
  if (location.hash !== '#/importar' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) pintar(true);
});
D.sincronizarSolo();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const habia = Boolean(navigator.serviceWorker.controller); navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!habia) return; const b = document.createElement('button'); b.className = 'aviso'; b.textContent = 'Hay una versión nueva. Tocar para actualizar'; b.onclick = () => location.reload(); document.getElementById('avisos').append(b); });
}
