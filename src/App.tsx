import { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { MagicPaletteSearch } from './components/MagicPaletteSearch';
import { ColorStopsEditor } from './components/ColorStopsEditor';
import { ImageAdjustmentsControl } from './components/ImageAdjustmentsControl';
import { PostProcessingControl } from './components/PostProcessingControl';
import { ImageUploader } from './components/ImageUploader';
import { PreviewCanvas } from './components/PreviewCanvas';
import { ExportPanel } from './components/ExportPanel';
import { AboutModal } from './components/AboutModal';
import { SvgFilterDefinition } from './components/SvgFilterDefinition';
import { CURATED_PALETTES } from './data/palettes';
import { DEFAULT_IMAGE } from './data/sampleImages';
import { DEFAULT_ADJUSTMENTS, DEFAULT_POST_PROCESSING } from './utils/svgEngine';
import { loadSavedPresets, persistSavedPresets, MAX_SAVED_PRESETS } from './utils/presets';
import type { GradientStop, Palette, ImageAdjustments, PostProcessingEffects, SavedPreset } from './types';

// Default initial stops based on Moe Pastel
const createInitialStops = (): GradientStop[] => {
  const defaultPalette = CURATED_PALETTES[0]; // Moe Pastel
  return defaultPalette.stops.map((color, idx) => ({
    id: `stop-${idx}-${Date.now()}`,
    color,
    offset: idx / (defaultPalette.stops.length - 1),
  }));
};

export function App() {
  // Dark mode state with persistence
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('kq-moemap-theme');
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Color stops state
  const [stops, setStops] = useState<GradientStop[]>(createInitialStops);
  const [activeStopId, setActiveStopId] = useState<string>(stops[0]?.id || 'stop-0');

  // Image pre-processing adjustments state
  const [adjustments, setAdjustments] = useState<ImageAdjustments>(DEFAULT_ADJUSTMENTS);

  // Image post-processing effects state (Glow, Tactical Glitch)
  const [postProcessing, setPostProcessing] = useState<PostProcessingEffects>(DEFAULT_POST_PROCESSING);

  // User-saved full presets, persisted in localStorage
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(loadSavedPresets);

  // Source image state
  const [imageUrl, setImageUrl] = useState<string>(DEFAULT_IMAGE);

  // About modal state
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  // Sync dark mode class on documentElement
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('kq-moemap-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('kq-moemap-theme', 'light');
    }
  }, [darkMode]);

  // Persist saved presets whenever they change
  useEffect(() => {
    persistSavedPresets(savedPresets);
  }, [savedPresets]);

  // Handle palette selection from Magic Search
  const handleSelectPalette = (palette: Palette) => {
    const newStops = palette.stops.map((color, idx) => ({
      id: `stop-${idx}-${Date.now()}`,
      color,
      offset: idx / (palette.stops.length - 1),
    }));
    setStops(newStops);
    setActiveStopId(newStops[0]?.id || '');
  };

  // Save the current full look (stops + adjustments + post-processing) as a preset.
  // Saving with an existing name (case-insensitive) overwrites that preset.
  const handleSavePreset = (rawName: string): 'saved' | 'updated' | 'limit' => {
    const name = rawName.trim();
    if (!name) return 'limit';
    const snapshot = {
      stops: [...stops]
        .sort((a, b) => a.offset - b.offset)
        .map((s) => ({ ...s })),
      adjustments: { ...adjustments },
      postProcessing: { ...postProcessing },
    };
    const existingIndex = savedPresets.findIndex(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    if (existingIndex >= 0) {
      setSavedPresets((prev) =>
        prev.map((p, i) => (i === existingIndex ? { ...p, ...snapshot } : p))
      );
      return 'updated';
    }
    if (savedPresets.length >= MAX_SAVED_PRESETS) return 'limit';
    const preset: SavedPreset = {
      id: `preset-${Date.now()}`,
      name,
      createdAt: Date.now(),
      ...snapshot,
    };
    setSavedPresets((prev) => [preset, ...prev]);
    return 'saved';
  };

  // Apply a saved preset, restoring stops (with fresh ids) and the full pipeline state
  const handleApplySavedPreset = (preset: SavedPreset) => {
    const newStops = [...preset.stops]
      .sort((a, b) => a.offset - b.offset)
      .map((s, idx) => ({
        id: `stop-${idx}-${Date.now()}`,
        color: s.color,
        offset: s.offset,
      }));
    setStops(newStops);
    setActiveStopId(newStops[0]?.id || '');
    setAdjustments({ ...preset.adjustments });
    setPostProcessing({ ...preset.postProcessing });
  };

  const handleDeleteSavedPreset = (id: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
  };

  // Add stop
  const handleAddStop = () => {
    const lastStop = stops[stops.length - 1];
    const newOffset = Math.min(1, Math.max(0, (stops[0]?.offset + lastStop?.offset) / 2));
    const newStop: GradientStop = {
      id: `stop-${Date.now()}`,
      color: '#FF85A2',
      offset: newOffset,
    };
    const nextStops = [...stops, newStop].sort((a, b) => a.offset - b.offset);
    setStops(nextStops);
    setActiveStopId(newStop.id);
  };

  // Remove stop
  const handleRemoveStop = (id: string) => {
    if (stops.length <= 2) return;
    const nextStops = stops.filter((s) => s.id !== id);
    setStops(nextStops);
    if (activeStopId === id) {
      setActiveStopId(nextStops[0]?.id || '');
    }
  };

  // Update stop
  const handleUpdateStop = (id: string, updates: Partial<GradientStop>) => {
    setStops((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  // Move stop up or down
  const handleMoveStop = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= stops.length) return;
    const next = [...stops];
    const temp = next[index];
    next[index] = next[targetIndex];
    next[targetIndex] = temp;
    const tempOffset = next[index].offset;
    next[index].offset = next[targetIndex].offset;
    next[targetIndex].offset = tempOffset;
    setStops(next);
  };

  // Invert / Reverse stops
  const handleReverseStops = () => {
    const reversed = [...stops].reverse().map((stop, idx) => ({
      ...stop,
      offset: idx / (stops.length - 1),
    }));
    setStops(reversed);
  };

  // Distribute stops evenly
  const handleDistributeEvenly = () => {
    const sorted = [...stops].sort((a, b) => a.offset - b.offset);
    const evenly = sorted.map((stop, idx) => ({
      ...stop,
      offset: idx / (stops.length - 1),
    }));
    setStops(evenly);
  };

  // Reset to default
  const handleReset = () => {
    const defaults = createInitialStops();
    setStops(defaults);
    setActiveStopId(defaults[0]?.id || '');
    setImageUrl(DEFAULT_IMAGE);
    setAdjustments(DEFAULT_ADJUSTMENTS);
    setPostProcessing(DEFAULT_POST_PROCESSING);
  };

  const filterId = 'kq-moemap-filter';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200">
      {/* Real SVG Filter definition in the DOM */}
      <SvgFilterDefinition
        filterId={filterId}
        stops={stops}
        adjustments={adjustments}
        postProcessing={postProcessing}
      />

      {/* Top Navigation & Status Bar */}
      <Header
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onReset={handleReset}
        onOpenAbout={() => setIsAboutOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {/* Responsive layout: flex-col on mobile, flex-row on desktop. Preview first on mobile! */}
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          {/* CONTROLS (Left on desktop, below preview on mobile) */}
          <div className="w-full lg:w-5/12 order-2 lg:order-1 flex flex-col space-y-5">
            {/* 1. Magic Palette Search */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <MagicPaletteSearch
                onSelectPalette={handleSelectPalette}
                savedPresets={savedPresets}
                onSavePreset={handleSavePreset}
                onApplySavedPreset={handleApplySavedPreset}
                onDeleteSavedPreset={handleDeleteSavedPreset}
              />
            </section>

            {/* 2. Color Stops Editor */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <ColorStopsEditor
                stops={stops}
                activeStopId={activeStopId}
                onSelectStop={setActiveStopId}
                onUpdateStop={handleUpdateStop}
                onAddStop={handleAddStop}
                onRemoveStop={handleRemoveStop}
                onMoveStop={handleMoveStop}
                onReverseStops={handleReverseStops}
                onDistributeEvenly={handleDistributeEvenly}
              />
            </section>

            {/* 3. Pre-processing Image Adjustments */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <ImageAdjustmentsControl
                adjustments={adjustments}
                onUpdate={setAdjustments}
                onReset={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
              />
            </section>

            {/* 4. Post-Processing Effects (Glow & Glitch) */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <PostProcessingControl
                postProcessing={postProcessing}
                onUpdate={setPostProcessing}
                onReset={() => setPostProcessing(DEFAULT_POST_PROCESSING)}
              />
            </section>

            {/* 5. Image Upload & Presets */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <ImageUploader
                currentImageUrl={imageUrl}
                onImageChange={setImageUrl}
              />
            </section>

            {/* 6. Export & Copy Actions */}
            <section className="p-4 sm:p-5 rounded-3xl glass-panel shadow-sm border border-slate-200/80 dark:border-slate-800">
              <ExportPanel
                stops={stops}
                imageUrl={imageUrl}
                filterId={filterId}
                adjustments={adjustments}
                postProcessing={postProcessing}
              />
            </section>
          </div>

          {/* RIGHT PANEL: Preview Canvas (7 columns on desktop, FIRST on mobile) */}
          <div className="w-full lg:w-7/12 order-1 lg:order-2 flex flex-col space-y-5 lg:sticky lg:top-6">
            <section>
              <PreviewCanvas
                imageUrl={imageUrl}
                stops={stops}
                activeStopId={activeStopId}
                onSelectStop={setActiveStopId}
                filterId={filterId}
              />
            </section>
          </div>
        </div>
      </main>

      {/* About Modal */}
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
      />

      {/* Aesthetic Footer */}
      <footer className="w-full border-t border-slate-200/80 bg-white/50 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/50 py-4 px-6 text-center text-xs text-slate-500 dark:text-slate-400 mt-8 transition-colors">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-slate-700 dark:text-slate-300">KQ-MoeMap</span>
            <span>—</span>
            <button
              onClick={() => setIsAboutOpen(true)}
              className="text-sky-500 hover:text-sky-600 dark:text-sky-400 underline font-medium"
            >
              About & Live Demo
            </button>
          </div>
          <div className="flex items-center space-x-3 font-mono text-[11px] text-slate-400 dark:text-slate-500">
            <a
              href="https://knapqiproton.github.io/KQ-MoeMap/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-pink-500 transition"
            >
              knapqiproton.github.io/KQ-MoeMap
            </a>
            <span>•</span>
            <span>sRGB MATRIX</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
