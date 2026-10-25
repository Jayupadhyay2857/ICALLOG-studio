import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Wand2,
  X,
  FileText,
  Palette,
  Layers,
  Zap,
  Flame,
  Check,
} from 'lucide-react';
import {
  UNIVERSAL_GENRE_OPTIONS,
  CREATIVE_MOOD_THEMES,
  composeStructuredStudioPrompt,
} from '../lib/genreThemeCatalog.ts';
import { enhancePrompt } from '../lib/api.ts';

export interface GenreWizardPayload {
  initialPrompt: string;
  studioName: string;
  modality?: string;
  initialGenreId?: string;
  initialMoodId?: string;
  initialDescription?: string;
  lowLagMode?: boolean;
  onConfirm: (result: {
    composedPrompt: string;
    rawPrompt: string;
    genreId: string;
    customGenre: string;
    moodThemeId: string;
    description: string;
    lowLagMode: boolean;
  }) => void;
}

const GENRE_CATEGORIES: Array<
  'All' | 'Arcade & Gaming' | 'Cinema & Series' | 'Anime, Cartoon & 3D' | 'Music, Song & Docs' | 'Explicit 18+ (Uncensored)'
> = [
  'All',
  'Arcade & Gaming',
  'Cinema & Series',
  'Anime, Cartoon & 3D',
  'Music, Song & Docs',
  'Explicit 18+ (Uncensored)',
];

/**
 * Global Modal that opens whenever a user submits a prompt in ANY feature,
 * asking: "Konsa Genre hai? Konsi Theme chahiye? Aur Description Box mein detail likhein taaki sab uske hisab se bane!"
 */
