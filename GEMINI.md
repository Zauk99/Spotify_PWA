# CONTEXTO DEL PROYECTO: SPOTIFY LOCAL PWA (OFFLINE-FIRST)

## 1. Arquitectura y Stack Cerrado
- **Objetivo:** Reproductor de música local sin conexión ni anuncios con estética y experiencia de usuario de Spotify, optimizado para iOS Safari como PWA.
- **Stack:** Next.js 16 (App Router + `cacheComponents: true`), TypeScript estricto (`strict: true`), Tailwind CSS 4, `zustand` (estado global, doble cola e historial), `idb` (IndexedDB relacional transaccional), `lucide-react`.
- **Skills Activas Asociadas:**
  1. `zustand-dual-queue`: Separación de metadatos y Blobs en IndexedDB + Doble Cola (`userQueue` FIFO prioritaria, `contextQueue` secundaria e `history` real).
  2. `pwa-ios-audio-guard`: Controlador `HTMLAudioElement` bajo patrón Singleton fuera de React, limpieza obligatoria con `URL.revokeObjectURL()` y sincronización con `navigator.mediaSession` (artwork JPEG Base64 `512×512` y bloqueo de saltos `±10 s` en iOS).
  3. `spotify-ui-system`: Sistema de 6 temas semánticos (`spotify`, `navy`, `forest`, `burgundy`, `light`, `warm`), shell `fixed inset-0` + dock inferior fijo en iOS standalone y áreas táctiles mínimas de `44x44px`.
  4. `mobile-60fps-motion`: Animaciones exclusivas por GPU (`translate3d`, `scale`, `opacity`), gesto *Swipe to Queue* y desplegables tipo *Bottom Sheet* / portales.

## 2. Mapa de Archivos Clave y Contratos
- `src/types/music.ts`: Interfaces `TrackMetadata` (`contentHash?`), `TrackSummary` (metadatos sin Blobs, único formato permitido en Zustand), `TrackRecord`, `Playlist` (`smartRule?`), `PlaylistSmartRule`, `PlayerState` (`history`, `contextName`), `PlayerActions` (`removeTrackEverywhere`), `RepeatMode`.
- `src/lib/db.ts`: Esquema IndexedDB con stores `tracks` y `playlists`, transacciones `readwrite` atómicas (`deleteTrack`, `addTrackToPlaylist`, `removeTrackFromPlaylist`), reconexión ante `blocking()`/`terminated()` y `resolvePlaylistTracks()` para Playlists Inteligentes.
- `src/lib/metadataParser.ts`: `normalizeKey()`, `extractArtists()` (múltiples artistas y colaboraciones `ft.`/`feat.` sin romper dúos con `&`), `getPrimaryArtist()` y agrupadores de Artistas y Álbumes.
- `src/lib/importer.ts`: Importador local de audio sin librerías externas (ID3v2.2/v2.3/v2.4 multi-artista con `\0` y limpieza de BOM `U+FEFF`, ID3v1, deduplicación SHA-256 + firma `title::artist`, reporte tipado de fallos y `QuotaExceededError`, aviso previo con `navigator.storage.estimate` y candado de concurrencia `isImporting`).
- `src/lib/theme.ts` y `src/components/settings/SettingsSheet.tsx`: Persistencia de los 6 temas sin parpadeo (`THEME_INIT_SCRIPT`), sincronización de `<meta name="theme-color">` y `color-scheme`.
- `src/store/usePlayerStore.ts`: Máquina de estados de reproducción (`currentTrackId`, `userQueue`, `contextQueue`, `originalContextQueue`, `history`, `isPlaying`, `shuffle`, `repeatMode`, `removeTrackEverywhere` y salto acotado de pistas faltantes).
- `src/lib/audioController.ts`: Instancia única de `Audio`, `hasSource()`, revocación de `ObjectURL` y controles de pantalla de bloqueo / Dynamic Island en iOS.
- `src/components/player/MiniPlayer.tsx`, `FullScreenPlayer.tsx`, `QueueSheet.tsx`, `SeekBar.tsx`: Reproductor minimizado, vista completa con degradado ambiental y gestor de doble cola reordenable.
- `src/components/library/`: `LibraryView.tsx` (filtros `Todo`, `Playlists`, `Artistas`, `Álbumes`, `Canciones`), `HomeView.tsx`, `SearchView.tsx`, `PlaylistDetailView.tsx`, `CollectionDetailView.tsx`, `PlaylistModal.tsx` / `PlaylistForm.tsx` / `SmartArtistPicker.tsx`, `AddTracksSheet.tsx`, `ImportButton.tsx` y `TrackRow.tsx` (*Swipe to Queue*).
- `public/manifest.json`, `public/sw.js` y `src/components/pwa/ServiceWorkerRegister.tsx`: Manifiesto standalone, iconos PNG/SVG (`apple-touch-icon.png` opaco) y Service Worker offline para App Shell y `/_next/static/`.

## 3. Reglas de Respuesta al Continuar en Gemini Web
- Respetar estrictamente los nombres de propiedades e interfaces definidos en `src/types/music.ts`.
- No reescribir archivos completos si solo se corrige una función; devolver únicamente el bloque afectado o el archivo nuevo solicitado.
- Mantener cero dependencias innecesarias, límite de `<= 200` líneas por componente y respetar todas las restricciones de memoria de iOS Safari.

