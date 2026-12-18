import type { FontChoice, Settings, ThemeId } from '../lib/types';
import { setActiveLanguage } from '../i18n';

export interface Theme {
  id: ThemeId;
  name: string;
  hint: string;
  mode: 'dark' | 'light';
  defaultAccent: string;
  vars: Record<string, string>;
}

export const THEMES: Theme[] = [
  {
    id: 'midnight',
    name: 'Mitternacht',
    hint: 'Ruhiges Dunkel, klarer Fokus',
    mode: 'dark',
    defaultAccent: '#c8f169',
    vars: {
      '--bg': '#0b0d12',
      '--bg-soft': '#0f1219',
      '--panel': '#141821',
      '--panel-2': '#1a1f2b',
      '--panel-3': '#222838',
      '--border': 'rgba(255,255,255,0.075)',
      '--border-strong': 'rgba(255,255,255,0.16)',
      '--text': '#f3f1ea',
      '--text-soft': '#c6c8cf',
      '--muted': '#8c93a3',
      '--faint': '#5f6676',
      '--canvas': '#0d1017',
      '--canvas-dot': 'rgba(255,255,255,0.11)',
      '--shadow': '0 1px 2px rgba(0,0,0,0.35), 0 18px 44px rgba(0,0,0,0.34)',
      '--shadow-sm': '0 1px 2px rgba(0,0,0,0.3), 0 6px 16px rgba(0,0,0,0.22)',
      '--glass': 'rgba(16,19,27,0.84)',
      '--hover': 'rgba(255,255,255,0.055)',
      '--danger': '#ff7a70',
      '--success': '#7ddc9a',
    },
  },
  {
    id: 'paper',
    name: 'Papier',
    hint: 'Warmes Hell, wie ein Notizbuch',
    mode: 'light',
    defaultAccent: '#e4573a',
    vars: {
      '--bg': '#f0ebe1',
      '--bg-soft': '#e9e3d7',
      '--panel': '#fbf8f2',
      '--panel-2': '#f2ede3',
      '--panel-3': '#e9e2d5',
      '--border': 'rgba(45,35,20,0.11)',
      '--border-strong': 'rgba(45,35,20,0.22)',
      '--text': '#26221a',
      '--text-soft': '#4e473b',
      '--muted': '#7e7565',
      '--faint': '#a79d8b',
      '--canvas': '#f5f0e6',
      '--canvas-dot': 'rgba(50,40,20,0.18)',
      '--shadow': '0 1px 2px rgba(60,45,20,0.07), 0 16px 36px rgba(60,45,20,0.11)',
      '--shadow-sm': '0 1px 2px rgba(60,45,20,0.06), 0 5px 14px rgba(60,45,20,0.08)',
      '--glass': 'rgba(251,248,242,0.86)',
      '--hover': 'rgba(45,35,20,0.055)',
      '--danger': '#c8423a',
      '--success': '#2f8f57',
    },
  },
  {
    id: 'mist',
    name: 'Nebel',
    hint: 'Kühles Hell, technisch und still',
    mode: 'light',
    defaultAccent: '#2f6feb',
    vars: {
      '--bg': '#e8edf3',
      '--bg-soft': '#dfe6ee',
      '--panel': '#f9fbfd',
      '--panel-2': '#eff3f8',
      '--panel-3': '#e5ebf2',
      '--border': 'rgba(20,40,65,0.11)',
      '--border-strong': 'rgba(20,40,65,0.22)',
      '--text': '#14202c',
      '--text-soft': '#3a4a5c',
      '--muted': '#67788a',
      '--faint': '#98a6b5',
      '--canvas': '#f1f5f9',
      '--canvas-dot': 'rgba(20,50,80,0.19)',
      '--shadow': '0 1px 2px rgba(20,40,70,0.07), 0 16px 36px rgba(20,40,70,0.11)',
      '--shadow-sm': '0 1px 2px rgba(20,40,70,0.06), 0 5px 14px rgba(20,40,70,0.08)',
      '--glass': 'rgba(249,251,253,0.86)',
      '--hover': 'rgba(20,40,65,0.055)',
      '--danger': '#c63c45',
      '--success': '#22875a',
    },
  },
  {
    id: 'forest',
    name: 'Wald',
    hint: 'Tiefes Grün, entspannt für lange Nächte',
    mode: 'dark',
    defaultAccent: '#f0b35b',
    vars: {
      '--bg': '#0a1310',
      '--bg-soft': '#0d1915',
      '--panel': '#10201b',
      '--panel-2': '#152a23',
      '--panel-3': '#1c352c',
      '--border': 'rgba(215,245,225,0.085)',
      '--border-strong': 'rgba(215,245,225,0.18)',
      '--text': '#eef4ed',
      '--text-soft': '#c1d0c7',
      '--muted': '#8aa096',
      '--faint': '#5d746a',
      '--canvas': '#0c1714',
      '--canvas-dot': 'rgba(220,245,225,0.10)',
      '--shadow': '0 1px 2px rgba(0,0,0,0.35), 0 18px 44px rgba(0,0,0,0.34)',
      '--shadow-sm': '0 1px 2px rgba(0,0,0,0.3), 0 6px 16px rgba(0,0,0,0.22)',
      '--glass': 'rgba(14,28,23,0.84)',
      '--hover': 'rgba(220,245,225,0.06)',
      '--danger': '#ff8378',
      '--success': '#87d9a0',
    },
  },
  {
    id: 'ember',
    name: 'Glut',
    hint: 'Warmes Pflaumen-Dunkel mit Charakter',
    mode: 'dark',
    defaultAccent: '#ff8f6b',
    vars: {
      '--bg': '#120e13',
      '--bg-soft': '#18111a',
      '--panel': '#201722',
      '--panel-2': '#291d2b',
      '--panel-3': '#352536',
      '--border': 'rgba(255,230,240,0.085)',
      '--border-strong': 'rgba(255,230,240,0.18)',
      '--text': '#f8eef2',
      '--text-soft': '#d5c2cc',
      '--muted': '#a48e9b',
      '--faint': '#75616e',
      '--canvas': '#171018',
      '--canvas-dot': 'rgba(255,220,235,0.10)',
      '--shadow': '0 1px 2px rgba(0,0,0,0.35), 0 18px 44px rgba(0,0,0,0.34)',
      '--shadow-sm': '0 1px 2px rgba(0,0,0,0.3), 0 6px 16px rgba(0,0,0,0.22)',
      '--glass': 'rgba(27,18,29,0.85)',
      '--hover': 'rgba(255,230,240,0.06)',
      '--danger': '#ff8274',
      '--success': '#86d9a4',
    },
  },
];

