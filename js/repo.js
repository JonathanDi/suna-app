// Acceso al repositorio PRIVADO de datos con la API de GitHub. Un guardado = un solo commit con todos los archivos.
const API = 'https://api.github.com';
export const FLUJO = 'suna-coros.yml';
export class Conflicto extends Error {}

export function crearRepo(repo, token) {
  async function gh(ruta, { method = 'GET', body, crudo = false, nulo404 = false } = {}) {
    let r;
    try {
      r = await fetch(`${API}/repos/${repo}${ruta}`, {
        method, cache: 'no-store', signal: AbortSignal.timeout(30000), body: body ? JSON.stringify(body) : undefined,
        headers: { Authorization: `Bearer ${token}`, Accept: crudo ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      });
    } catch (e) {
      throw new Error(navigator.onLine === false ? 'Sin conexión a internet.' : e.name === 'TimeoutError' ? 'GitHub tardó demasiado en responder.' : 'No se pudo contactar a GitHub.');
    }
    if (r.ok) return crudo ? r : r.status === 204 ? null : r.json();
    if (r.status === 404 && nulo404) return null;
    if (r.status === 401) throw new Error('La clave de GitHub no es válida o venció. Crea otra y pégala en Ajustes.');
    if (r.status === 429 || r.headers.get('x-ratelimit-remaining') === '0') throw new Error('GitHub limitó las peticiones. Intenta en unos minutos.');
    if (r.status === 409 || r.status === 422) throw new Conflicto('Otro dispositivo guardó al mismo tiempo.');
    if (r.status === 403 || r.status === 404) throw new Error('No encuentro ese repositorio o la clave no tiene acceso. Revisa el nombre y los permisos Contents y Actions.');
    throw new Error(`GitHub respondió con un error (${r.status}).`);
  }
  const ruta = (p) => `/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
  return {
    async probar() {
      const d = await gh('');
      if (d.private !== true) throw new Error('Ese repositorio es público: tus rutas y tu casa quedarían a la vista. Usa uno privado.');
      if (d.permissions && !d.permissions.push) throw new Error('El token solo puede leer. Necesita Contents: Read and write.');
      return d.full_name;
    },
    cabeza: async () => (await gh('/git/ref/heads/main')).object.sha,
    async leer(p, ref) {
      const r = await gh(`${ruta(p)}${ref ? `?ref=${ref}` : ''}`, { crudo: true, nulo404: true });
      return r && r.blob();
    },
    /** archivos: [{ruta, contenido: string|Blob}]. Falla con Conflicto si `padre` ya no es la cabeza. */
    async guardar(archivos, mensaje, padre) {
      const base = (await gh(`/git/commits/${padre}`)).tree.sha;
      const tree = [];
      for (const a of archivos) {
        if (typeof a.contenido === 'string') tree.push({ path: a.ruta, mode: '100644', type: 'blob', content: a.contenido });
        else tree.push({ path: a.ruta, mode: '100644', type: 'blob', sha: (await gh('/git/blobs', { method: 'POST', body: { encoding: 'base64', content: await base64(a.contenido) } })).sha });
      }
      const t = await gh('/git/trees', { method: 'POST', body: { base_tree: base, tree } });
      const c = await gh('/git/commits', { method: 'POST', body: { message: mensaje, tree: t.sha, parents: [padre] } });
      await gh('/git/refs/heads/main', { method: 'PATCH', body: { sha: c.sha } });
      return c.sha;
    },
    lanzar: (orden, extra = {}) => gh(`/actions/workflows/${FLUJO}/dispatches`, { method: 'POST', body: { ref: 'main', inputs: { orden, ...extra } } }),
  };
}

const base64 = (blob) => new Promise((ok, mal) => {
  const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => mal(r.error); r.readAsDataURL(blob);
});
