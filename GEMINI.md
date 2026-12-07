# CONTEXTO DEL PROYECTO: SPOTIFY LOCAL PWA (OFFLINE-FIRST)

## 1. Arquitectura y Stack Cerrado
- **Objetivo:** Reproductor de música local sin conexión ni anuncios con estética y experiencia de usuario de Spotify, optimizado para iOS Safari como PWA.
- **Stack:** Next.js (App Router), TypeScript estricto (`strict: true`), Tailwind CSS, `zustand` (estado global y doble cola), `idb` (IndexedDB relacional), `lucide-react`.
- **Skills Activas Asociadas:**
  1. `zustand-dual-queue`: Separación de metadatos y Blobs en IndexedDB + Doble Cola (`userQueue` FIFO prioritaria y `contextQueue` secundaria).
  2. `pwa-ios-audio-guard`: Controlador `HTMLAudioElement` bajo patrón Singleton fuera de React, limpieza obligatoria con `URL.revokeObjectURL()` y sincronización con `navigator.mediaSession`.
  3. `spotify-ui-system`: Paleta OLED (`#121212`, `#181818`, `#282828`, `#1DB954`), layout `100dvh` sin scroll roto y áreas táctiles mínimas de `44x44px`.
  4. `mobile-60fps-motion`: Animaciones exclusivas por GPU (`translate3d`, `scale`, `opacity`), gesto *Swipe to Queue* y desplegables tipo *Bottom Sheet*.

## 2. Mapa de Archivos Clave y Contratos
- `src/types/music.ts`: Interfaces `TrackMetadata`, `TrackSummary` (metadatos sin Blobs, único formato permitido en Zustand), `TrackRecord`, `Playlist`, `PlayerState`, `PlayerActions`, `RepeatMode`.
- `src/lib/db.ts`: Configuración de IndexedDB con almacenes separados `tracks` (metadatos + `audioBlob`) y `playlists` (solo referencias `trackIds: string[]`).
- `src/store/usePlayerStore.ts`: Máquina de estados de reproducción (`currentTrackId`, `userQueue`, `contextQueue`, `originalContextQueue`, `isPlaying`, `shuffle`, `repeatMode`).
- `src/lib/audioController.ts`: Instancia única de `Audio`, revocación de `ObjectURL` y controles de pantalla de bloqueo.
- `src/components/player/MiniPlayer.tsx`: Barra flotante inferior con progreso de `2px`.
- `src/components/player/FullScreenPlayer.tsx`: Reproductor desplegable a pantalla completa.
- `src/components/player/QueueSheet.tsx`: Panel de gestión de `userQueue` y `contextQueue`.
- `src/lib/importer.ts`: Importador local de MP3 sin librerías externas (parser ID3v2/ID3v1, duración con `HTMLAudioElement` temporal y guardado en IndexedDB).
- `src/components/library/TrackRow.tsx`: Fila de canción con gesto táctil *Swipe to Queue*.
- `src/app/search/page.tsx` y `src/components/library/SearchView.tsx`: Buscador instantáneo en cliente por título, artista y álbum sobre `TrackSummary`.
- `public/manifest.json`, `public/sw.js` y `src/components/pwa/ServiceWorkerRegister.tsx`: Manifiesto standalone, iconos PWA/iOS y Service Worker offline para el App Shell.

## 3. Reglas de Respuesta al Continuar en Gemini Web
- Respetar estrictamente los nombres de propiedades e interfaces definidos en `src/types/music.ts`.
- No reescribir archivos completos si solo se corrige una función; devolver únicamente el bloque afectado o el archivo nuevo solicitado.
- Mantener cero dependencias innecesarias y respetar todas las restricciones de memoria de iOS Safari.

## 4. Estado Actual del Desarrollo (Checklist de Progreso)
*(Marca con [x] lo que ya esté funcionando antes de pegar este archivo en el chat)*
- [x] **Fase 1 (Cimientos):** `music.ts`, `db.ts`, `usePlayerStore.ts` y `audioController.ts` creados y compilando sin errores.
- [x] **Fase 2 (Layout y MiniPlayer):** Estructura `100dvh`, `BottomNav` con `safe-area` y `MiniPlayer` funcional.
- [x] **Fase 3 (Importador y Biblioteca):** Lectura de archivos MP3 locales, extracción de metadatos/carátulas y listado con `TrackRow` + *Swipe to Queue*.
- [x] **Fase 4 (FullScreen, Cola y Playlists):** `FullScreenPlayer` desplegable, vista de doble cola `QueueSheet` y CRUD completo de Playlists.
- [x] **Fase 5 (Cierre MVP y PWA):** Buscador instantáneo, `manifest.json`, Service Worker offline y pruebas táctiles en iOS.

## 5. Tarea Actual / Bug Pendiente
- **Archivo(s) en los que estoy trabajando ahora:** MVP completado (Fases 1 a 5 cerradas).
- **Qué necesito hacer o qué error me está dando:** Listo para despliegue bajo HTTPS y pruebas finales en dispositivo físico con iOS Safari (añadir a pantalla de inicio, pantalla de bloqueo y modo avión).

## 6. Registro de Cambios Recientes
- **2026-12-07 — Integridad al borrar pistas y robustez de conexión IndexedDB:**
  - `src/lib/db.ts`: `deleteTrack(id)` ahora elimina el registro y limpia `trackIds` en todas las playlists manuales dentro de una única transacción `readwrite` atómica (`['tracks', 'playlists']`); `addTrackToPlaylist()` y `removeTrackFromPlaylist()` ejecutan lectura y escritura en una sola transacción `readwrite`; `getDB()` resetea `dbPromise` si `openDB` rechaza y gestiona `blocking()` (cierra conexión activa) y `terminated()` (reconexión tras suspensión en segundo plano de iOS); unificado el mapeo de registros con `toSummary()` y `toMetadata()`.
  - `src/types/music.ts` y `src/store/usePlayerStore.ts`: añadida la acción `removeTrackEverywhere(trackId)` (limpia `userQueue`, `contextQueue`, `originalContextQueue` e `history`, avanza con `playNext()` si era la pista activa o detiene y limpia `currentTrackId: null` si no quedan pistas) y salto automático acotado (`skipMissingTrack`) en `loadAndPlayTrack()` cuando `getTrackRecord()` no devuelve registro o falla.
  - `public/sw.js`: actualizada la versión de `CACHE_NAME` a `spotify-local-shell-v14`.
- **2026-12-07 — Fix botón Play tras finalizar cola con `repeatMode: 'off'` (iOS PWA):**
  - `src/lib/audioController.ts`: exportado `hasSource()` (verifica `currentObjectUrl !== null` y `audioEl.getAttribute('src')`), sincronizado `_setIsPlaying(false)` en el `catch` (no `AbortError`) de `loadTrack()` y en `stopPlayback()`, y añadido `_setDuration(audioEl.duration)` en `durationchange` para MP3 VBR.
  - `src/store/usePlayerStore.ts`: `togglePlayPause()` recarga la pista con `loadAndPlayTrack()` si `hasSource()` es `false` y elimina la actualización optimista de `isPlaying` para depender únicamente de los eventos nativos `play` / `pause`.
  - `public/sw.js`: actualizada la versión de `CACHE_NAME` a `spotify-local-shell-v13`.