export const GenreDescriptionModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [payload, setPayload] = useState<GenreWizardPayload | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [activeCategory, setActiveCategory] = useState<(typeof GENRE_CATEGORIES)[number]>('All');
  const [selectedGenreId, setSelectedGenreId] = useState('arcade_fast');
  const [customGenre, setCustomGenre] = useState('');
  const [selectedMoodId, setSelectedMoodId] = useState('neon_cyberpunk');
  const [description, setDescription] = useState('');
  const [lowLagMode, setLowLagMode] = useState(true);
  const [isExpandingDesc, setIsExpandingDesc] = useState(false);

  useEffect(() => {
    const handleOpenWizard = (e: Event) => {
      const detail = (e as CustomEvent<GenreWizardPayload>).detail;
      if (!detail) return;
      setPayload(detail);
      setPromptInput(detail.initialPrompt || '');
      setSelectedGenreId(detail.initialGenreId || 'arcade_fast');
      setSelectedMoodId(detail.initialMoodId || 'neon_cyberpunk');
      setDescription(detail.initialDescription || '');
      setLowLagMode(detail.lowLagMode ?? true);
      setCustomGenre('');
      setActiveCategory('All');
      setIsOpen(true);
    };

    window.addEventListener('icallog_open_genre_wizard', handleOpenWizard);
    return () => window.removeEventListener('icallog_open_genre_wizard', handleOpenWizard);
  }, []);

  if (!isOpen || !payload) return null;

  const filteredGenres =
    activeCategory === 'All'
      ? UNIVERSAL_GENRE_OPTIONS
      : UNIVERSAL_GENRE_OPTIONS.filter((g) => g.category === activeCategory);

  const handleAutoDraftDescription = async () => {
    const genreObj = UNIVERSAL_GENRE_OPTIONS.find((g) => g.id === selectedGenreId);
    const gLabel = customGenre.trim() || genreObj?.label || selectedGenreId;
    const mLabel = CREATIVE_MOOD_THEMES.find((m) => m.id === selectedMoodId)?.label || selectedMoodId;
    const seed = `${promptInput || gLabel} — Genre: ${gLabel}, Theme: ${mLabel}. Write detailed scene, character, rules, colors, and style description for ${payload.studioName}. ${description}`;

    setIsExpandingDesc(true);
    try {
      const res = await enhancePrompt(seed, payload.modality || 'auto');
      if (res?.enhancedPrompt) {
        setDescription(res.enhancedPrompt);
      } else {
        setDescription(
          `Build "${promptInput || gLabel}" in ${gLabel} genre with ${mLabel} theme. Include rich main subject details, responsive controls/structure, clear visual contrast, and smooth ${lowLagMode ? '60FPS zero-lag' : 'ultra-HD'} execution.`
        );
      }
    } catch {
      setDescription(
        `Build "${promptInput || gLabel}" in ${gLabel} genre with ${mLabel} theme. Focus on clear subject details, balanced colors, and smooth ${lowLagMode ? 'fast low-lag' : 'high-detail'} output.`
      );
    } finally {
      setIsExpandingDesc(false);
    }
  };

  const handleConfirmBuild = () => {
    const composedPrompt = composeStructuredStudioPrompt({
      basePrompt: promptInput,
      genreId: selectedGenreId,
      customGenre,
      moodThemeId: selectedMoodId,
      description,
      lowLagMode,
    });

    payload.onConfirm({
      composedPrompt,
      rawPrompt: promptInput,
      genreId: selectedGenreId,
      customGenre,
      moodThemeId: selectedMoodId,
      description,
      lowLagMode,
    });
    setIsOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto keep-dark-stage">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-900 border border-cyan-500/40 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider">
              {payload.studioName} • Genre, Theme & Description Builder
            </div>
            <h2 className="text-base sm:text-lg font-black text-white font-['Syne']">
              Konsa Genre & Theme Chahiye? + Description Box
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close Genre & Description Builder"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* 1. Main Idea / Prompt */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>1. Main Prompt / Title Idea</span>
            </label>
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Aapka main idea (Hindi / Hinglish / English)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* 2. Choose Genre (All Genres + Explicit 18+) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-400" />
                <span>2. Select Genre (All Genres + Cartoon, Anime, Movies, Games, 18+ Mature)</span>
              </label>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              {GENRE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    activeCategory === cat
                      ? cat.includes('18+')
                        ? 'bg-rose-600 text-white'
                        : 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Genre Selectable Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
              {filteredGenres.map((g) => {
                const active = selectedGenreId === g.id && !customGenre.trim();
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedGenreId(g.id);
                      setCustomGenre('');
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? g.isMature18
                          ? 'bg-rose-950/80 border-rose-400 text-white'
                          : 'bg-cyan-950/70 border-cyan-400 text-white'
                        : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold truncate">{g.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                    </div>
                    <p className="text-[10px] text-slate-400 line-clamp-1 mt-0.5">{g.hint}</p>
                  </button>
                );
              })}
            </div>

            {/* Custom Genre Free-Text Input */}
            <input
              type="text"
              value={customGenre}
              onChange={(e) => setCustomGenre(e.target.value)}
              placeholder="Ya apna khud ka Custom Genre likhein (e.g. Mythological Sci-Fi, Bhojpuri Pop, Zombie Racing 18+)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-400"
            />
          </div>

          {/* 3. Choose Visual / Mood Theme */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              <span>3. Select Theme / Visual Mood</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CREATIVE_MOOD_THEMES.map((theme) => {
                const isSelected = selectedMoodId === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => setSelectedMoodId(theme.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/30 border-indigo-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    {theme.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Detailed Description Box ("taaki description ke hisab se sab bane") */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>4. Description Box (Yahan poori detail likhein taaki bilkul iske hisab se sab bane)</span>
              </label>
              <button
                type="button"
                onClick={handleAutoDraftDescription}
                disabled={isExpandingDesc}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isExpandingDesc ? 'animate-spin' : ''}`} />
                <span>{isExpandingDesc ? 'Writing Description...' : 'AI Auto-Fill / Expand Description'}</span>
              </button>
            </div>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description likhein (Hindi/English): Character kaisa dikhe, background/theme color kya ho, game ki speed/controls/rules kya hon, story/lyrics/camera motion kaisa ho — sab bilkul isi description ke hisab se banega..."
              className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm leading-relaxed focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setLowLagMode((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              lowLagMode
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{lowLagMode ? 'Fast Zero-Lag Mode: ON' : 'Ultra HD Mode'}</span>
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmBuild}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              <span>Build According to Genre & Description</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Reusable Inline Genre + Theme + Description Box that sits directly inside individual studios
 * so users always have a dedicated Description Box + Genre Picker in every feature!
 */
export const InlineGenreDescriptionBox: React.FC<{
  studioName: string;
  modality?: string;
  currentPrompt: string;
  onApplyStructuredPrompt: (composedPrompt: string, meta: { genreId: string; moodId: string; description: string }) => void;
}> = ({ studioName, modality = 'auto', currentPrompt, onApplyStructuredPrompt }) => {
  const [genreId, setGenreId] = useState('arcade_fast');
  const [moodId, setMoodId] = useState('neon_cyberpunk');
  const [description, setDescription] = useState('');
  const [isExpanding, setIsExpanding] = useState(false);

  const handleAutoExpandDesc = async () => {
    const genreLabel = UNIVERSAL_GENRE_OPTIONS.find((g) => g.id === genreId)?.label || genreId;
    const seed = `${currentPrompt || studioName} (${genreLabel}) — ${description || 'Write clear visual, style, and functional specifications'}`;
    setIsExpanding(true);
    try {
      const res = await enhancePrompt(seed, modality);
      if (res?.enhancedPrompt) setDescription(res.enhancedPrompt);
    } finally {
      setIsExpanding(false);
    }
  };

  const triggerWizardPopup = () => {
    window.dispatchEvent(
      new CustomEvent<GenreWizardPayload>('icallog_open_genre_wizard', {
        detail: {
          initialPrompt: currentPrompt,
          studioName,
          modality,
          initialGenreId: genreId,
          initialMoodId: moodId,
          initialDescription: description,
          onConfirm: (res) => {
            setGenreId(res.genreId);
            setMoodId(res.moodThemeId);
            setDescription(res.description);
            onApplyStructuredPrompt(res.composedPrompt, {
              genreId: res.genreId,
              moodId: res.moodThemeId,
              description: res.description,
            });
          },
        },
      })
    );
  };

  return (
    <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-cyan-400" />
          <span>{studioName} — Genre, Theme & Detailed Description Box</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAutoExpandDesc}
            disabled={isExpanding}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className={`w-3 h-3 ${isExpanding ? 'animate-spin' : ''}`} />
            <span>{isExpanding ? 'Expanding...' : 'AI Fill Description'}</span>
          </button>
          <button
            type="button"
            onClick={triggerWizardPopup}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Layers className="w-3 h-3" />
            <span>Full Genre & Theme Picker</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <select
          aria-label="Select Studio Genre"
          value={genreId}
          onChange={(e) => setGenreId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-semibold focus:outline-none focus:border-cyan-400 cursor-pointer"
        >
          {UNIVERSAL_GENRE_OPTIONS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Select Studio Theme Mood"
          value={moodId}
          onChange={(e) => setMoodId(e.target.value)}
          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-semibold focus:outline-none focus:border-cyan-400 cursor-pointer"
        >
          {CREATIVE_MOOD_THEMES.map((m) => (
            <option key={m.id} value={m.id}>
              Theme: {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description Box: Yahan detail mein likhein ki kaisa banana hai (story, look, colors, speed, lyrics, sections) — sab bilkul isi description ke hisab se banega..."
          className="flex-1 p-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-400"
        />
        <button
          type="button"
          onClick={() => {
            const composed = composeStructuredStudioPrompt({
              basePrompt: currentPrompt,
              genreId,
              moodThemeId: moodId,
              description,
              lowLagMode: true,
            });
            onApplyStructuredPrompt(composed, { genreId, moodId, description });
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Apply Genre & Description</span>
        </button>
      </div>
    </div>
  );
};
