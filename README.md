# Kova

Reproductor de música local **offline-first**, minimalista y sin anuncios. Diseñado con identidad visual arquitectónica Hi-Fi (**Bermellón Estudio**, contraste WCAG AAA `>= 7:1`), tipografía **Editorial / Vinilo** (`Instrument Serif`, `DM Sans` e `IBM Plex Mono`), privacidad 100 % en el dispositivo y optimización específica como **PWA instalable en iOS Safari, Android y escritorio**.

**Demo en vivo:** [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) · **Repositorio:** [https://github.com/Zauk99/kova-player](https://github.com/Zauk99/kova-player)

![Next.js](https://img.shields.io/badge/Next.js-16-0B0A0B?style=flat-square&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-141213?style=flat-square)
![License: MIT](https://img.shields.io/badge/License-MIT-E85D4A?style=flat-square)

---

## Capturas

<!-- Añade aquí tus capturas en public/screenshots/ -->
| Inicio | Reproductor | Biblioteca y Cola |
| :---: | :---: | :---: |
| <!-- ![Inicio](public/screenshots/home.png) --> | <!-- ![Reproductor](public/screenshots/player.png) --> | <!-- ![Biblioteca y Cola](public/screenshots/library.png) --> |

---

## Stack técnico

| Capa | Tecnología |
| :--- | :--- |
| Framework | Next.js 16 (App Router + `cacheComponents: true`) |
| Lenguaje | TypeScript 5 (`strict: true`) |
| Estilos y tipografía | Tailwind CSS 4 + Design Tokens CSS (`data-theme`) + `Instrument Serif` / `DM Sans` / `IBM Plex Mono` |
| Estado de reproducción | Zustand 5 (solo IDs y `TrackSummary`, cero `Blob` en memoria React) |
| Persistencia local | IndexedDB transaccional vía `idb` 8 + `localStorage` para sesión, favoritos e historial |
| PWA / Offline | Service Worker autogenerado (`kova-cache-<build>`) con actualización controlada |
| Iconografía | `lucide-react` + monograma vectorial propio de Kova |

---

## Funcionalidades

- **Identidad Bermellón Estudio y tipografía Editorial / Vinilo:** tema predeterminado oscuro de alto contraste WCAG AAA (`>= 7:1`), 5 temas alternativos sin parpadeo al cargar, geometría squircle (`rounded-xl` / `rounded-2xl`) y números tabulares (`IBM Plex Mono`) para tiempos y contadores.
- **Biblioteca 100 % offline en IndexedDB:** importación local de audio sin librerías externas (etiquetas ID3v2/ID3v1, carátula embebida, duración real y deduplicación por hash SHA-256). Tus archivos nunca salen del dispositivo.
- **Motor de doble cola (`userQueue` + `contextQueue`):** separación estricta entre la cola prioritaria manual (FIFO) y el contexto activo (playlist, álbum, artista o biblioteca), con `shuffle` Fisher-Yates exclusivo sobre `contextQueue` y `repeatMode` (`off`, `context`, `track`).
- **Reanudar sesión, Favoritos e Historial:** restauración automática de pista, segundo exacto y colas al reabrir la app en iOS (sin reproducción automática inesperada), colección fija **Favoritas («Me gusta»)** y sección **Escuchadas recientemente**.
- **Colecciones automáticas y Playlists Inteligentes:** agrupación automática por **Artistas** (detectando colaboraciones `ft.` / `feat.` sin romper dúos con `&`) y **Álbumes**, además de playlists manuales y playlists inteligentes dinámicas por artista.
- **Buscador instantáneo con filtros:** filtrado sin tildes ni mayúsculas por categorías (*Todo*, *Canciones*, *Artistas*, *Álbumes* y *Playlists*) sobre metadatos ligeros.
- **Sleep Timer seguro para pantalla bloqueada en iOS:** apagado automático por minutos prefijados (15, 30, 45 y 60 min) o **Al terminar esta canción**, evaluado en `timeupdate`/`ended` sin depender de `AudioContext`.
- **Gestos táctiles a 60 FPS:** *Swipe to Queue* con desplazamiento elástico acelerado por GPU (`translate3d`) en filas de canciones y *Drag to Reorder* nativo con Pointer Events en la cola de reproducción y playlists manuales.
- **Backup y restauración JSON:** exportación ligera de playlists y favoritos en `kova-backup-YYYY-MM-DD.json` (sin binarios `Blob`) e importación validada que empareja pistas por `id` o por `título + artista` normalizados (y duración aproximada `±2 s`), fusionando sin sobrescribir destructivamente.

---

## Decisiones de arquitectura para iOS Safari

- **Singleton `HTMLAudioElement` fuera de React (`src/lib/audioController.ts`):** evita desmontajes de audio al navegar, prescinde de `AudioContext` (que iOS silencia al bloquear la pantalla) y encadena la transición de pistas en el mismo ciclo del evento `ended`, integrando controles de pantalla de bloqueo y Dynamic Island mediante `navigator.mediaSession`.
- **Liberación estricta de `ObjectURL`:** cada pista o carátula temporal creada con `URL.createObjectURL()` se revoca explícitamente con `URL.revokeObjectURL()` al cambiar de pista, descargar un backup o desmontar componentes para evitar fugas de RAM en WebKit.
- **IndexedDB sin Blobs en Zustand:** `audioBlob` y `coverBlob` permanecen únicamente en IndexedDB; Zustand y la interfaz operan solo con IDs y resúmenes ligeros (`TrackSummary`), cargando cada `audioBlob` bajo demanda al reproducir.
- **Navegación SPA sin recargas RSC offline:** la navegación entre pestañas y colecciones locales usa la History API (`pushState`/`popstate`) en cliente, evitando peticiones RSC fallidas y cortes de reproducción en Modo Avión.
- **Service Worker con versionado automático `kova-cache-`:** generado en `predev`/`prebuild` (`scripts/generate-sw.mjs`), purga cachés obsoletas al activarse y aplica actualizaciones bajo confirmación del usuario (`SKIP_WAITING`) para no interrumpir nunca una canción en curso.

---

## Instalación local

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## Instalar Kova como PWA

> **Requisito:** Para activar el Service Worker offline y la instalación PWA fuera de `localhost`, la aplicación debe servirse bajo **HTTPS**.

### En iOS / iPadOS (Safari)
1. Abre [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) en **Safari**.
2. Toca **Compartir** en la barra inferior.
3. Selecciona **Añadir a pantalla de inicio** y confirma con **Añadir**.

### En Android (Chrome)
1. Abre [https://kovaplayer.vercel.app](https://kovaplayer.vercel.app) en **Google Chrome**.
2. Toca el menú (`⋮`) en la esquina superior derecha.
3. Pulsa **Instalar aplicación** (o **Añadir a pantalla de inicio**).

---

## Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [`LICENSE`](./LICENSE) para más detalles.
