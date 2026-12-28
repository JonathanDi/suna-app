import * as D from './datos.js';
import { hoyDia } from './calculos.js';
import { esc, aviso, icono } from './ui/base.js';
import { inicio } from './ui/inicio.js';
import { tarjetas, lista, registro, dia } from './ui/lista.js';
import { detalle, editarActividad } from './ui/detalle.js';
import { anual } from './ui/anual.js';
import { plan } from './ui/plan.js';
import { analitica } from './ui/analitica.js';
import { mas, objetivos, equipo, mapa, importar, ajustes, refrescarPasos } from './ui/mas.js';

const RUTAS = { '': inicio, actividades: tarjetas, lista, registro, dia, actividad: detalle, analitica, progreso: (c) => analitica(c, 'volumen'), mas, objetivos, equipo, mapa, importar, ajustes, anual, plan };
const PADRE = { actividades: 'historial', lista: 'historial', registro: 'historial', actividad: 'historial', dia: 'historial', objetivos: 'mas', equipo: 'mas', mapa: 'mas', anual: 'mas', plan: 'mas', importar: 'mas', ajustes: 'mas' };
const vista = document.getElementById('vista'); let actual = null; let navegado = false; const alturas = new Map();

// La app queda en memoria en el celular: si al volver ya es otro día, "hoy" hay que dibujarlo de nuevo
let dibujado;
function alVolver() { if (document.visibilityState === 'visible' && dibujado !== hoyDia() && !document.querySelector('dialog[open]')) pintar(true); }
document.addEventListener('visibilitychange', alVolver);
function pintar(conservar = false) {
  const [, r = '', arg] = location.hash.split('/'); const fn = RUTAS[r] || inicio; const clave = location.hash || '#/';
  if (!conservar && actual) alturas.set(actual, scrollY);
  const cont = document.createElement('div'); cont.className = `pag p-${r || 'inicio'}${conservar ? '' : ' entra'}`;   // la entrada solo al navegar, no al redibujar
  const y = conservar ? scrollY : actual === clave ? scrollY : alturas.get(clave) && r !== 'actividad' ? alturas.get(clave) : 0; actual = clave;
  vista.replaceChildren(cont); dibujado = hoyDia();
  if (!conservar) for (const d of document.querySelectorAll('dialog[open]')) d.close();   // el gesto Atrás no debe dejar una hoja encima
  Promise.resolve(fn(cont, arg)).catch((e) => { console.error(e); cont.innerHTML = `<p class="vacio">Something went wrong opening this screen: ${esc(e.message)}</p>`; });
  document.querySelectorAll('nav a').forEach((a) => { const h = a.dataset.sec || a.getAttribute('href').slice(2); if (h === (PADRE[r] || r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.body.dataset.r = r || 'inicio';
  if (['actividades', 'lista', 'registro'].includes(r)) document.querySelector('[data-sec=historial]').href = `#/${r}`;   // Historial recuerda la última vista
  const h1 = cont.querySelector('h1'); document.title = r && h1 ? `${h1.textContent} · Suna` : 'Suna';
  if (!conservar && navegado) vista.focus({ preventScroll: true });   // el lector de pantalla y el teclado siguen a la pantalla nueva
  scrollTo(0, y);
}
const tema = () => { const t = D.ajuste('tema'); if (t === 'auto') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = t;
  // La barra del navegador sigue el tema elegido, no solo el del sistema
  document.querySelectorAll('meta[name=theme-color]').forEach((m) => { m.content = t === 'oscuro' || (t === 'auto' && m.media.includes('dark')) ? '#090b0a' : '#f0f1ec'; }); };
const boton = document.getElementById('estado');
function estado() {
  const s = D.sync; boton.dataset.e = s.coros ? 'sincronizando' : s.estado;
  const r = D.revisadoCoros(); const coros = D.estadoCoros().conexion === 'activa';
  const caida = D.estadoCoros().conexion === 'desconectada' && D.configuracion().repo; if (caida && !s.coros) boton.dataset.e = 'error';
  boton.querySelector('span').textContent = s.coros ? 'Checking Coros' : caida ? 'Reconnect Coros' : s.estado === 'listo' && coros && r ? `Coros ${haceRato(r)}` : { apagado: 'Not connected', listo: 'Up to date', sincronizando: 'Syncing', error: navigator.onLine ? 'Error' : 'Offline', prueba: 'Local data' }[s.estado];
  boton.title = coros ? 'Check Coros for new activities' : 'Sync';
}
const haceRato = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 2 ? 'up to date' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`; };
const llegaron = (k) => aviso(k === 1 ? '1 new activity' : `${k} new activities`);
setInterval(() => estado(), 60000);
boton.onclick = () => { if (['apagado', 'prueba'].includes(D.sync.estado)) location.hash = '#/ajustes';
  // Puede que otro dispositivo ya haya reconectado: primero se mira, y solo entonces se manda a Ajustes
  else if (D.estadoCoros().conexion === 'desconectada') D.sincronizar().then(() => { if (D.estadoCoros().conexion === 'desconectada') location.hash = '#/ajustes'; else aviso('Coros is already connected'); }, (e) => aviso(e.message, true)); else if (D.estadoCoros().conexion !== 'activa') D.sincronizar().then(() => aviso('Up to date'), (e) => aviso(e.message, true));
  else if (D.sync.coros) { aviso('Already checking Coros.'); D.sincronizar().catch(() => {}); }
  else { aviso('Checking Coros. It takes less than a minute.'); const antes = D.conocidas(); D.sincronizar().then(() => D.consultarCoros({ forzar: true, antes })).then((k) => { if (k) llegaron(k); else aviso('No new activities in Coros. Has your watch synced with the Coros app?'); }, (e) => aviso(e.message, true)); }
};
document.querySelectorAll('[data-nueva]').forEach((b) => { b.onclick = () => editarActividad(null); });

// Regreso de Coros: ?code=…&state=… Se quita de la dirección enseguida y se entrega al workflow, que es quien puede usarlo.
// Si aquí aún no está conectado el repositorio, espera en esta pestaña hasta que lo esté.
const vuelta = new URLSearchParams(location.search);
if (vuelta.has('state')) {
  sessionStorage.setItem('regreso', JSON.stringify({ codigo: vuelta.get('code'), estado: vuelta.get('state') }));
  history.replaceState(null, '', `${location.pathname}#/ajustes`);
}
function terminarCoros() {
  const r = JSON.parse(sessionStorage.getItem('regreso') || 'null'); if (!r) return;
  if (!r.codigo) { sessionStorage.removeItem('regreso'); aviso('Coros didn’t grant access. You can try again.', true); return; }
  if (!D.configuracion().repo) { aviso('Coros authorized. Now connect your repository on this page to finish.'); return; }
  sessionStorage.removeItem('regreso');
  aviso('Coros authorized. Fetching your workouts…');
  D.pedirCoros('canjear', r).then(() => aviso('Coros is connected'), (e) => aviso(e.message, true));
}

await D.iniciar(); tema(); estado(); pintar(); terminarCoros();
document.querySelector('.salto').onclick = (e) => { e.preventDefault(); vista.focus(); };
addEventListener('hashchange', () => { navegado = true; history.replaceState({ interno: true }, ''); pintar(); });
D.alCambiar((q) => {
  estado(); tema();
  if (q === 'sync' && D.sync.estado === 'listo' && !D.sync.coros && sessionStorage.getItem('regreso')) terminarCoros();
  // No se redibuja mientras hay un formulario abierto o escribiendo: se perdería lo escrito
  if (q === 'sync') { if (location.hash === '#/ajustes') refrescarPasos(vista); return; }
  const e = document.activeElement;
  if (location.hash !== '#/importar' && !(vista.contains(e) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.tagName))) pintar(true);
});
D.sincronizarSolo(llegaron);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const habia = Boolean(navigator.serviceWorker.controller); navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!habia) return; const b = document.createElement('button'); b.className = 'aviso'; b.textContent = 'New version available. Tap to update'; b.onclick = () => location.reload(); document.getElementById('avisos').append(b); });
}
