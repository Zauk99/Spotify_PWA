# Spotify Local PWA

Reproductor de música local **offline-first** sin conexión ni anuncios, con estética oscura OLED e interacción mobile-first inspirada en Spotify, diseñado y optimizado como **PWA instalable para iOS Safari**.

![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-443E38?style=flat-square)
![IndexedDB](https://img.shields.io/badge/IndexedDB-idb_8-FFCA28?style=flat-square)

---

## Funcionalidades principales

- **Importación local de MP3 sin dependencias externas:** lectura de etiquetas **ID3v2** (`v2.2` / `v2.3` / `v2.4`) e **ID3v1** directamente en cliente (`src/lib/importer.ts`), extracción de carátulas y duración, con fallback limpio al nombre del archivo.
- **Motor de doble cola real (estilo Spotify):** separación entre `userQueue` (cola prioritaria FIFO para canciones añadidas manualmente) y `contextQueue` (cola de la playlist o vista activa), con soporte de `shuffle` (Fisher-Yates solo sobre `contextQueue`), `repeatMode` (`off` / `context` / `track`), reordenación y eliminación individual.
- **Playlists relacionales:** creación, edición, reproducción y eliminación de playlists almacenando únicamente referencias por `id` (`trackIds: string[]`), sin duplicar archivos binarios.
- **Buscador instantáneo en cliente (`/search`):** filtrado multitérmino en tiempo real por título, artista y álbum normalizado sin tildes sobre resúmenes ligeros.
- **Gestos táctiles a 60 FPS:** *Swipe to Queue* hacia la derecha en filas de canciones, apertura/cierre de *Bottom Sheets* (`FullScreenPlayer` y `QueueSheet`) y barra de progreso interactiva animados por GPU (`translate3d`, `scale`, `opacity`).
- **Modo offline instalable (PWA):** manifiesto standalone, iconos adaptados (incluyendo `apple-touch-icon.png` opaco para iOS) y Service Worker (`public/sw.js`) con precaché del App Shell y estáticos.

---

## Arquitectura y decisiones técnicas

### 1. Separación estricta de datos (`TrackRecord` vs. `TrackSummary`)
Para evitar saturar la memoria RAM en dispositivos móviles (especialmente bajo los límites de WebKit en iOS):
- **IndexedDB (`src/lib/db.ts`):** almacena en el store `tracks` el objeto completo `TrackRecord` (metadatos + `audioBlob` + `coverBlob`), y en `playlists` únicamente `trackIds: string[]`.
- **Zustand (`src/store/usePlayerStore.ts`):** solo maneja IDs (`string`) y resúmenes ligeros `TrackSummary` (`Omit<TrackMetadata, 'coverBlob'>`). Ningún `Blob` ni `ObjectURL` entra en el estado global.

### 2. Controlador de audio Singleton (`src/lib/audioController.ts`)
- Mantiene una única instancia de `HTMLAudioElement` fuera del árbol de React (sin etiquetas `<audio>` en JSX ni `useEffect` para controlar reproducción), evitando cortes al cambiar entre `MiniPlayer` y `FullScreenPlayer`.
- **Cero memory leaks:** revoca obligatoriamente la `ObjectURL` anterior (`URL.revokeObjectURL()`) antes de crear la siguiente en cada cambio de pista o al detener la reproducción.
- **Sin `AudioContext`:** reproduce directamente sobre `HTMLAudioElement` nativo para evitar que iOS silencie el canal al bloquear la pantalla.

### 3. Parche de pantalla de bloqueo y Dynamic Island en iOS Safari
- **Carátulas en Base64 (`512×512`):** iOS suele rechazar URLs `blob:` en `navigator.mediaSession.metadata.artwork`. El controlador convierte `coverBlob` a Data URL JPEG (`image/jpeg`) en un `<canvas>` offscreen, revoca la URL temporal y libera el buffer del canvas inmediatamente.
- **Botones de pista reales:** registra únicamente `play`, `pause`, `previoustrack`, `nexttrack` y `seekto` (desactivando explícitamente `seekbackward` y `seekforward` para que iOS no sustituya el cambio de pista por saltos de ±10 s).
- **Barra de progreso sincronizada:** actualiza `navigator.mediaSession.setPositionState()` de forma segura al cargar metadatos, reanudar, pausar o hacer *seek*.

---

## Estructura del proyecto

```text
├── public/
│   ├── icons/                  # apple-touch-icon.png, icon-192.png, icon-512.png, icon.svg
│   ├── manifest.json           # Manifiesto PWA standalone (#121212)
│   └── sw.js                   # Service Worker offline (App Shell + Cache-First estáticos)
└── src/
    ├── app/
    │   ├── layout.tsx          # Layout 100dvh, safe-area-inset, BottomNav, MiniPlayer y sheets
    │   ├── page.tsx            # Inicio (acceso rápido y añadidas recientemente)
    │   ├── library/
    │   │   ├── page.tsx        # Biblioteca completa y listado de playlists
    │   │   └── [id]/page.tsx   # Detalle de playlist (CRUD y reproducción)
    │   └── search/page.tsx     # Buscador instantáneo local
    ├── components/
    │   ├── library/            # TrackRow, ImportButton, PlaylistList, PlaylistModal, AddTracksSheet, SearchView...
    │   ├── navigation/         # BottomNav (áreas táctiles >= 44x44px)
    │   ├── player/             # MiniPlayer, FullScreenPlayer, QueueSheet, SeekBar, TrackCover...
    │   └── pwa/                # ServiceWorkerRegister
    ├── hooks/                  # useTrackArtwork, useSheetDrag, useStatusToast
    ├── lib/                    # db.ts, audioController.ts, importer.ts
    ├── store/                  # usePlayerStore.ts (doble cola, shuffle, repeat)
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
