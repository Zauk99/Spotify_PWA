export type ThemeId = 'spotify' | 'oled' | 'crimson' | 'amber' | 'slate';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  base: string;
  surface: string;
  active: string;
  elevated: string;
  accent: string;
  accentForeground: string;
}

export const THEME_STORAGE_KEY = 'spotify-local-theme';

export const THEMES: ReadonlyArray<ThemeDefinition> = [
  {
    id: 'spotify',
    name: 'Spotify',
    subtitle: 'Clásico verde oscuro',
    base: '#121212',
    surface: '#181818',
    active: '#242424',
    elevated: '#282828',
    accent: '#1DB954',
    accentForeground: '#000000',
  },
  {
    id: 'oled',
    name: 'Monocromo OLED',
    subtitle: 'Negro puro y alto contraste',
    base: '#000000',
    surface: '#121212',
    active: '#1E1E1E',
    elevated: '#242424',
    accent: '#FFFFFF',
    accentForeground: '#000000',
  },
  {
    id: 'crimson',
    name: 'Carmesí',
    subtitle: 'Acento rojo intenso',
    base: '#0A0A0A',
    surface: '#161616',
    active: '#242424',
    elevated: '#2B2B2B',
    accent: '#FA243C',
    accentForeground: '#FFFFFF',
  },
  {
    id: 'amber',
    name: 'Ámbar Hi-Fi',
    subtitle: 'Cálido estilo analógico',
    base: '#101010',
    surface: '#1A1918',
    active: '#262422',
    elevated: '#2E2B28',
    accent: '#E5A00D',
    accentForeground: '#000000',
  },
  {
    id: 'slate',
    name: 'Azul Hielo',
    subtitle: 'Pizarra nocturna fría',
    base: '#0B0E14',
    surface: '#141923',
    active: '#1F2736',
    elevated: '#263042',
    accent: '#60A5FA',
    accentForeground: '#0B0E14',
  },
];

export function isValidTheme(value: string | null): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return 'spotify';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(raw) ? raw : 'spotify';
  } catch {
    return 'spotify';
  }
}

export function applyTheme(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const def = THEMES.find((t) => t.id === themeId) ?? THEMES[0];

  document.documentElement.dataset.theme = def.id;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, def.id);
  } catch {
    /* modo privado / almacenamiento restringido */
  }

  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach((meta) => meta.setAttribute('content', def.base));
  } else {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = def.base;
    document.head.appendChild(meta);
  }
}

/** Script inline síncrono para evitar parpadeo de tema antes de hidratar React. */
export const THEME_INIT_SCRIPT = `(function(){try{var m={spotify:"#121212",oled:"#000000",crimson:"#0A0A0A",amber:"#101010",slate:"#0B0E14"};var s=localStorage.getItem("${THEME_STORAGE_KEY}");var t=s&&m[s]?s:"spotify";document.documentElement.dataset.theme=t;var el=document.querySelector('meta[name="theme-color"]');if(el)el.setAttribute("content",m[t]);}catch(e){document.documentElement.dataset.theme="spotify";}})();`;
