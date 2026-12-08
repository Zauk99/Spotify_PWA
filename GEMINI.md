# CONTEXTO DEL PROYECTO: KOVA (`kova-player`, OFFLINE-FIRST PWA)

## 1. Arquitectura y Stack Cerrado
- **Objetivo:** Reproductor de música local sin conexión, sin servidores ni anuncios, con identidad visual arquitectónica Hi-Fi propia (**Kova — Lavanda y Carbón**), optimizado para iOS Safari como PWA.
- **Stack:** Next.js 16 (App Router + `cacheComponents: true`), TypeScript estricto (`strict: true`), Tailwind CSS 4, `zustand` (estado global, doble cola e historial), `idb` (IndexedDB relacional transaccional), `lucide-react`.
- **Skills Activas Asociadas:**
  1. `zustand-dual-queue`: Separación de metadatos y Blobs en IndexedDB + Doble Cola (`userQueue` FIFO prioritaria, `contextQueue` secundaria e `history` real).
  2. `pwa-ios-audio-guard`: Controlador `HTMLAudioElement` bajo patrón Singleton fuera de React, limpieza obligatoria con `URL.revokeObjectURL()` y sincronización con `navigator.mediaSession` (artwork JPEG Base64 `512×512` y bloqueo de saltos `±10 s` en iOS).
  3. `kova-ui-system`: Sistema de 6 temas semánticos (`kova`, `navy`, `forest`, `burgundy`, `light`, `warm`), geometría squircle (`rounded-xl` / `rounded-2xl`) con borde `1px solid var(--border-subtle)`, `tabular-nums`, shell `fixed inset-0` + dock inferior fijo en iOS standalone y áreas táctiles mínimas de `44x44px`.
  4. `mobile-60fps-motion`: Animaciones exclusivas por GPU (`translate3d`, `scale`, `opacity`), gesto *Swipe to Queue* y desplegables tipo *Bottom Sheet* / portales.

## 2. Mapa de Archivos Clave y Contratos
- `src/types/music.ts`: Interfaces `TrackMetadata` (`contentHash?`), `TrackSummary` (metadatos sin Blobs, único formato permitido en Zustand), `TrackRecord`, `Playlist` (`smartRule?`), `PlaylistSmartRule`, `PlayerState` (`history`, `contextName`), `PlayerActions` (`removeTrackEverywhere`), `RepeatMode`.
- `src/lib/db.ts`: Esquema IndexedDB con stores `tracks` y `playlists` (manteniendo `DB_NAME` intacto por compatibilidad de datos locales), transacciones `readwrite` atómicas (`deleteTrack`, `addTrackToPlaylist`, `removeTrackFromPlaylist`), reconexión ante `blocking()`/`terminated()` y `resolvePlaylistTracks()` para Playlists Inteligentes.
- `src/lib/metadataParser.ts`: `normalizeKey()`, `extractArtists()` (múltiples artistas y colaboraciones `ft.`/`feat.` sin romper dúos con `&`), `getPrimaryArtist()` y agrupadores de Artistas y Álbumes.
- `src/lib/importer.ts`: Importador local de audio sin librerías externas (ID3v2.2/v2.3/v2.4 multi-artista con `\0` y limpieza de BOM `U+FEFF`, ID3v1, deduplicación SHA-256 + firma `title::artist`, reporte tipado de fallos y `QuotaExceededError`, aviso previo con `navigator.storage.estimate` y candado de concurrencia `isImporting`).
- `src/lib/theme.ts` y `src/components/settings/SettingsSheet.tsx`: Persistencia de los 6 temas sin parpadeo (`THEME_INIT_SCRIPT`), mapeo automático de temas heredados a `kova`, sincronización de `<meta name="theme-color">` y `color-scheme`, aviso de privacidad 100 % local y enlace a Issues.
- `src/store/usePlayerStore.ts`: Máquina de estados de reproducción (`currentTrackId`, `userQueue`, `contextQueue`, `originalContextQueue`, `history`, `isPlaying`, `shuffle`, `repeatMode`, `removeTrackEverywhere` y salto acotado de pistas faltantes).
- `src/lib/audioController.ts`: Instancia única de `Audio`, `hasSource()`, revocación de `ObjectURL` y controles de pantalla de bloqueo / Dynamic Island en iOS.
- `src/components/player/MiniPlayer.tsx`, `FullScreenPlayer.tsx`, `PlayerControls.tsx`, `QueueSheet.tsx`, `SeekBar.tsx`: Reproductor flotante `rounded-xl` con progreso en `var(--accent)`, vista completa con degradado ambiental y control central squircle `rounded-2xl`, y gestor de doble cola reordenable.
- `src/components/library/`: `HomeView.tsx` (cabecera con monograma Kova, contador `tabular-nums`, carrusel horizontal de recientes y listado espaciado), `LibraryView.tsx` (filtros `Todo`, `Playlists`, `Artistas`, `Álbumes`, `Canciones`), `SearchView.tsx`, `PlaylistDetailView.tsx`, `CollectionDetailView.tsx`, `PlaylistModal.tsx` / `PlaylistForm.tsx` / `SmartArtistPicker.tsx`, `AddTracksSheet.tsx`, `ImportButton.tsx` y `TrackRow.tsx` (*Swipe to Queue*).
- `public/manifest.json`, `scripts/sw.template.js`, `scripts/generate-sw.mjs`, `public/sw.js` y `src/components/pwa/ServiceWorkerRegister.tsx`: Manifiesto standalone de **Kova** (`#0B0A0F`), monogramas PNG/SVG/ICO (`apple-touch-icon.png` opaco `180×180`, `192×192`, `512×512`, `favicon.ico`), Service Worker offline generado automáticamente en `predev`/`prebuild` (`kova-cache-<build>`) y banner de actualización segura con `SKIP_WAITING` bajo demanda.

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
- [x] **Fase 6 (Identidad Kova y Rediseño Arquitectónico Hi-Fi):** Rebranding completo a **Kova** (`kova-player`), paleta por defecto *Lavanda y Carbón*, geometría squircle, nueva pantalla de Inicio, iconos originales, bloque de privacidad y licencia MIT.