## 4. Estado Actual del Desarrollo (Checklist de Progreso)
*(Marca con [x] lo que ya esté funcionando antes de pegar este archivo en el chat)*
- [x] **Fase 1 (Cimientos):** `music.ts`, `db.ts`, `usePlayerStore.ts` y `audioController.ts` creados y compilando sin errores.
- [x] **Fase 2 (Layout y MiniPlayer):** Shell fijo iOS standalone, `BottomNav` con `safe-area` y `MiniPlayer` funcional.
- [x] **Fase 3 (Importador y Biblioteca):** Lectura de archivos MP3 locales, extracción de metadatos/carátulas, deduplicación y listado con `TrackRow` + *Swipe to Queue*.
- [x] **Fase 4 (FullScreen, Cola, Playlists y Colecciones):** `FullScreenPlayer` desplegable, doble cola `QueueSheet`, CRUD de Playlists (manuales e inteligentes) y vistas de Artistas/Álbumes.
- [x] **Fase 5 (Cierre MVP, Temas y PWA):** Buscador instantáneo, 6 temas personalizables, `manifest.json`, Service Worker offline y blindaje iOS Safari.

## 5. Tarea Actual / Bug Pendiente
- **Archivo(s) en los que estoy trabajando ahora:** MVP completado y blindado para iOS Safari PWA.
- **Qué necesito hacer o qué error me está dando:** Listo para despliegue bajo HTTPS y uso sin conexión en iPhone.

## 6. Registro de Cambios Recientes
- **2026-12-07 — Artistas múltiples ID3v2.4, reporte de fallos/cuota y candado de concurrencia en importador:**
  - `src/lib/importer.ts`: `decodeTextValues()` preserva separadores `\0` en etiquetas ID3v2.4, limpia `U+FEFF` residuales de BOM UTF-16, une artistas múltiples (`TPE1`/`TP1`) con `", "` (compatible con `extractArtists()`) y toma el primer valor no vacío en título/álbum; `ImportBatchResult` añade `failed: { name, reason: 'quota' | 'decode' | 'other' }[]` deteniendo el lote al primer `QuotaExceededError`; `formatImportResultToast()` informa de errores y cuota sin mostrar nunca `"0 canciones importadas"`; añadido aviso previo no bloqueante con `navigator.storage?.estimate()` y candado de módulo `isImporting` liberado siempre en `finally`.
  - `src/components/library/ImportButton.tsx`, `LibraryHeader.tsx`, `LibraryView.tsx` y `HomeView.tsx`: propagados `onNotify={showToast}` y el manejo de `result.failed` para mostrar avisos de espacio bajo, rechazos por importación en curso y fallos de cuota/lectura.
  - `public/sw.js`: actualizada la versión de `CACHE_NAME` a `spotify-local-shell-v15`.
- **2026-12-07 — Integridad al borrar pistas y robustez de conexión IndexedDB:**
  - `src/lib/db.ts`: `deleteTrack(id)` elimina el registro y limpia `trackIds` en todas las playlists manuales en una sola transacción `readwrite` atómica (`['tracks', 'playlists']`); `addTrackToPlaylist()` y `removeTrackFromPlaylist()` son *read-modify-write* en una única transacción `readwrite`; `getDB()` limpia `dbPromise` al rechazar y gestiona `blocking()` y `terminated()`; unificados `toSummary()` y `toMetadata()`.
  - `src/types/music.ts` y `src/store/usePlayerStore.ts`: añadida `removeTrackEverywhere(trackId)` y salto automático acotado (`skipMissingTrack`) en `loadAndPlayTrack()`.
  - `public/sw.js`: `CACHE_NAME` en `spotify-local-shell-v14`.
- **2026-12-07 — Fix botón Play tras finalizar cola con `repeatMode: 'off'` (iOS PWA):**
  - `src/lib/audioController.ts`: exportado `hasSource()`, sincronizado `_setIsPlaying(false)` en `catch` (no `AbortError`) de `loadTrack()` y en `stopPlayback()`, y `_setDuration(audioEl.duration)` en `durationchange` para MP3 VBR.
  - `src/store/usePlayerStore.ts`: `togglePlayPause()` recarga la pista con `loadAndPlayTrack()` si `!hasSource()` y elimina la actualización optimista de `isPlaying`.
  - `public/sw.js`: `CACHE_NAME` en `spotify-local-shell-v13`.
- **2026-12-07 — Artistas, Álbumes, Playlists Inteligentes, Historial, Deduplicación y Temas:**
  - `src/lib/metadataParser.ts`, `src/components/library/CollectionDetailView.tsx` y rutas `/library/artist/[artistKey]` y `/library/album/[albumKey]`: agrupación multi-artista, álbumes y Playlists Inteligentes (`smartRule` por artista resueltas en tiempo real con `resolvePlaylistTracks()`).
  - `src/store/usePlayerStore.ts`: historial real `history: string[]` (máx. 50 pistas) para `playPrevious()` con o sin `shuffle`.
  - `src/lib/importer.ts`: detección y omisión de duplicados por hash `SHA-256` (`contentHash`) y firma normalizada `title::artist`.
  - `src/app/globals.css`, `src/lib/theme.ts` y `src/components/settings/SettingsSheet.tsx`: 6 paletas completas (`spotify`, `navy`, `forest`, `burgundy`, `light`, `warm`) con persistencia sin parpadeo y dock inferior `fixed` para iOS standalone PWA.
