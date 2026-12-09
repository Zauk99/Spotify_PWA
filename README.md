# Kova

Reproductor de música local **offline-first**, minimalista y sin anuncios. Diseñado con identidad visual arquitectónica Hi-Fi (**Bermellón Estudio**, contraste WCAG AAA `>= 7:1`), tipografía **Editorial / Vinilo** (`Instrument Serif`, `DM Sans` e `IBM Plex Mono`), privacidad 100 % en el dispositivo y optimización específica como **PWA instalable en iOS Safari, Android y escritorio**.

**Demo en vivo:** [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) · **Repositorio:** [https://github.com/Zauk99/kova-player](https://github.com/Zauk99/kova-player)

![Next.js](https://img.shields.io/badge/Next.js-16.4-0B0A0B?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-141213?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-E85D4A?style=flat-square)

---

## Privacidad local por diseño

- **100 % en tu dispositivo:** Kova almacena tus pistas, carátulas y listas exclusivamente en el navegador mediante **IndexedDB**.
- **Cero servidores y cero rastreo:** no existen cuentas, telemetría, analíticas ni peticiones externas. Tus archivos de audio nunca salen de tu teléfono u ordenador.
- **Reproducción sin conexión real:** una vez instalada la PWA, la interfaz y tu biblioteca funcionan en modo avión o sin cobertura.

---

## Funcionalidades principales

- **Importador de audio local sin dependencias externas (`src/lib/importer.ts`):**
  - Lectura nativa de etiquetas **ID3v2** (`v2.2`, `v2.3` y `v2.4`, con soporte multi-artista separado por `\0` y limpieza de BOM UTF-16) e **ID3v1**.
  - Extracción de carátula embebida y duración real, deduplicación por hash **SHA-256** (`contentHash`) y firma normalizada `título::artista`.
  - Aviso preventivo de espacio con `navigator.storage.estimate()`, corte seguro ante `QuotaExceededError` y candado contra importaciones simultáneas.
- **Motor de doble cola e historial real (`src/store/usePlayerStore.ts`):**
  - Separación estricta entre `userQueue` (cola prioritaria FIFO reordenable manualmente) y `contextQueue` (álbum, artista, playlist o búsqueda activa).
  - Historial real (`history`, hasta 50 pistas) para retroceder con precisión incluso con `shuffle` activo (barajado Fisher-Yates exclusivo sobre `contextQueue`) y `repeatMode` (`off` / `context` / `track`).
- **Colecciones, Artistas, Álbumes y Playlists Inteligentes:**
  - Playlists manuales relacionales (`trackIds: string[]`, sin duplicar binarios `Blob` en memoria ni en disco).
  - **Playlists Inteligentes por artista** (`smartRule`) resueltas dinámicamente al importar nuevas canciones.
  - Agrupación automática de **Artistas** (detectando colaboraciones `ft.` / `feat.` sin romper dúos con `&`) y **Álbumes**.
- **Reanudar sesión, Favoritas e historial reciente (`src/lib/playerPersistence.ts`):**
  - Persistencia automática de la última sesión (pista, segundo exacto, colas, `shuffle` y `repeatMode`) validada contra IndexedDB al reabrir la PWA en iOS sin disparar reproducción automática.
  - Colección fija **Favoritas («Me gusta»)** y sección **Escuchadas recientemente** en la pantalla de Inicio.
- **Menú contextual de canciones (`⋯`):**
  - Panel desplegable (*Bottom Sheet*) para reproducir a continuación, añadir a la cola, marcar o quitar de Favoritas, añadir a una playlist, navegar al artista o álbum y eliminar de la biblioteca con confirmación en dos pasos.
- **Buscador instantáneo con filtros (`/search`):**
  - Chips de categoría (*Todo*, *Canciones*, *Artistas*, *Álbumes*, *Playlists*) y filtrado multitérmino sin tildes ni distinción de mayúsculas sobre metadatos ligeros (`TrackSummary`).
- **Navegación 100 % local en Modo Avión:**
  - Conmutación en cliente mediante History API entre pestañas y vistas de detalle (playlists, artistas, álbumes y favoritas) sin recargas RSC que interrumpan el audio sin conexión.
- **Sistema de 6 temas AAA sin parpadeo (`src/lib/theme.ts`) y tipografía Editorial / Vinilo:**
  - Tema predeterminado **Bermellón Estudio** (`kova`, contraste WCAG AAA `>= 7:1`) acompañado de *Azul Medianoche*, *Verde Bosque*, *Burdeos*, *Claro Minimal* y *Papel Cálido*, sincronizando `<meta name="theme-color">` y `color-scheme` antes del primer pintado.
  - Tipografía **Editorial / Vinilo** con `Instrument Serif` para títulos display, `DM Sans` para interfaz e `IBM Plex Mono` para tiempos y contadores (`tabular-nums`).
- **Onboarding PWA y Ajustes de almacenamiento:**
  - Tarjeta de bienvenida y guía de instalación interactiva para iOS, Android y escritorio, medición de almacenamiento local (`navigator.storage.estimate()`), limpieza segura de historial y sesión, comprobación manual de actualizaciones e indicador de versión/build.
- **Ingeniería de audio y movimiento a 60 FPS para iOS Safari:**
  - Único `HTMLAudioElement` Singleton fuera de React, sin `AudioContext` y con liberación estricta mediante `URL.revokeObjectURL()`.
  - Integración completa con pantalla de bloqueo y Dynamic Island (`navigator.mediaSession` con carátula Base64 `512×512` y controles de pista).
  - Gesto táctil *Swipe to Queue* con resistencia elástica y paneles desplegables acelerados por GPU (`translate3d`, `scale`, `opacity`).
- **Service Worker offline con actualización sin cortes (`scripts/sw.template.js` + `scripts/generate-sw.mjs`):**
  - Versionado automático de caché (`kova-cache-<build>`) en cada `dev` y `build`, eliminando cachés obsoletas al activarse.
  - Estrategias híbridas: *Network-First* con timeout de 3,5 s (`AbortController`) para navegación HTML, *Cache-First* para chunks inmutables `/_next/static/` y *Stale-While-Revalidate* para `manifest.json`, iconos y recursos de `public/`.
  - Activación diferida mediante aviso discreto de **«Nueva versión disponible»** (`SKIP_WAITING` bajo confirmación del usuario y recarga única controlada en `controllerchange`) para no interrumpir nunca una canción en reproducción.

---

## Instalar Kova como PWA

> **Requisito:** Para activar el Service Worker offline y la instalación PWA fuera de `localhost`, la aplicación debe servirse bajo **HTTPS**.

### En iOS / iPadOS (Safari)
1. Abre [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) en **Safari**.
2. Toca el icono **Compartir** en la barra del navegador.
3. Selecciona **Añadir a pantalla de inicio** y confirma con **Añadir**.
4. Abre **Kova** desde tu pantalla de inicio e importa tus archivos desde la app *Archivos*.

### En Android (Chrome)
1. Abre [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) en **Google Chrome**.
2. Toca el menú de tres puntos (`⋮`) en la esquina superior derecha.
3. Pulsa **Instalar aplicación** (o **Añadir a pantalla de inicio**).

### En PC y Mac (Chrome / Edge / Safari)
- **Chrome / Edge:** haz clic en el icono **Instalar Kova** situado a la derecha de la barra de direcciones.
- **Safari en macOS:** ve a **Archivo → Añadir al Dock…**.

---

## Stack técnico

| Capa | Tecnología |
| :--- | :--- |
| Framework | Next.js 16 (App Router + `cacheComponents: true`) |
| Lenguaje | TypeScript 5 (`strict: true`) |
| Estilos y tipografía | Tailwind CSS 4 + Design Tokens CSS (`data-theme`) + `Instrument Serif` / `DM Sans` / `IBM Plex Mono` |
| Estado de reproducción | Zustand 5 (solo IDs y `TrackSummary`, cero `Blob` en memoria React) |
| Persistencia local | IndexedDB transaccional vía `idb` 8 |
| PWA / Offline | Service Worker autogenerado (`kova-cache-<build>`) + aviso de actualización controlada |
| Iconografía | `lucide-react` + monograma vectorial propio de Kova |

---

## Desarrollo local

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev

# 3. Verificar linter y compilación de producción
npm run lint
npm run build
```

---

## Soporte y reporte de fallos

¿Has encontrado un error o tienes una sugerencia? Abre una incidencia en GitHub:

- **Demo:** [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app)
- **Repositorio:** [https://github.com/Zauk99/kova-player](https://github.com/Zauk99/kova-player)
- **Issues:** [https://github.com/Zauk99/kova-player/issues](https://github.com/Zauk99/kova-player/issues)

---

## Licencia

Distribuido bajo la licencia **MIT** (2026). Consulta el archivo [`LICENSE`](./LICENSE) para más detalles.
