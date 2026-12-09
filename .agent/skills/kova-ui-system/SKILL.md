---
name: kova-ui-system
description: Define el sistema de diseño visual de Kova ("Bermellón Estudio"), tipografía Editorial / Vinilo (Instrument Serif, DM Sans, IBM Plex Mono), contraste AAA (>= 7:1), geometría arquitectónica squircle, estructura mobile-first y componentes de interfaz Hi-Fi minimalistas. Úsala siempre que crees o estilices vistas, pantallas, tarjetas de playlists, listados de canciones, el Mini-Player, la barra de navegación inferior o estilos con Tailwind CSS.
---
# Kova UI System

Aplica una ingeniería de interfaz sobria, minimalista y arquitectónica inspirada en equipos Hi-Fi modernos, evitando cualquier patrón visual genérico de IA (brillos neón, sombras moradas o degradados estridentes).

## Cuándo usarla

- Al crear o modificar cualquier componente visual en `src/components/` o vistas en `src/app/`.
- Al definir variables de tema en Tailwind CSS o `globals.css`.
- Al diseñar las listas de canciones, cabeceras de colecciones, el reproductor minimizado (`MiniPlayer`) o la vista a pantalla completa (`FullScreenPlayer`).

## Pasos y arquitectura

### 1. Aplicar Design Tokens estrictos ("Bermellón Estudio" por defecto + 5 temas alternativos)

Usa exclusivamente las variables CSS semánticas (`var(--bg-base)`, `var(--bg-surface)`, etc.) para que todos los componentes funcionen en los 6 temas disponibles. Todo texto secundario (`--text-secondary`) debe mantener contraste WCAG AAA (`>= 7:1`) sobre su fondo. Los tokens del tema predeterminado `kova` son:

- `--bg-base`: `#0B0A0B`
- `--bg-surface`: `#141213`
- `--bg-surface-hover`: `#1C191A`
- `--bg-elevated`: `#211D1F`
- `--accent`: `#E85D4A`
- `--accent-foreground`: `#0B0A0B`
- `--text-primary`: `#F5F3F0`
- `--text-secondary`: `#C2BCB9`
- `--border-subtle`: `rgba(245, 243, 240, 0.09)`

### 2. Geometría arquitectónica y tipografía Editorial / Vinilo

- **Display (`var(--font-display)` — `Instrument Serif`, 400 normal/italic):** para títulos editoriales (`h1`, cabeceras principales de Inicio/Biblioteca/Colección y wordmark de Kova) con tamaño generoso (`text-3xl`) y `font-normal` (sin negrita forzada).
- **Interfaz (`var(--font-sans)` — `DM Sans`):** para cuerpo, controles, navegación y metadatos generales.
- **Datos y tiempos (`var(--font-mono)` — `IBM Plex Mono`, 400/500):** aplica `font-mono` / `tabular-nums` en todos los tiempos, duraciones y contadores de biblioteca o cola para evitar saltos horizontales durante la reproducción.
- Sustituye píldoras (`rounded-full`) por esquinas tipo squircle (`rounded-xl` / `rounded-2xl`) acompañadas de borde sutil `1px solid var(--border-subtle)`.
- Usa `rounded-2xl` también en tarjetas y avatares de artistas en lugar de círculos estrictos.

### 3. Estructurar el Layout Mobile-First sin Scroll Roto

El contenedor principal funciona como una aplicación nativa a pantalla fija (`fixed inset-0`, `100dvh`, `overflow-hidden`), dividido en tres capas verticales:

1. Área de contenido principal (`.scroll-area`): único contenedor con scroll vertical.
2. `MiniPlayer` flotante: superficie `var(--bg-surface)` con borde `1px solid var(--border-subtle)`, esquinas `rounded-xl` y barra de progreso en `var(--accent)`.
3. `BottomNav` fija: barra inferior con desenfoque estático (`backdrop-blur-md`), respetando `env(safe-area-inset-bottom)`.

### 4. Ergonomía táctil (Thumb-Zone) y Degradado Ambiental

- Todo botón interactivo debe mantener un área táctil mínima de `44x44px` (`min-w-[44px] min-h-[44px]`).
- En `FullScreenPlayer` y cabeceras de colecciones, aplica un degradado ambiental sutil derivado de la carátula activa mezclado hacia `var(--bg-base)`, manteniendo el botón central de Play/Pausa como un bloque `rounded-2xl` limpio.

## Errores comunes a evitar

- Prohibido usar brillos neón, sombras moradas (`shadow-purple-*`) o degradados llamativos en botones.
- Prohibido superar las 200 líneas por componente: divide siempre en subcomponentes cohesivos.
- Nunca uses `100vh` sin control en móvil: mantén el shell fijo compatible con Safari iOS standalone.
