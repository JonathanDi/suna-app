# Suna

Registro personal de entrenamientos: PWA sin dependencias ni compilación, alojada en GitHub Pages. Este repositorio solo tiene código; los datos viven en un repositorio privado aparte.

## Cómo funciona

1. Un workflow del repositorio privado (`sync/suna-coros.yml`) está programado cada 30 minutos (GitHub puede retrasarlo), y la app lo pide al abrirse, al volver a ella y al tocar el botón de estado; consulta el MCP oficial de Coros y guarda `actividades.json`, `series/` y los FIT originales.
2. La app lee esos archivos con la API de GitHub. Lo que se escribe en la app (títulos, notas, fotos, objetivos, equipo) va a `cuaderno.json`, que Coros nunca toca.
3. La app guarda todo en el dispositivo y abre sin internet.

## Probar en el PC

    python tools/servir.py                                  # http://127.0.0.1:8765, con los datos de ../suna-data
    node tests/pruebas.mjs
    node tests/coros.prueba.mjs ruta/a/una.fit              # Coros y git simulados

## Instalar

1. Repositorio privado de datos con `.github/workflows/suna-coros.yml` y el secreto `SUNA_CLAVE` (32 caracteres o más, al azar).
2. Token fine-grained solo para ese repositorio: Contents y Actions, Read and write.
3. En la app: Más > Ajustes > Repositorio privado, y luego Conectar Coros.

Al publicar cambios, subir `VERSION` en `sw.js`. Mapas: © OpenStreetMap.
