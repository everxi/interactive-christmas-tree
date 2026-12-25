import { create } from 'zustand';
import { ThemeId, TreeMorphState } from './types';
import { STATIC_PHOTO_FILES } from './constants';
import { pickPhotoCaptions } from './utils/photoQuotes';

// Shared 60fps-friendly mutable state for tree/ground snow accumulation & shedding
export const snowDynamics = {
  progress: 0,     // 0..1 linear timer progress (over 120s)
  accumulation: 0, // 0 = bare, 1 = fully snow-covered (smoothstep of progress)
  shedPulse: 0,    // 0..1 burst intensity when shaking off snow
  stillTimer: 0,   // seconds spent stationary in gathered TREE_SHAPE
  shedding: false, // true while the post-flight snow is shaking off
  isRotating: false,
};

interface AppState {
  treeState: TreeMorphState;
  morphProgress: number; // 0 to 1
  ribbonProgress: number; // 0 to 1
  starProgress: number; // 0 to 1
  
  // Camera / Gesture State
  isCameraEnabled: boolean;
  isHandDetected: boolean;
  gestureTargetX: number | null; // -1 to 1 (yaw control)
  gestureTargetY: number | null; // -1 to 1 (pitch control)

  // Wish & Celebration System
  wishCount: number; // Increment to trigger new wish
  hourlyCelebrationCount: number; // Increment on top-of-the-hour celebration
  lastAbsorptionTime: number; // Timestamp when tree absorbed energy
  isLastAbsorptionSpecial: boolean; // Tracks if the last wish was a special multicolor one
  isFlyingWish: boolean; // State to track if a wish is currently in flight
  uploadedPhotoUrls: string[];
  photoCaptions: string[]; // One caption per Polaroid, re-rolled on every startRide

  // Polaroid showcase during the camera ride (null when no photo is out)
  showcasedPhotoIndex: number | null;

  // UI Language & Theme (fixed to zh & classic)
  language: 'zh' | 'en';
  theme: ThemeId;

  // Actions
  setTreeState: (state: TreeMorphState) => void;
  setMorphProgress: (progress: number) => void;
  setRibbonProgress: (progress: number) => void;
  setStarProgress: (progress: number) => void;
  setCameraEnabled: (enabled: boolean) => void;
  setHandDetected: (detected: boolean) => void;
  setGestureTarget: (x: number | null, y: number | null) => void;
  setFlyingWish: (isFlying: boolean) => void;
  setUploadedPhotoUrls: (urls: string[]) => void;
  setShowcasedPhotoIndex: (index: number | null) => void;
  toggleLanguage: () => void;
  setTheme: (theme: ThemeId) => void;
  
  triggerWish: () => void;
  triggerHourlyCelebration: () => void;
  triggerAbsorption: (isSpecial?: boolean) => void;

  resetExperience: () => void;
  assembleTree: () => void;
  startRide: () => void;
  exitRide: () => void;
}

export const useStore = create<AppState>((set, get) => ({
  treeState: TreeMorphState.INTRO_MORPH,
  morphProgress: 0,
  ribbonProgress: 0,
  starProgress: 0,

  isCameraEnabled: false,
  isHandDetected: false,
  gestureTargetX: null,
  gestureTargetY: null,

  wishCount: 0,
  hourlyCelebrationCount: 0,
  lastAbsorptionTime: 0,
  isLastAbsorptionSpecial: false,
  isFlyingWish: false,
  uploadedPhotoUrls: [],
  photoCaptions: pickPhotoCaptions(STATIC_PHOTO_FILES.length),
  showcasedPhotoIndex: null,
  language: 'zh',
  theme: 'classic',

  setTreeState: (state) => set({ treeState: state }),
  setMorphProgress: (progress) => set({ morphProgress: progress }),
  setRibbonProgress: (progress) => set({ ribbonProgress: progress }),
  setStarProgress: (progress) => set({ starProgress: progress }),
  setCameraEnabled: (enabled) => set({ isCameraEnabled: enabled }),
  setHandDetected: (detected) => set({ isHandDetected: detected }),
  setGestureTarget: (x, y) => set({ gestureTargetX: x, gestureTargetY: y }),
  setFlyingWish: (isFlying) => set({ isFlyingWish: isFlying }),
  setUploadedPhotoUrls: (urls) => set({ uploadedPhotoUrls: urls }),
  setShowcasedPhotoIndex: (index) => set({ showcasedPhotoIndex: index }),
  toggleLanguage: () => set({ language: 'zh' }),
  setTheme: () => set({ theme: 'classic' }),

  triggerWish: () => set((state) => ({ wishCount: state.wishCount + 1 })),
  triggerHourlyCelebration: () =>
    set((state) => ({ hourlyCelebrationCount: state.hourlyCelebrationCount + 1 })),
  triggerAbsorption: (isSpecial = false) => set({ 
    lastAbsorptionTime: Date.now() / 1000,
    isLastAbsorptionSpecial: isSpecial
  }),

  resetExperience: () => {
    if (snowDynamics.accumulation > 0.05) {
      snowDynamics.shedPulse = 1.0;
    }
    set({
      treeState: TreeMorphState.SCATTERED,
      morphProgress: 0,
      ribbonProgress: 0,
      starProgress: 0,
      gestureTargetX: null,
      gestureTargetY: null,
      isHandDetected: false,
      isFlyingWish: false,
      showcasedPhotoIndex: null,
      isLastAbsorptionSpecial: false
    });
  },

  assembleTree: () => {
    const { treeState } = get();
    if (treeState !== TreeMorphState.SCATTERED) return;
    set({ treeState: TreeMorphState.MORPHING });
  },

  startRide: () => {
    const { treeState, morphProgress } = get();
    if (treeState !== TreeMorphState.TREE_SHAPE || morphProgress < 0.8) return;

    // Shake the settled snow off as the journey starts, then let it build
    // again from scratch during the flight.
    if (snowDynamics.accumulation > 0.05) {
      snowDynamics.shedPulse = 1.0;
      snowDynamics.shedding = true;
    } else {
      snowDynamics.shedding = false;
    }

    set({ 
      treeState: TreeMorphState.RIDE_RIBBON,
      ribbonProgress: 0,
      isCameraEnabled: false,
      isHandDetected: false,
      gestureTargetX: null,
      gestureTargetY: null,
      showcasedPhotoIndex: null,
      // Fresh random captions for every journey; quote #10 always lands on
      // the final photo via pickPhotoCaptions().
      photoCaptions: pickPhotoCaptions(STATIC_PHOTO_FILES.length)
    });
  },

  exitRide: () => {
    set({
      treeState: TreeMorphState.TREE_SHAPE,
      ribbonProgress: 0,
      showcasedPhotoIndex: null
    });
  }
}));
