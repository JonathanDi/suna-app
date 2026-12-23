"""Prueba local: sirve la app en http://127.0.0.1:8765 y tus datos en /privado/ (solo en este PC)."""
import http.server, pathlib, urllib.parse
APP = pathlib.Path(__file__).resolve().parent.parent
DATOS = APP.parent / 'suna-data'
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webmanifest': 'application/manifest+json'}
    def translate_path(self, p):
        p = urllib.parse.unquote(p.split('?')[0].split('#')[0]).lstrip('/')
        base, rel = (DATOS, p[8:]) if p.startswith('privado/') else (APP, p)
        r = (base / rel).resolve()
        return str(r if r.is_relative_to(base) else base / 'no-existe')
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
class Servidor(http.server.ThreadingHTTPServer):
    request_queue_size = 64  # el navegador pide muchos módulos a la vez
if __name__ == '__main__':
    print('Suna en http://127.0.0.1:8765  (Ctrl+C para salir)')
    Servidor(('127.0.0.1', 8765), H).serve_forever()
