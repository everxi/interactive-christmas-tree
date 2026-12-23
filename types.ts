export enum TreeMorphState {
  INTRO_MORPH = 'INTRO_MORPH',
  INTRO_RIBBON = 'INTRO_RIBBON',
  SCATTERED = 'SCATTERED',
  MORPHING = 'MORPHING',
  TREE_SHAPE = 'TREE_SHAPE',
  RIDE_RIBBON = 'RIDE_RIBBON',
  RIDE_FIREWORK = 'RIDE_FIREWORK',
  RIDE_PREPARE = 'RIDE_PREPARE',
  RIDE = 'RIDE'
}

export type ThemeId = 'classic' | 'sakura' | 'aurora' | 'champagne';

export interface ThemeConfig {
  id: ThemeId;
  label: {
    zh: string;
    en: string;
  };
  swatch: string;
  uiAccent: string;
  titleGradient: [string, string, string];
  background: string;
  foliageDark: string;
  foliageLight: string;
  foliageAccents: [string, string, string];
  ornamentColor: string;
  ornamentEmissive: string;
  ribbon: string;
  star: string;
  starEmissive: string;
  starLight: string;
  baseRings: string;
  snow: string;
  gifts: string[];
  explosionPalette: string[];
}

export interface TreeConfig {
  foliageCount: number;
  ornamentCount: number;
  giftCount: number;
  polaroidCount: number;
  treeHeight: number;
  treeRadius: number;
  chaosRadius: number;
}

export type Vec3 = [number, number, number];
