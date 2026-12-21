import { useState, useRef, useEffect, useCallback, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Search, Sparkles, X, Palette as PaletteIcon, ChevronRight, BookmarkPlus, Trash2, Check } from 'lucide-react';
import { CURATED_PALETTES } from '../data/palettes';
import { stopsToCssGradient } from '../utils/svgEngine';
import type { Palette, SavedPreset } from '../types';

interface MagicPaletteSearchProps {
  onSelectPalette: (palette: Palette) => void;
  savedPresets: SavedPreset[];
  onSavePreset: (name: string) => 'saved' | 'updated' | 'limit';
  onApplySavedPreset: (preset: SavedPreset) => void;
  onDeleteSavedPreset: (id: string) => void;
}

export const MagicPaletteSearch = ({
  onSelectPalette,
  savedPresets,
  onSavePreset,
  onApplySavedPreset,
  onDeleteSavedPreset,
}: MagicPaletteSearchProps) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 0,
  });
  const [isMobileModal, setIsMobileModal] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Update dropdown position relative to input or mobile viewport
  const updateDropdownPosition = useCallback(() => {
    const isMobile = window.innerWidth < 640;
    setIsMobileModal(isMobile);

    if (isMobile) return;

    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dropdownHeight = 360;
    const padding = 16;

    let top = rect.bottom + 6;
    if (top + dropdownHeight > window.innerHeight - padding) {
      const topAbove = rect.top - dropdownHeight - 6;
      if (topAbove >= padding) {
        top = topAbove;
      } else {
        top = Math.max(padding, window.innerHeight - dropdownHeight - padding);
      }
    }

    setDropdownPos({
      top,
      left: rect.left,
      width: rect.width,
    });
  }, []);

  // Update position on scroll/resize
  useEffect(() => {
    if (!isOpen) return;
    updateDropdownPosition();
    window.addEventListener('scroll', updateDropdownPosition, true);
    window.addEventListener('resize', updateDropdownPosition);
    return () => {
      window.removeEventListener('scroll', updateDropdownPosition, true);
      window.removeEventListener('resize', updateDropdownPosition);
    };
  }, [isOpen, updateDropdownPosition]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen]);

  // Auto-clear the save feedback message
  useEffect(() => {
    if (!saveFeedback) return;
    const t = setTimeout(() => setSaveFeedback(null), 3500);
    return () => clearTimeout(t);
  }, [saveFeedback]);

  // Auto-cancel a pending delete confirmation
  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  // Filter palettes based on query and category
  const filteredPalettes = CURATED_PALETTES.filter((p) => {
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    if (!matchesCategory) return false;

    if (!query.trim()) return true;

    const q = query.toLowerCase().trim();
    const nameMatch = p.name.toLowerCase().includes(q);
    const keywordMatch = p.keywords.some((k) => k.toLowerCase().includes(q));
    const descMatch = p.description?.toLowerCase().includes(q) ?? false;
    return nameMatch || keywordMatch || descMatch;
  });

  // Filter saved presets based on query and category ('mine' pill or All)
  const filteredSavedPresets = savedPresets.filter((p) => {
    const matchesCategory = selectedCategory === 'all' || selectedCategory === 'mine';
    if (!matchesCategory) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase().trim();
    return (
      p.name.toLowerCase().includes(q) ||
      p.stops.some((s) => s.color.toLowerCase().includes(q))
    );
  });

  const categories = [
    { id: 'all', label: 'All' },
    { id: 'mine', label: '★ Mine' },
    { id: 'moe', label: '🌸 Moe / Cute' },
    { id: 'tech', label: '⚡ Yostar / Tech' },
    { id: 'dark', label: '🌑 Nacht / Dark' },
    { id: 'nature', label: '🌊 Nature / Ocean' },
    { id: 'retro', label: '📼 Retro / Synth' },
  ];

  const handleApplyPalette = (palette: Palette) => {
    onSelectPalette(palette);
    setIsOpen(false);
    setQuery('');
  };

  const handleApplySaved = (preset: SavedPreset) => {
    onApplySavedPreset(preset);
    setIsOpen(false);
    setQuery('');
  };

  const handleSaveCurrent = () => {
    const effectiveName = presetName.trim() || `My Look ${savedPresets.length + 1}`;
    const result = onSavePreset(effectiveName);
    if (result === 'limit') {
      setSaveFeedback('Preset limit reached — delete one first');
      return;
    }
    setSaveFeedback(result === 'updated' ? `Updated “${effectiveName}”` : `Saved “${effectiveName}”`);
    setPresetName('');
    setShowSaveForm(false);
  };

  const handleDeleteSaved = (e: MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirmDeleteId === id) {
      onDeleteSavedPreset(id);
      setConfirmDeleteId(null);
    } else {
      setConfirmDeleteId(id);
    }
  };

  const dropdownContent = isOpen ? (
    <div
      className={`fixed inset-0 z-[9999] ${
        isMobileModal
          ? 'flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm'
          : 'pointer-events-auto'
      }`}
    >
      {/* Backdrop to catch clicks outside dropdown */}
      <div
        className={`fixed inset-0 transition-opacity ${
          isMobileModal ? 'bg-transparent' : 'bg-black/20 dark:bg-black/40 backdrop-blur-[0.5px]'
        }`}
        onClick={() => setIsOpen(false)}
      />

      {/* Popover Dropdown Card */}
      <div
        style={
          isMobileModal
            ? { maxHeight: 'calc(85vh)' }
            : {
                position: 'fixed',
                top: `${dropdownPos.top}px`,
                left: `${dropdownPos.left}px`,
                width: `${Math.max(300, dropdownPos.width)}px`,
                maxHeight: '380px',
              }
        }
        className="relative z-10 w-full max-w-md rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Header Bar */}
        {isMobileModal && (
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/60">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center space-x-1.5">
              <Sparkles className="w-3.5 h-3.5 text-pink-500" />
              <span>Select Curated Palette</span>
            </span>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Category Filter Pills */}
        <div className="p-2 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/40 flex items-center space-x-1 overflow-x-auto scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs sm:text-[11px] font-medium rounded-xl whitespace-nowrap transition flex items-center ${
                selectedCategory === cat.id
                  ? 'bg-pink-500 text-white shadow-sm shadow-pink-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* List of Palettes */}
        <div className="overflow-y-auto p-2 space-y-1.5 max-h-[320px] divide-y divide-slate-100 dark:divide-slate-800/40">
          {/* Saved presets section */}
          {filteredSavedPresets.length > 0 && (
            <div className="pb-2 mb-1">
              <div className="flex items-center space-x-1.5 px-1 pb-1.5">
                <BookmarkPlus className="w-3.5 h-3.5 text-pink-500" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  My Presets
                </span>
                <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                  {filteredSavedPresets.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {filteredSavedPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="group flex items-stretch gap-1 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition p-1"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplySaved(preset)}
                      className="flex-1 min-w-0 text-left p-1.5 flex flex-col space-y-2 min-h-[48px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {preset.name}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {preset.adjustments.intensity !== 100 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase text-cyan-600 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/50">
                              Int {Math.round(preset.adjustments.intensity)}%
                            </span>
                          )}
                          {preset.postProcessing.glow > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase text-pink-600 dark:text-pink-300 bg-pink-50 dark:bg-pink-950/50">
                              Glow {Math.round(preset.postProcessing.glow)}%
                            </span>
                          )}
                          {preset.postProcessing.enableGlitch && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase text-sky-600 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50">
                              Glitch
                            </span>
                          )}
                        </span>
                      </div>
                      <div
                        className="h-4 sm:h-3.5 w-full rounded-md shadow-sm border border-black/5 dark:border-white/5"
                        style={{ background: stopsToCssGradient(preset.stops) }}
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="text-[10px]">{preset.stops.length} stops</span>
                        <div className="flex items-center space-x-1 shrink-0">
                          {preset.stops.map((s, idx) => (
                            <span
                              key={idx}
                              className="w-3 h-3 sm:w-2.5 sm:h-2.5 rounded-full border border-black/10 dark:border-white/10"
                              style={{ backgroundColor: s.color }}
                              title={s.color}
                            />
                          ))}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete preset ${preset.name}`}
                      onClick={(e) => handleDeleteSaved(e, preset.id)}
                      className={`shrink-0 w-11 min-h-[44px] flex items-center justify-center rounded-lg transition active:scale-95 ${
                        confirmDeleteId === preset.id
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                    >
                      {confirmDeleteId === preset.id ? (
                        <span className="text-[9px] font-bold leading-none">Sure?</span>
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredPalettes.length === 0 && filteredSavedPresets.length === 0 ? (
            <div className="py-8 text-center text-slate-400 dark:text-slate-500 text-xs">
              No palettes found matching &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredPalettes.map((palette) => {
              const gradientPreview = `linear-gradient(to right, ${palette.stops.join(', ')})`;
              return (
                <button
                  key={palette.id}
                  onClick={() => handleApplyPalette(palette)}
                  className="w-full pt-2 first:pt-0 text-left p-2.5 sm:p-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition group flex flex-col space-y-2 min-h-[48px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <PaletteIcon className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition">
                        {palette.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded font-mono uppercase text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800">
                        {palette.category}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-0.5 transition" />
                  </div>

                  {/* Palette Gradient Preview Strip */}
                  <div
                    className="h-4 sm:h-3.5 w-full rounded-md shadow-sm border border-black/5 dark:border-white/5"
                    style={{ background: gradientPreview }}
                  />

                  {/* Color Chips & Description */}
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate max-w-[220px] text-[10px]">
                      {palette.description}
                    </span>
                    <div className="flex items-center space-x-1 shrink-0">
                      {palette.stops.map((color, idx) => (
                        <span
                          key={idx}
                          className="w-3 h-3 sm:w-2.5 sm:h-2.5 rounded-full border border-black/10 dark:border-white/10"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center space-x-1.5">
          <Sparkles className="w-3.5 h-3.5 text-pink-500" />
          <span>Magic Palette Search</span>
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-[10px] font-mono normal-case tracking-normal text-slate-400 dark:text-slate-500">
            {CURATED_PALETTES.length} Curated{savedPresets.length > 0 ? ` · ${savedPresets.length} Mine` : ''}
          </span>
          <button
            type="button"
            onClick={() => setShowSaveForm((v) => !v)}
            aria-expanded={showSaveForm}
            className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold normal-case tracking-normal bg-pink-500 hover:bg-pink-600 text-white shadow-sm shadow-pink-500/25 transition flex items-center space-x-1 active:scale-95"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save Preset</span>
          </button>
        </div>
      </div>

      {/* Input container with touch-friendly min-height 48px on mobile */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            setIsOpen(true);
            updateDropdownPosition();
          }}
          placeholder="Type keyword: 'Moe Pastel', 'Yostar', 'Nacht', 'Cute-core'..."
          className="w-full min-h-[48px] sm:min-h-[42px] pl-10 pr-9 py-2.5 text-sm rounded-2xl sm:rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-pink-400/50 dark:focus:ring-pink-500/40 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm transition"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-2.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Save preset inline form */}
      {showSaveForm && (
        <form
          className="mt-2.5 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveCurrent();
          }}
        >
          <input
            autoFocus
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            maxLength={40}
            placeholder={`Preset name (default: My Look ${savedPresets.length + 1})`}
            aria-label="Preset name"
            className="flex-1 min-w-0 min-h-[40px] px-3 py-2 text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-pink-400/50 dark:focus:ring-pink-500/40 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-sm"
          />
          <button
            type="submit"
            className="shrink-0 px-3.5 min-h-[40px] rounded-xl bg-gradient-to-r from-sky-500 via-pink-500 to-purple-500 text-white text-xs font-semibold shadow-sm active:scale-95 transition"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSaveForm(false);
              setPresetName('');
            }}
            className="shrink-0 px-3 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium active:scale-95 transition"
          >
            Cancel
          </button>
        </form>
      )}

      {saveFeedback && (
        <p
          className={`mt-2 text-[11px] font-medium flex items-center space-x-1 ${
            saveFeedback.startsWith('Preset limit')
              ? 'text-rose-500'
              : 'text-emerald-500 dark:text-emerald-400'
          }`}
          role="status"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{saveFeedback}</span>
        </p>
      )}

      {/* Quick Suggestion Pills underneath input with touch-friendly height */}
      <div className="flex flex-wrap gap-1.5 mt-2.5">
        {['Moe Pastel', 'Cute-core', 'Yostar Blue', 'Ocean', 'Süße Farbe', 'Nacht'].map((favName) => {
          const pal = CURATED_PALETTES.find((p) => p.name === favName);
          if (!pal) return null;
          return (
            <button
              key={favName}
              onClick={() => handleApplyPalette(pal)}
              className="min-h-[36px] sm:min-h-[28px] px-3 py-1 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60 transition flex items-center space-x-1.5 active:scale-95"
            >
              <span
                className="w-2.5 h-2.5 sm:w-2 sm:h-2 rounded-full inline-block shrink-0"
                style={{ backgroundColor: pal.stops[Math.floor(pal.stops.length / 2)] }}
              />
              <span>{pal.name}</span>
            </button>
          );
        })}
        {savedPresets.slice(0, 3).map((preset) => (
          <button
            key={preset.id}
            onClick={() => handleApplySaved(preset)}
            className="min-h-[36px] sm:min-h-[28px] px-3 py-1 text-xs sm:text-[11px] font-medium rounded-xl sm:rounded-lg bg-pink-50 hover:bg-pink-100 dark:bg-pink-950/40 dark:hover:bg-pink-950/70 text-pink-600 dark:text-pink-300 border border-pink-200/70 dark:border-pink-800/50 transition flex items-center space-x-1.5 active:scale-95"
            title={`Apply preset ${preset.name}`}
          >
            <span
              className="w-2.5 h-2.5 sm:w-2 sm:h-2 rounded-full inline-block shrink-0"
              style={{
                backgroundColor:
                  preset.stops[Math.floor(preset.stops.length / 2)]?.color || '#FF85A2',
              }}
            />
            <BookmarkPlus className="w-3 h-3 shrink-0" />
            <span>{preset.name}</span>
          </button>
        ))}
      </div>

      {/* Render Dropdown via React Portal to prevent container clipping */}
      {dropdownContent && createPortal(dropdownContent, document.body)}
    </div>
  );
};