## 5. Tarea Actual / Bug Pendiente
- **Archivo(s) en los que estoy trabajando ahora:** Kova completado, rediseñado y blindado para iOS Safari PWA.
- **Qué necesito hacer o qué error me está dando:** Listo para publicación abierta en GitHub y despliegue bajo HTTPS.

## 6. Registro de Cambios Recientes
- **2026-12-08 — Service Worker con versionado automático en build y banner de actualización controlada:**
  - `scripts/sw.template.js`, `scripts/generate-sw.mjs`, `package.json` y `public/sw.js`: generación multiplataforma de `public/sw.js` en `predev` y `prebuild` sustituyendo `__BUILD_VERSION__` (`VERCEL_GIT_COMMIT_SHA` corto + timestamp) bajo el prefijo `kova-cache-`; precaché estricto del App Shell sin silenciar errores ni llamar a `skipWaiting()` en `install` (espera `{ type: 'SKIP_WAITING' }` para no cortar audio activo); limpieza de cachés antiguas en `activate`; estrategias `Network-First` con timeout de `3500 ms` (`AbortController`) en navegación, `Cache-First` en `/_next/static/` y `Stale-While-Revalidate` en iconos/`manifest.json`/estáticos de `public/` con escrituras dentro de `event.waitUntil(...)`.
  - `src/components/pwa/ServiceWorkerRegister.tsx`: detección de SW en `waiting` al abrir la app, al volver a primer plano y tras `updatefound` → `installed`; banner discreto `"Nueva versión disponible"` con botón `"Actualizar"` sobre `BottomNav`/`MiniPlayer` usando tokens del tema activo y recarga única protegida por `refreshing = false` en `controllerchange`.
- **2026-12-08 — Identidad de marca Kova ("Lavanda y Carbón"), rediseño Hi-Fi minimalista, privacidad y licencia MIT:**
  - `package.json`, `package-lock.json`, `public/manifest.json`, `src/app/layout.tsx` y `public/sw.js`: renombrado del proyecto a **Kova** (`kova-player`), `theme_color` / `background_color` en `#0B0A0F` y `CACHE_NAME` actualizado a `kova-shell-v16` sin alterar `audioController.ts`, `db.ts` ni `usePlayerStore.ts`.
  - `src/app/globals.css` y `src/lib/theme.ts`: nuevo tema predeterminado `kova` (*Lavanda y Carbón*: `--bg-base: #0B0A0F`, `--bg-surface: #14121B`, `--bg-surface-hover: #1B1824`, `--bg-elevated: #1E1B29`, `--accent: #A78BFA`, `--accent-foreground: #0B0A0F`, `--text-primary: #F4F4F5`, `--text-secondary: #A1A1AA`, `--border-subtle: rgba(255, 255, 255, 0.08)`) con migración automática de valores heredados en `localStorage` a `"kova"`.
  - `src/components/library/HomeView.tsx`, `src/components/player/*` y `src/components/library/*`: nueva pantalla de Inicio (cabecera con monograma Kova y resumen `X canciones · Y artistas` en `tabular-nums`, carrusel horizontal de añadidas recientemente con portadas `rounded-xl` y listado vertical espaciado), geometría arquitectónica squircle (`rounded-xl` / `rounded-2xl` con borde `1px solid var(--border-subtle)`) en chips, tarjetas de artistas y botones principales, `MiniPlayer` flotante con progreso en `var(--accent)` y botón central de Play/Pausa `rounded-2xl` en `FullScreenPlayer`.
  - `public/icons/*` y `src/app/favicon.ico`: generados monogramas originales de Kova en `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (`180×180` opaco) y `favicon.ico`.
  - `LICENSE`, `src/components/settings/SettingsSheet.tsx`, `README.md` y `.agent/skills/kova-ui-system/SKILL.md`: añadida licencia MIT (2026), bloque de privacidad 100 % local + enlace a Issues (`https://github.com/Zauk99/kova-player/issues`) en Ajustes y documentación pública actualizada.
