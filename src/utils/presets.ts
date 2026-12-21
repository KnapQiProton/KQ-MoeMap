import type { GradientStop, ImageAdjustments, PostProcessingEffects, SavedPreset } from '../types';
import { DEFAULT_ADJUSTMENTS, DEFAULT_POST_PROCESSING } from './svgEngine';

export const SAVED_PRESETS_STORAGE_KEY = 'kq-moemap-saved-presets-v1';
export const MAX_SAVED_PRESETS = 30;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeStops(value: unknown, presetIndex: number): GradientStop[] | null {
  if (!Array.isArray(value) || value.length < 2) return null;

  const stops: GradientStop[] = [];
  for (let idx = 0; idx < value.length; idx++) {
    const item = value[idx];
    if (!isRecord(item)) return null;
    const color = item.color;
    if (typeof color !== 'string' || !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) return null;
    const fallbackOffset = idx / (value.length - 1);
    stops.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id : `saved-stop-${presetIndex}-${idx}`,
      color,
      offset: sanitizeNumber(item.offset, 0, 1, fallbackOffset),
    });
  }
  return stops.sort((a, b) => a.offset - b.offset);
}

function sanitizeAdjustments(value: unknown): ImageAdjustments {
  if (!isRecord(value)) return { ...DEFAULT_ADJUSTMENTS };
  return {
    brightness: sanitizeNumber(value.brightness, 0, 2, DEFAULT_ADJUSTMENTS.brightness),
    contrast: sanitizeNumber(value.contrast, 0, 2, DEFAULT_ADJUSTMENTS.contrast),
    gamma: sanitizeNumber(value.gamma, 0.1, 3, DEFAULT_ADJUSTMENTS.gamma),
    intensity: sanitizeNumber(value.intensity, 0, 100, DEFAULT_ADJUSTMENTS.intensity),
  };
}

function sanitizePostProcessing(value: unknown): PostProcessingEffects {
  if (!isRecord(value)) return { ...DEFAULT_POST_PROCESSING };
  return {
    glow: sanitizeNumber(value.glow, 0, 100, DEFAULT_POST_PROCESSING.glow),
    glowRadius: sanitizeNumber(value.glowRadius, 0, 20, DEFAULT_POST_PROCESSING.glowRadius),
    enableGlitch: sanitizeBoolean(value.enableGlitch, DEFAULT_POST_PROCESSING.enableGlitch),
    glitchIntensity: sanitizeNumber(value.glitchIntensity, 0, 20, DEFAULT_POST_PROCESSING.glitchIntensity),
  };
}

/**
 * Validates untrusted preset data (e.g. from localStorage). Invalid presets
 * are dropped, numbers are clamped to their UI ranges, and at most
 * MAX_SAVED_PRESETS entries are kept.
 */
export function sanitizeSavedPresets(value: unknown): SavedPreset[] {
  if (!Array.isArray(value)) return [];

  const out: SavedPreset[] = [];
  const seenIds = new Set<string>();

  value.forEach((item, idx) => {
    if (out.length >= MAX_SAVED_PRESETS || !isRecord(item)) return;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!name) return;
    const stops = sanitizeStops(item.stops, idx);
    if (!stops) return;
    const createdAt = sanitizeNumber(item.createdAt, 0, Number.MAX_SAFE_INTEGER, 0);
    const id =
      typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `preset-${createdAt}-${idx}`;
    if (seenIds.has(id)) return;
    seenIds.add(id);
    out.push({
      id,
      name,
      createdAt,
      stops,
      adjustments: sanitizeAdjustments(item.adjustments),
      postProcessing: sanitizePostProcessing(item.postProcessing),
    });
  });

  return out;
}

export function loadSavedPresets(): SavedPreset[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(SAVED_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSavedPresets(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export function persistSavedPresets(presets: SavedPreset[]): void {
  try {
    localStorage.setItem(SAVED_PRESETS_STORAGE_KEY, JSON.stringify(presets));
  } catch {
    // Storage full or unavailable (private mode): presets simply won't persist.
  }
}
