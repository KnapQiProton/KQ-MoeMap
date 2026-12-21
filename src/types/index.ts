export interface GradientStop {
  id: string;
  color: string; // Hex string e.g. "#FF85A2"
  offset: number; // 0.0 to 1.0
}

export interface Palette {
  id: string;
  name: string;
  category: 'moe' | 'tech' | 'dark' | 'nature' | 'retro' | 'art';
  keywords: string[];
  stops: string[]; // Array of hex colors
  description?: string;
}

export interface SampleImage {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  thumb?: string;
}

export interface ImageAdjustments {
  brightness: number; // 0 to 2, default 1
  contrast: number;   // 0 to 2, default 1
  gamma: number;      // 0.1 to 3, default 1
  intensity: number;  // 0 to 100 (%), default 100 — final blend of the filtered result over the adjusted original
}

export interface PostProcessingEffects {
  glow: number;       // 0 to 100 (%), default 0 (off) — user enables it manually
  glowRadius: number; // default 4, range 0 to 20 (feGaussianBlur stdDeviation)
  enableGlitch: boolean;     // default false
  glitchIntensity: number;  // default 5, range 0 to 20
}

/**
 * A user-saved full look: gradient stops (with their exact offsets) plus the
 * complete adjustment and post-processing pipeline state. The source image
 * is never stored — a preset can be applied to any image.
 */
export interface SavedPreset {
  id: string;
  name: string;
  createdAt: number;
  stops: GradientStop[];
  adjustments: ImageAdjustments;
  postProcessing: PostProcessingEffects;
}

export type ExportFormat = 'png' | 'jpeg' | 'webp';
