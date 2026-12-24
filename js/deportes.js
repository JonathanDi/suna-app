// Catálogo de deportes. `grupo` define el color y los filtros; `medida` cómo se expresa la velocidad.
export const DEPORTES = {
  correr: { nombre: 'Run', grupo: 'correr', medida: 'ritmo' },
  pista: { nombre: 'Track run', grupo: 'correr', medida: 'ritmo' },
  trail: { nombre: 'Trail run', grupo: 'correr', medida: 'ritmo' },
  cinta: { nombre: 'Treadmill', grupo: 'correr', medida: 'ritmo' },
  piscina: { nombre: 'Swim', grupo: 'nadar', medida: 'ritmo100' },
  aguas: { nombre: 'Open water', grupo: 'nadar', medida: 'ritmo100' },
  bici: { nombre: 'Ride', grupo: 'bici', medida: 'velocidad' },
  rodillo: { nombre: 'Indoor ride', grupo: 'bici', medida: 'velocidad' },
  fuerza: { nombre: 'Strength', grupo: 'otros', medida: null },
  cardio: { nombre: 'Cardio', grupo: 'otros', medida: null },
  caminata: { nombre: 'Walk', grupo: 'otros', medida: 'ritmo' },
  senderismo: { nombre: 'Hike', grupo: 'otros', medida: 'velocidad' },
  padel: { nombre: 'Padel', grupo: 'otros', medida: null },
  otro: { nombre: 'Other', grupo: 'otros', medida: null },
};
export const GRUPOS = { nadar: 'Swim', correr: 'Run', bici: 'Ride', otros: 'Other' };

export const deporte = (id) => DEPORTES[id] || DEPORTES.otro;

/** Código de deporte de Coros → deporte de la app. */
export function desdeCoros(codigo) {
  const c = Number(codigo);
  const m = { 100: 'correr', 101: 'cinta', 102: 'trail', 103: 'pista', 104: 'senderismo', 105: 'senderismo', 201: 'rodillo', 300: 'piscina', 301: 'aguas', 400: 'cardio', 401: 'cardio', 402: 'fuerza', 900: 'caminata', 1006: 'padel' };
  return m[c] || (c >= 200 && c < 300 ? 'bici' : 'otro');
}

/** Deporte del archivo FIT → deporte de la app. */
export function desdeFit(d, sub) {
  if (d === 1) return sub === 1 ? 'cinta' : sub === 3 ? 'trail' : sub === 4 ? 'pista' : 'correr';
  if (d === 2) return sub === 6 ? 'rodillo' : 'bici';
  if (d === 5) return sub === 18 ? 'aguas' : 'piscina';
  if (d === 10) return sub === 20 ? 'fuerza' : 'cardio';
  return { 11: 'caminata', 17: 'senderismo', 64: 'padel' }[d] || 'otro';
}

const GENERICOS = /^(pool swim|swim|strength|piscina|força|table tennis|cardio academia|run|core)$/i;

/** Nombre automático de versiones anteriores (en español) → el que se genera hoy: sirve para no renombrar lo ya guardado. */
const ANTES = { Carrera: 'Run', Pista: 'Track run', 'Carrera en pista': 'Track run', Trail: 'Trail run', 'Banda sin fin': 'Treadmill', 'Natación': 'Swim', 'Aguas abiertas': 'Open water', Bici: 'Ride', Bicicleta: 'Ride', Rodillo: 'Indoor ride', Fuerza: 'Strength', Caminata: 'Walk', Senderismo: 'Hike', 'Pádel': 'Padel', Otro: 'Other', 'Tenis de mesa': 'Table tennis' };
export function enIngles(nombre) {
  if (ANTES[nombre]) return ANTES[nombre];
  const m = String(nombre).match(/^(Carrera en pista|Carrera|Trail|Bici|Aguas abiertas|Senderismo|Caminata|Pádel) en (.+)$/);
  return m ? `${m[1] === 'Trail' ? 'Trail' : ANTES[m[1]]} in ${m[2]}` : nombre;
}

/** Coros pone nombres genéricos en inglés o portugués; los personalizados se respetan. */
export function nombreBonito(nombre, dep) {
  const n = (nombre || '').trim();
  const base = { correr: 'Run', pista: 'Track run', trail: 'Trail', bici: 'Ride', aguas: 'Open water', senderismo: 'Hike', caminata: 'Walk', padel: 'Padel' }[dep];
  const m = n.match(/^(.+?)\s+(Run|Corrida|Road Bike|Bike de Estrada|Open Water|Hike|Walk|Caminhada|Padel)$/);
  if (m && base) return `${base} in ${m[1]}`;
  if (!n || GENERICOS.test(n)) return /table tennis/i.test(n) ? 'Table tennis' : /core/i.test(n) ? 'Core' : deporte(dep).nombre;
  return n === n.toUpperCase() ? n[0] + n.slice(1).toLowerCase() : n;
}
