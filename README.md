# Geolocalización Consciente y Reutilizable (geo-helper.js)

Práctica del Tema 6.3 — Desarrollo de Aplicaciones Web Progresivas (PWA).

**Demo (GitHub Pages):** https://larissa1825alita.github.io/pwa-geo-modular/

## Estructura

```
pwa-geo-modular/
├── index.html      # UI: botón "Adjuntar mi ubicación", tarjeta de pre-permiso, Plan B
├── styles.css
├── geo-helper.js   # Módulo reutilizable de geolocalización (promisificado)
├── app.js          # Lógica de UI, pre-permiso y consumo del helper
├── sw.js           # Service Worker (incluye ./geo-helper.js en el precaché)
└── manifest.json
```

## Requisitos cumplidos

- **100% Vanilla JS**, sin librerías externas.
- **Sin `async/await`**: toda la asincronía usa `new Promise()` y se consume con `.then()` / `.catch()`.
- **geo-helper.js** expone:
  - `obtenerUbicacionActual(opciones)` → Promesa con `{ latitud, longitud, precisionMetros, timestamp }`.
  - `consultarEstadoPermisoGeo()` → Promesa con `'granted' | 'denied' | 'prompt'` (Permissions API protegida).
  - `traducirErrorGeolocalizacion(error)` → códigos 1, 2, 3 a mensajes claros.
  - `evaluarPrecision(precisionMetros)` → "Precisión GPS Alta" (< 30 m) o "Ubicación Aproximada (Wi-Fi / IP)".
- **Orden de carga**: `geo-helper.js` se importa antes de `app.js`.
- **Flujo de pre-permiso** al pulsar "Adjuntar mi ubicación":
  - `granted` → lectura directa.
  - `prompt` → tarjeta explicativa; el botón "Compartir mi ubicación" dispara la lectura real (gesto de usuario, requisito de iOS).
  - `denied` → selector manual de zona + instrucciones para reactivar el permiso según la plataforma.
- **Plan B obligatorio**: ante denegación, señal no disponible o TIMEOUT se habilita el selector manual de zona.
- **Reutilización** del helper desde dos flujos distintos: reporte técnico (alta precisión, `timeout: 7000`) y búsqueda de zona cercana (`enableHighAccuracy: false`, `maximumAge: 60000`).
- **Diagnóstico del entorno**: plataforma (iOS / Android / escritorio), modo navegador o PWA instalada y contexto HTTPS.

## Consideraciones por plataforma

| | Android | iPhone (iOS) | Laptop sin GPS |
|---|---|---|---|
| Fuente | GPS + Wi-Fi + celular | CoreLocation | Wi-Fi / IP |
| Accuracy típico | 3–50 m | 5–65 m | 30 m – 10 km |
| Sin clic previo | Permitido | Bloqueado/ignorado | Permitido (HTTPS) |
| PWA instalada | Comparte permisos con Chrome | Permisos aislados de Safari | Comparte con el navegador |

En laptops, `enableHighAccuracy: true` no crea precisión satelital: solo alarga el escaneo Wi-Fi y aumenta la probabilidad de TIMEOUT (código 3).

## Ejecutar localmente

```bash
python3 -m http.server 8080
```

Abrir http://localhost:8080 (localhost se considera contexto seguro).
