# Spotify Local PWA

Reproductor de música local **offline-first** sin conexión ni anuncios, con estética e interacción mobile-first inspirada en Spotify, temas personalizables y optimización específica como **PWA instalable para iOS Safari**.

![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-443E38?style=flat-square)
![IndexedDB](https://img.shields.io/badge/IndexedDB-idb_8-FFCA28?style=flat-square)

---

## Funcionalidades principales

- **Importación local de audio blindada para iOS (sin dependencias externas):** parser nativo **ID3v2** (`v2.2` / `v2.3` / `v2.4`, incluyendo múltiples artistas separados por `\0` y limpieza de BOM UTF-16) e **ID3v1** (`src/lib/importer.ts`), extracción de carátula y duración, detección de duplicados por **SHA-256** (`contentHash`) y firma `título::artista`, aviso preventivo de almacenamiento, corte automático ante `QuotaExceededError` y candado contra importaciones simultáneas.
- **Motor de doble cola e historial real (estilo Spotify):** separación entre `userQueue` (cola prioritaria FIFO reordenable) y `contextQueue` (contexto activo), historial real de reproducción (`history`) para retroceder con precisión incluso en modo aleatorio (`shuffle` Fisher-Yates exclusivo sobre `contextQueue`) y `repeatMode` (`off` / `context` / `track`).
- **Playlists Manuales e Inteligentes + Vistas de Artistas y Álbumes:**
  - Playlists manuales relacionales (`trackIds: string[]`, sin duplicar Blobs) y **Playlists Inteligentes por artista** (`smartRule`) que incorporan automáticamente futuros MP3 importados.
  - Agrupación automática por **Artistas** (detectando colaboraciones `ft.` / `feat.` en artista y título sin partir dúos con `&`) y **Álbumes** (`/library/artist/[artistKey]` y `/library/album/[albumKey]`).
- **Buscador instantáneo en cliente (`/search`):** filtrado multitérmino en tiempo real por título, artista y álbum normalizado sin diacríticos sobre `TrackSummary`.
- **6 temas personalizables sin parpadeo:** paletas completas oscuras, tintadas y claras (*Spotify Clásico*, *Azul Medianoche*, *Verde Bosque*, *Burdeos*, *Claro Minimal* y *Papel Cálido*) con sincronización en tiempo real de `<meta name="theme-color">` y `color-scheme`.
- **Gestos táctiles a 60 FPS y modo offline PWA:** *Swipe to Queue*, *Bottom Sheets* por GPU (`translate3d`, `scale`, `opacity`), manifiesto standalone, `apple-touch-icon.png` opaco y Service Worker (`public/sw.js`) con precaché del App Shell y bundles estáticos.

---

## Arquitectura y decisiones técnicas

### 1. Separación estricta de datos e integridad transaccional en IndexedDB
- **IndexedDB (`src/lib/db.ts`):** almacena `TrackRecord` (metadatos + `audioBlob` + `coverBlob`) en `tracks` y referencias ligeras en `playlists`. Las operaciones de borrado y edición de listas usan transacciones `readwrite` atómicas y reconexión automática ante `blocking()` / `terminated()` cuando iOS suspende la PWA en segundo plano.
- **Zustand (`src/store/usePlayerStore.ts`):** almacena exclusivamente IDs (`string`) y `TrackSummary` (`Omit<TrackMetadata, 'coverBlob'>`), con limpieza integral (`removeTrackEverywhere`) y salto automático acotado ante registros faltantes. Ningún `Blob` ni `ObjectURL` entra jamás al estado global.

### 2. Controlador de audio Singleton (`src/lib/audioController.ts`)
- Única instancia de `HTMLAudioElement` fuera del árbol de React (sin etiquetas `<audio>` en JSX ni `useEffect` reactivos), sincronizando `isPlaying` desde los eventos nativos `play` / `pause` y verificando fuente activa mediante `hasSource()`.
- **Cero memory leaks y sin `AudioContext`:** revocación sistemática con `URL.revokeObjectURL()` en cada transición y reproducción nativa directa para evitar que WebKit silencie el audio al bloquear el iPhone.

### 3. Parche de pantalla de bloqueo, Dynamic Island y layout standalone en iOS
- **Carátulas en Base64 (`512×512`):** conversión de `coverBlob` a Data URL JPEG en un `<canvas>` offscreen con liberación inmediata del buffer gráfico.
- **Controles de pista persistentes:** re-aplicación de `MediaSession` desactivando explícitamente `seekbackward` y `seekforward` antes de registrar `play`, `pause`, `previoustrack`, `nexttrack` y `seekto`, junto con `setPositionState()`.
- **Shell fijo anti-bug `100dvh`:** contenedor `fixed inset-0` y dock inferior anclado al borde físico respetando `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)`.

---

## Estructura del proyecto

```text
├── public/
│   ├── icons/                  # apple-touch-icon.png, icon-192.png, icon-512.png, icon.svg
│   ├── manifest.json           # Manifiesto PWA standalone
│   └── sw.js                   # Service Worker offline (App Shell + Cache-First estáticos)
└── src/
    ├── app/
    │   ├── layout.tsx          # Shell fijo, script anti-flash de tema, dock inferior y sheets
    │   ├── page.tsx            # Inicio (cuadrícula de playlists o acceso a biblioteca)
    │   ├── library/
    │   │   ├── page.tsx                    # Biblioteca (Todo, Playlists, Artistas, Álbumes, Canciones)
    │   │   ├── [id]/page.tsx               # Detalle de playlist manual o inteligente
    │   │   ├── artist/[artistKey]/page.tsx # Detalle de artista
    │   │   └── album/[albumKey]/page.tsx   # Detalle de álbum
    │   └── search/page.tsx     # Buscador instantáneo local
    ├── components/
    │   ├── library/            # TrackRow, ImportButton, PlaylistList, ArtistList, AlbumList, SearchView...
    │   ├── navigation/         # BottomNav (áreas táctiles >= 44x44px)
    │   ├── player/             # MiniPlayer, FullScreenPlayer, QueueSheet, SeekBar, TrackCover...
    │   ├── pwa/                # ServiceWorkerRegister
    │   └── settings/           # SettingsSheet (selector de 6 temas con vista previa)
    ├── hooks/                  # useTrackArtwork, useSheetDrag, useStatusToast
    ├── lib/                    # db.ts, audioController.ts, importer.ts, metadataParser.ts, theme.ts
    ├── store/                  # usePlayerStore.ts (doble cola, historial, shuffle, repeat)
    └── types/                  # music.ts (contratos TypeScript estrictos)
```

---

## Instalación y uso local

```bash
# 1. Instalar dependencias
npm install

# 2. Arrancar en desarrollo
npm run dev

# 3. Compilar para producción
npm run build
```

### Instalar como PWA en iOS Safari
1. Despliega la aplicación bajo **HTTPS** (requisito de iOS Safari para Service Worker y modo standalone).
2. Abre la URL en **Safari** desde tu iPhone.
3. Pulsa el botón **Compartir** y selecciona **Añadir a pantalla de inicio**.

---

## Capturas de pantalla

| Inicio y Biblioteca | Reproductor a Pantalla Completa | Cola de Reproducción |
| :---: | :---: | :---: |
| <img src="./docs/screenshots/home.png" width="240" alt="Inicio y Biblioteca" /> | <img src="./docs/screenshots/player.png" width="240" alt="Reproductor a Pantalla Completa" /> | <img src="./docs/screenshots/queue.png" width="240" alt="Cola de Reproducción" /> |
