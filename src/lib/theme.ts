export type ThemeId =
  | 'kova'
  | 'navy'
  | 'forest'
  | 'burgundy'
  | 'light'
  | 'warm';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  scheme: 'dark' | 'light';
  base: string;
  surface: string;
  active: string;
  elevated: string;
  textPrimary: string;
  textSecondary: string;
  accent: string;
  accentForeground: string;
  borderSubtle: string;
}

export const THEME_STORAGE_KEY = 'kova-theme';

export const THEMES: ReadonlyArray<ThemeDefinition> = [
  {
    id: 'kova',
    name: 'Bermellón Estudio',
    subtitle: 'Carbón cálido de estudio con acento bermellón',
    scheme: 'dark',
    base: '#0B0A0B',
    surface: '#141213',
    active: '#1C191A',
    elevated: '#211D1F',
    textPrimary: '#F5F3F0',
    textSecondary: '#C2BCB9',
    accent: '#E85D4A',
    accentForeground: '#0B0A0B',
    borderSubtle: 'rgba(245, 243, 240, 0.09)',
  },
  {
    id: 'navy',
    name: 'Azul Medianoche',
    subtitle: 'Fondo marino profundo y azul cielo',
    scheme: 'dark',
    base: '#0F172A',
    surface: '#1E293B',
    active: '#293548',
    elevated: '#334155',
    textPrimary: '#F8FAFC',
    textSecondary: '#B8C6D8',
    accent: '#38BDF8',
    accentForeground: '#0F172A',
    borderSubtle: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'forest',
    name: 'Verde Bosque',
    subtitle: 'Fondo esmeralda nocturno',
    scheme: 'dark',
    base: '#0D1F1A',
    surface: '#152E27',
    active: '#1E3F36',
    elevated: '#254E43',
    textPrimary: '#F0FDF4',
    textSecondary: '#ADC7BE',
    accent: '#34D399',
    accentForeground: '#0D1F1A',
    borderSubtle: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'burgundy',
    name: 'Burdeos',
    subtitle: 'Vino oscuro con acento coral',
    scheme: 'dark',
    base: '#230F17',
    surface: '#331722',
    active: '#431E2D',
    elevated: '#522638',
    textPrimary: '#FFF1F2',
    textSecondary: '#D4AEB8',
    accent: '#FB7185',
    accentForeground: '#230F17',
    borderSubtle: 'rgba(255,255,255,0.10)',
  },
  {
    id: 'light',
    name: 'Claro Minimal',
    subtitle: 'Gris limpio y tinta grafito',
    scheme: 'light',
    base: '#F4F4F5',
    surface: '#FFFFFF',
    active: '#E4E4E7',
    elevated: '#FFFFFF',
    textPrimary: '#18181B',
    textSecondary: '#52525B',
    accent: '#18181B',
    accentForeground: '#FFFFFF',
    borderSubtle: 'rgba(0,0,0,0.08)',
  },
  {
    id: 'warm',
    name: 'Papel Cálido',
    subtitle: 'Crema editorial y terracota',
    scheme: 'light',
    base: '#F3ECE1',
    surface: '#FAF6F0',
    active: '#E8DEC8',
    elevated: '#FFFDF9',
    textPrimary: '#261F1B',
    textSecondary: '#4F443D',
    accent: '#C2410C',
    accentForeground: '#FFFFFF',
    borderSubtle: 'rgba(38,31,27,0.10)',
  },
];

export function isValidTheme(value: string | null): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return 'kova';
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidTheme(raw)) return raw;
    if (raw !== null) {
      window.localStorage.setItem(THEME_STORAGE_KEY, 'kova');
    }
    return 'kova';
  } catch {
    return 'kova';
  }
}

export function applyTheme(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const def = THEMES.find((t) => t.id === themeId) ?? THEMES[0];

  document.documentElement.dataset.theme = def.id;
  document.documentElement.style.colorScheme = def.scheme;

  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, def.id);
  } catch {
    /* almacenamiento restringido */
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

/** Script inline síncrono para evitar parpadeo de fondo y barra de estado al arrancar. */
export const THEME_INIT_SCRIPT = `(function(){try{var m={kova:["#0B0A0B","dark"],navy:["#0F172A","dark"],forest:["#0D1F1A","dark"],burgundy:["#230F17","dark"],light:["#F4F4F5","light"],warm:["#F3ECE1","light"]};var s=localStorage.getItem("${THEME_STORAGE_KEY}");var t=s&&m[s]?s:"kova";if(s&&!m[s])localStorage.setItem("${THEME_STORAGE_KEY}","kova");document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=m[t][1];var metas=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<metas.length;i++)metas[i].setAttribute("content",m[t][0]);}catch(e){document.documentElement.dataset.theme="kova";}})();`;
