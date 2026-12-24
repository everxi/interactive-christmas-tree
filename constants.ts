import { ThemeConfig, ThemeId, TreeConfig } from './types';

export const TREE_CONFIG: TreeConfig = {
  foliageCount: 35000,
  ornamentCount: 150,
  giftCount: 45,
  polaroidCount: 24,
  treeHeight: 18,
  treeRadius: 6,
  chaosRadius: 10,
};

// If you want to ship static photos, list filenames here from `public/static/photos`.
// Example: export const STATIC_PHOTO_FILES: string[] = ['photo-1.jpg', 'photo-2.png']
// Leave empty to disable static photo ornaments.
export const STATIC_PHOTO_FILES: string[] = [
  'photo-01.jpg',
  'photo-02.jpg',
  'photo-03.jpg',
  'photo-04.jpg',
  'photo-05.jpg',
  'photo-06.jpg',
  'photo-07.jpg',
  'photo-08.jpg',
  'photo-09.jpg',
  'photo-10.jpg',
  'photo-11.jpg',
  'photo-12.jpg',
  'photo-13.jpg',
  'photo-14.jpg',
  'photo-15.jpg',
  'photo-16.jpg',
  'photo-17.jpg',
  'photo-18.jpg',
  'photo-19.jpg',
  'photo-20.jpg',
  'photo-21.jpg',
  'photo-22.jpg',
  'photo-23.jpg',
  'photo-24.jpg',
];

export const COLORS = {
  background: '#050810',
  foliage: '#0f4d22',
  foliageHighlight: '#4ade80',
  ornamentGold: '#ffd700',
  ornamentRed: '#d92626',
  ribbon: '#fcd34d',
  star: '#fff5b6',
  snow: '#ffffff',
  giftRed: '#ef4444',
  giftGreen: '#22c55e',
  giftBlue: '#3b82f6',
  giftGold: '#eab308',
};

export const EXPLOSION_PALETTE = [
  '#FFD98A', // Warm Gold
  '#FFC1D9', // Soft Pink
  '#CFE9FF', // Sky Blue
  '#CFF5EC', // Mint Cyan
  '#FFFFFF', // Ivory White
];

export const THEMES: Record<ThemeId, ThemeConfig> = {
  classic: {
    id: 'classic',
    label: { zh: '经典暖金', en: 'Classic' },
    swatch: '#ffd700',
    uiAccent: '#ffd700',
    titleGradient: ['#ffffff', '#ffd700', '#ffffff'],
    background: '#050810',
    foliageDark: '#0f4d22',
    foliageLight: '#4ade80',
    foliageAccents: ['#ffd700', '#ff0066', '#ffffff'],
    ornamentColor: '#ffd700',
    ornamentEmissive: '#ffaa00',
    ribbon: '#fcd34d',
    star: '#ffd700',
    starEmissive: '#ffaa00',
    starLight: '#ffcc00',
    baseRings: '#ffd700',
    snow: '#ffffff',
    gifts: ['#ef4444', '#22c55e', '#3b82f6', '#eab308', '#d92626'],
    explosionPalette: ['#FFD98A', '#FFC1D9', '#CFE9FF', '#CFF5EC', '#FFFFFF'],
  },
  sakura: {
    id: 'sakura',
    label: { zh: '粉金梦境', en: 'Sakura' },
    swatch: '#f472b6',
    uiAccent: '#f9a8d4',
    titleGradient: ['#ffffff', '#f9a8d4', '#ffd700'],
    background: '#120612',
    foliageDark: '#7c1d4c',
    foliageLight: '#f9a8d4',
    foliageAccents: ['#ffd700', '#ff66b2', '#fff1f5'],
    ornamentColor: '#f9a8d4',
    ornamentEmissive: '#f472b6',
    ribbon: '#fbcfe8',
    star: '#ffe4e6',
    starEmissive: '#f472b6',
    starLight: '#f9a8d4',
    baseRings: '#f9a8d4',
    snow: '#ffe4f0',
    gifts: ['#f472b6', '#fb7185', '#fde68a', '#e879f9', '#fda4af'],
    explosionPalette: ['#FFC1D9', '#FFD98A', '#F9A8D4', '#E9D5FF', '#FFFFFF'],
  },
  aurora: {
    id: 'aurora',
    label: { zh: '极光冰蓝', en: 'Aurora' },
    swatch: '#38bdf8',
    uiAccent: '#7dd3fc',
    titleGradient: ['#ffffff', '#7dd3fc', '#a5f3fc'],
    background: '#030917',
    foliageDark: '#0c4a6e',
    foliageLight: '#38bdf8',
    foliageAccents: ['#a5f3fc', '#818cf8', '#ffffff'],
    ornamentColor: '#bae6fd',
    ornamentEmissive: '#38bdf8',
    ribbon: '#7dd3fc',
    star: '#e0f2fe',
    starEmissive: '#38bdf8',
    starLight: '#7dd3fc',
    baseRings: '#38bdf8',
    snow: '#e0f2fe',
    gifts: ['#38bdf8', '#818cf8', '#2dd4bf', '#e2e8f0', '#60a5fa'],
    explosionPalette: ['#CFE9FF', '#CFF5EC', '#A5F3FC', '#C7D2FE', '#FFFFFF'],
  },
  champagne: {
    id: 'champagne',
    label: { zh: '香槟流金', en: 'Champagne' },
    swatch: '#f59e0b',
    uiAccent: '#fcd34d',
    titleGradient: ['#ffffff', '#fcd34d', '#f59e0b'],
    background: '#0d0904',
    foliageDark: '#78350f',
    foliageLight: '#fcd34d',
    foliageAccents: ['#ffffff', '#fb923c', '#fef08a'],
    ornamentColor: '#fde68a',
    ornamentEmissive: '#f59e0b',
    ribbon: '#fef08a',
    star: '#fffbeb',
    starEmissive: '#fbbf24',
    starLight: '#fcd34d',
    baseRings: '#fbbf24',
    snow: '#fef3c7',
    gifts: ['#f59e0b', '#fbbf24', '#d97706', '#fef3c7', '#fb923c'],
    explosionPalette: ['#FFD98A', '#FDE68A', '#FDBA74', '#FEF9C3', '#FFFFFF'],
  },
};

export const THEME_LIST: ThemeConfig[] = [
  THEMES.classic,
  THEMES.sakura,
  THEMES.aurora,
  THEMES.champagne,
];

// Animation durations in seconds
export const DURATIONS = {
  introMorph: 7.0,
  morph: 3.5,
  ribbon: 4.0,
  star: 1.0,
  ridePrepare: 2.0,
  ride: 88.0,
  firework: 16.5,
};