- **2026-12-07 — Artistas múltiples ID3v2.4, reporte de fallos/cuota y candado de concurrencia en importador:**
  - `src/lib/importer.ts`: `decodeTextValues()` preserva separadores `\0` en etiquetas ID3v2.4, limpia `U+FEFF` residuales de BOM UTF-16, une artistas múltiples (`TPE1`/`TP1`) con `", "` (compatible con `extractArtists()`) y toma el primer valor no vacío en título/álbum; `ImportBatchResult` añade `failed: { name, reason: 'quota' | 'decode' | 'other' }[]` deteniendo el lote al primer `QuotaExceededError`; `formatImportResultToast()` informa de errores y cuota sin mostrar nunca `"0 canciones importadas"`; añadido aviso previo no bloqueante con `navigator.storage?.estimate()` y candado de módulo `isImporting` liberado siempre en `finally`.
  - `src/components/library/ImportButton.tsx`, `LibraryHeader.tsx`, `LibraryView.tsx` y `HomeView.tsx`: propagados `onNotify={showToast}` y el manejo de `result.failed` para mostrar avisos de espacio bajo, rechazos por importación en curso y fallos de cuota/lectura.
  - `public/sw.js`: versión de caché offline `v15`.
- **2026-12-07 — Integridad al borrar pistas y robustez de conexión IndexedDB:**
  - `src/lib/db.ts`: `deleteTrack(id)` elimina el registro y limpia `trackIds` en todas las playlists manuales en una sola transacción `readwrite` atómica (`['tracks', 'playlists']`); `addTrackToPlaylist()` y `removeTrackFromPlaylist()` son *read-modify-write* en una única transacción `readwrite`; `getDB()` limpia `dbPromise` al rechazar y gestiona `blocking()` y `terminated()`; unificados `toSummary()` y `toMetadata()`.
  - `src/types/music.ts` y `src/store/usePlayerStore.ts`: añadida `removeTrackEverywhere(trackId)` y salto automático acotado (`skipMissingTrack`) en `loadAndPlayTrack()`.
  - `public/sw.js`: versión de caché offline `v14`.
- **2026-12-07 — Fix botón Play tras finalizar cola con `repeatMode: 'off'` (iOS PWA):**
  - `src/lib/audioController.ts`: exportado `hasSource()`, sincronizado `_setIsPlaying(false)` en `catch` (no `AbortError`) de `loadTrack()` y en `stopPlayback()`, y `_setDuration(audioEl.duration)` en `durationchange` para MP3 VBR.
  - `src/store/usePlayerStore.ts`: `togglePlayPause()` recarga la pista con `loadAndPlayTrack()` si `!hasSource()` y elimina la actualización optimista de `isPlaying`.
  - `public/sw.js`: versión de caché offline `v13`.
- **2026-12-07 — Artistas, Álbumes, Playlists Inteligentes, Historial, Deduplicación y Temas:**
  - `src/lib/metadataParser.ts`, `src/components/library/CollectionDetailView.tsx` y rutas `/library/artist/[artistKey]` y `/library/album/[albumKey]`: agrupación multi-artista, álbumes y Playlists Inteligentes (`smartRule` por artista resueltas en tiempo real con `resolvePlaylistTracks()`).
  - `src/store/usePlayerStore.ts`: historial real `history: string[]` (máx. 50 pistas) para `playPrevious()` con o sin `shuffle`.
  - `src/lib/importer.ts`: detección y omisión de duplicados por hash `SHA-256` (`contentHash`) y firma normalizada `title::artist`.
  - `src/app/globals.css`, `src/lib/theme.ts` y `src/components/settings/SettingsSheet.tsx`: 6 paletas completas (`kova`, `navy`, `forest`, `burgundy`, `light`, `warm`) con persistencia sin parpadeo y dock inferior `fixed` para iOS standalone PWA.
