---
name: kova-ui-system
description: Define el sistema de diseño visual de Kova ("Lavanda y Carbón"), geometría arquitectónica squircle, tipografía tabular-nums, estructura mobile-first y componentes de interfaz Hi-Fi minimalistas. Úsala siempre que crees o estilices vistas, pantallas, tarjetas de playlists, listados de canciones, el Mini-Player, la barra de navegación inferior o estilos con Tailwind CSS.
---
# Kova UI System

Aplica una ingeniería de interfaz sobria, minimalista y arquitectónica inspirada en equipos Hi-Fi modernos, evitando cualquier patrón visual genérico de IA (brillos neón, sombras moradas o degradados estridentes).

## Cuándo usarla

- Al crear o modificar cualquier componente visual en `src/components/` o vistas en `src/app/`.
- Al definir variables de tema en Tailwind CSS o `globals.css`.
- Al diseñar las listas de canciones, cabeceras de colecciones, el reproductor minimizado (`MiniPlayer`) o la vista a pantalla completa (`FullScreenPlayer`).

## Pasos y arquitectura

### 1. Aplicar Design Tokens estrictos ("Lavanda y Carbón" por defecto + 5 temas alternativos)

Usa exclusivamente las variables CSS semánticas (`var(--bg-base)`, `var(--bg-surface)`, etc.) para que todos los componentes funcionen en los 6 temas disponibles. Los tokens del tema predeterminado `kova` son:

- `--bg-base`: `#0B0A0F`
- `--bg-surface`: `#14121B`
- `--bg-surface-hover`: `#1B1824`
- `--bg-elevated`: `#1E1B29`
- `--accent`: `#A78BFA`
- `--accent-foreground`: `#0B0A0F`
- `--text-primary`: `#F4F4F5`
- `--text-secondary`: `#A1A1AA`
- `--border-subtle`: `rgba(255, 255, 255, 0.08)`

### 2. Geometría arquitectónica y tipografía Hi-Fi

- Sustituye píldoras (`rounded-full`) por esquinas tipo squircle (`rounded-xl` / `rounded-2xl`) acompañadas de borde sutil `1px solid var(--border-subtle)`.
- Usa `rounded-2xl` también en tarjetas y avatares de artistas en lugar de círculos estrictos.
- Aplica `tabular-nums` en todos los tiempos, duraciones y contadores de biblioteca o cola para evitar saltos horizontales durante la reproducción.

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