export const THEME_MAP: Record<ThemeId, Theme> = THEMES.reduce(
  (map, theme) => ({ ...map, [theme.id]: theme }),
  {} as Record<ThemeId, Theme>,
);

export const ACCENTS: { key: string; name: string; value: string }[] = [
  { key: 'lime', name: 'Limette', value: '#c8f169' },
  { key: 'coral', name: 'Koralle', value: '#ff8f6b' },
  { key: 'amber', name: 'Bernstein', value: '#f0b35b' },
  { key: 'sky', name: 'Himmel', value: '#5aa9f8' },
  { key: 'violet', name: 'Veilchen', value: '#a78bfa' },
  { key: 'rose', name: 'Rose', value: '#f472b6' },
  { key: 'mint', name: 'Minze', value: '#5fd4b0' },
  { key: 'graphite', name: 'Graphit', value: '#9aa3b2' },
];

const FONT_STACKS: Record<FontChoice, { ui: string; display: string }> = {
  sans: {
    ui: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", Arial, sans-serif',
    display: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", Arial, sans-serif',
  },
  serif: {
    ui: '"New York", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
    display: '"New York", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  },
  mono: {
    ui: '"SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace',
    display: '"SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace',
  },
};

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((char) => char + char)
          .join('')
      : clean;
  const value = Number.parseInt(full, 16);
  if (Number.isNaN(value)) return [255, 255, 255];
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Returns a dark or light ink color with good contrast on the given background. */
export function readableInk(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.42 ? '#10130c' : '#ffffff';
}

export function resolveAccent(settings: Pick<Settings, 'theme' | 'accent'>): string {
  return settings.accent || THEME_MAP[settings.theme].defaultAccent;
}

/** Writes all appearance settings to CSS custom properties on <html>. */
export function applyAppearance(settings: Settings): void {
  const root = document.documentElement;
  const theme = THEME_MAP[settings.theme] ?? THEMES[0];
  for (const [key, value] of Object.entries(theme.vars)) {
    root.style.setProperty(key, value);
  }

  const accent = resolveAccent(settings);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-contrast', readableInk(accent));
  root.style.setProperty('--accent-soft', `color-mix(in srgb, ${accent} 16%, transparent)`);
  root.style.setProperty('--accent-border', `color-mix(in srgb, ${accent} 45%, transparent)`);

  root.style.setProperty('--radius', `${settings.corners}px`);
  root.style.setProperty('--radius-sm', `${Math.max(6, Math.round(settings.corners * 0.58))}px`);
  root.style.setProperty('--radius-lg', `${Math.round(settings.corners * 1.35)}px`);
  root.style.setProperty('--radius-pill', '999px');

  const fonts = FONT_STACKS[settings.font] ?? FONT_STACKS.sans;
  root.style.setProperty('--font-ui', fonts.ui);
  root.style.setProperty('--font-display', fonts.display);
  root.style.setProperty('--font-scale', String(settings.fontScale));
  root.style.fontSize = `calc(16px * ${settings.fontScale})`;
  root.classList.toggle('reduce-motion', settings.reduceMotion);
  root.classList.toggle('density-compact', settings.density === 'compact');
  root.dataset.theme = settings.theme;
  root.style.colorScheme = theme.mode;
  setActiveLanguage(settings.language ?? 'de');
}
