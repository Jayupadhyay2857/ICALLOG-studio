import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Wand2,
  Sliders,
  Zap,
  ChevronDown,
  ChevronUp,
  Compass,
  RefreshCw,
  Check,
  FileText,
  Layers,
} from 'lucide-react';
import { ActiveTab, UserProfile } from '../types.ts';
import { enhancePrompt, refineStudioPrompt } from '../lib/api.ts';
import {
  UNIVERSAL_GENRE_OPTIONS,
  CREATIVE_MOOD_THEMES,
  composeStructuredStudioPrompt,
} from '../lib/genreThemeCatalog.ts';
import { GenreWizardPayload } from './GenreDescriptionModal.tsx';

interface UniversalStudioPromptBarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  user: UserProfile;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

const QUICK_FIX_CHIPS = [
  { label: 'Make Faster & Zero-Lag', text: 'make it much faster, lightweight low-graphic arcade smooth 60fps with zero lag on mobile and PC' },
  { label: 'Change Theme & Colors', text: 'upgrade theme colors to vibrant high-contrast neon cyan, royal indigo, and gold with crisp clarity' },
  { label: 'Switch to Cartoon / Anime', text: 'convert visual style into expressive colorful Cartoon and Japanese Anime aesthetic' },
  { label: 'Add High Action & Boss', text: 'increase action intensity, dynamic motion, power-ups, and an exciting boss encounter' },
  { label: 'Add Hindi / Desi Vibe', text: 'infuse energetic Indian Bollywood & Desi cultural vibe, catchy rhythm, and bilingual flair' },
  { label: 'Switch to Mature 18+ Dark', text: 'apply unrestricted 18+ mature dark neo-noir and intense uncensored atmosphere' },
  { label: 'Simplify & Clean Up', text: 'remove clutter, simplify mechanics and visuals so everything is super clean and easy to control' },
];

const STUDIO_LABELS: Partial<Record<ActiveTab, { name: string; modality: string; placeholder: string }>> = {
  welcome_blog: {
    name: 'All-Studio AI Creator',
    modality: 'all',
    placeholder: 'Prompt daalein — aapse Genre, Theme aur Description pooch kar aapke pasand ke feature me sab ban jayega...',
  },
  latest_releases: {
    name: 'Latest Releases Creator',
    modality: 'all',
    placeholder: 'Kisi bhi Movie, Series, Anime, Cartoon, Game ya Song jaisa prompt daalein...',
  },
  game_studio: {
    name: 'AI Game Studio',
    modality: 'all',
    placeholder: 'Prompt daalein (e.g. "Car racing game", "Zombie slasher 18+", "Space shooter") -> Genre & Description poochega...',
  },
  image_studio: {
    name: 'Image Studio',
    modality: 'image',
    placeholder: 'Image prompt daalein -> Genre, Theme aur Description Box ke hisab se image banegi...',
  },
  video_audio: {
    name: 'Video & Audio Suite',
    modality: 'video',
    placeholder: 'Video/Audio prompt daalein -> Genre, Theme aur Description ke hisab se render hoga...',
  },
  film_studio: {
    name: 'Film & Screenplay Studio',
    modality: 'film',
    placeholder: 'Movie / Web Series / Anime script idea daalein -> Genre & Description ke hisab se screenplay banega...',
  },
  media_mixer: {
    name: 'Media Mixture Studio',
    modality: 'image_to_video',
    placeholder: 'Media Mixture prompt daalein -> Genre, Theme aur Description ke hisab se blend hoga...',
  },
  song_studio: {
    name: 'Song, Music & Lyrics Studio',
    modality: 'music',
    placeholder: 'Song / Beat / Lyrics idea daalein -> Genre, Theme aur Description ke hisab se gaana banega...',
  },
  '3d_engine': {
    name: '3D WebGL Engine',
    modality: '3d',
    placeholder: '3D Model / Avatar / Emote prompt daalein -> Genre, Theme aur Description ke hisab se banega...',
  },
  holo_sculpt_3d: {
    name: '3D Holo-Sculpt',
    modality: '3d',
    placeholder: '3D Sculpture prompt daalein -> Genre, Theme aur Description ke hisab se mesh banega...',
  },
  office_suite: {
    name: '3D & Office Docs / PPT / Sheets',
    modality: 'document',
    placeholder: 'Document / Pitch PPT / Sheet topic daalein -> Genre & Description ke hisab se poora draft banega...',
  },
  manga_storyboard: {
    name: 'Manga, Cartoon & Storyboard',
    modality: 'image',
    placeholder: 'Manga / Cartoon / Comic prompt daalein -> Genre & Description ke hisab se panels banenge...',
  },
  meme_gif_studio: {
    name: 'Meme & GIF Studio',
    modality: 'image',
    placeholder: 'Meme ya GIF prompt daalein -> Genre & Description ke hisab se taiyar hoga...',
  },
};

export const UniversalStudioPromptBar: React.FC<UniversalStudioPromptBarProps> = ({
  activeTab,
  setActiveTab,
  onNotify,
}) => {
  const [promptText, setPromptText] = useState('');
  const [descriptionText, setDescriptionText] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('arcade_fast');
  const [selectedMood, setSelectedMood] = useState('neon_cyberpunk');
  const [targetWhenHome, setTargetWhenHome] = useState<ActiveTab>('game_studio');
  const [fixText, setFixText] = useState('');
  const [lowLagMode, setLowLagMode] = useState(true);
  const [showDescDrawer, setShowDescDrawer] = useState(false);
  const [showFixDrawer, setShowFixDrawer] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [lastAppliedNote, setLastAppliedNote] = useState('');

  const isLandingTab = activeTab === 'welcome_blog' || activeTab === 'user_manual' || activeTab === 'latest_releases';
  const effectiveStudioTab: ActiveTab = isLandingTab ? targetWhenHome : activeTab;

  const meta = STUDIO_LABELS[activeTab] || {
    name: activeTab.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
    modality: 'auto',
    placeholder: 'Prompt daalein — Genre, Theme aur Description ke hisab se is feature me sab banega...',
  };

  useEffect(() => {
    const onExternalPrompt = (e: Event) => {
      const ev = e as CustomEvent<{ prompt?: string; genre?: string; description?: string; fromUniversalBar?: boolean }>;
      if (ev.detail?.fromUniversalBar) return;
      if (ev.detail?.prompt) setPromptText(ev.detail.prompt);
      if (ev.detail?.genre) setSelectedGenre(ev.detail.genre);
      if (ev.detail?.description) setDescriptionText(ev.detail.description);
    };
    window.addEventListener('icallog_apply_prompt', onExternalPrompt);
    return () => window.removeEventListener('icallog_apply_prompt', onExternalPrompt);
  }, []);

  const dispatchPromptToStudio = (
    finalPrompt: string,
    opts?: { targetTab?: ActiveTab; genreId?: string; moodId?: string; description?: string; fixNote?: string; lowLag?: boolean }
  ) => {
    const destTab = opts?.targetTab || effectiveStudioTab;
    const useLowLag = opts?.lowLag ?? lowLagMode;
    try {
      localStorage.setItem('icallog_prefill_prompt', finalPrompt);
    } catch {
      // ignore
    }
    if (destTab !== activeTab) {
      setActiveTab(destTab);
    }
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('icallog_apply_prompt', {
          detail: {
            prompt: finalPrompt,
            tab: destTab,
            studio: destTab,
            genre: opts?.genreId || selectedGenre,
            moodTheme: opts?.moodId || selectedMood,
            description: opts?.description ?? descriptionText,
            lowLagMode: useLowLag,
            fixInstruction: opts?.fixNote || '',
            fromUniversalBar: true,
          },
        })
      );
      window.dispatchEvent(new CustomEvent('icallog_low_lag_changed', { detail: { enabled: useLowLag } }));
    }, 40);

    setLastAppliedNote(
      opts?.fixNote ? `Fixed & updated in ${meta.name}` : `Built with Genre & Description in ${destTab.replace(/_/g, ' ')}`
    );
  };

  // Opens the interactive Genre + Theme + Description Box Modal whenever user submits a prompt!
  const handlePromptSubmitAskGenreAndDesc = () => {
    window.dispatchEvent(
      new CustomEvent<GenreWizardPayload>('icallog_open_genre_wizard', {
        detail: {
          initialPrompt: promptText,
          studioName: isLandingTab
            ? STUDIO_LABELS[effectiveStudioTab]?.name || 'Selected Studio'
            : meta.name,
          modality: meta.modality,
          initialGenreId: selectedGenre,
          initialMoodId: selectedMood,
          initialDescription: descriptionText,
          lowLagMode,
          onConfirm: (res) => {
            setSelectedGenre(res.genreId);
            setSelectedMood(res.moodThemeId);
            setDescriptionText(res.description);
            setLowLagMode(res.lowLagMode);
            setPromptText(res.rawPrompt || promptText);
            dispatchPromptToStudio(res.composedPrompt, {
              targetTab: effectiveStudioTab,
              genreId: res.genreId,
              moodId: res.moodThemeId,
              description: res.description,
              lowLag: res.lowLagMode,
            });
            onNotify(
              'Genre, Theme & Description Applied!',
              `Built strictly according to your ${res.customGenre || res.genreId.replace(/_/g, ' ')} genre & description!`,
              'success'
            );
          },
        },
      })
    );
  };

  const handleQuickApplyInline = () => {
    const composed = composeStructuredStudioPrompt({
      basePrompt: promptText,
      genreId: selectedGenre,
      moodThemeId: selectedMood,
      description: descriptionText,
      lowLagMode,
    });
    dispatchPromptToStudio(composed);
    onNotify('Built from Genre & Description!', `Applied Genre, Theme & Description directly to ${effectiveStudioTab.replace(/_/g, ' ')}.`, 'success');
  };

  const handleExpandEnhance = async () => {
    const seed = composeStructuredStudioPrompt({
      basePrompt: promptText || `${meta.name} creation`,
      genreId: selectedGenre,
      moodThemeId: selectedMood,
      description: descriptionText,
      lowLagMode,
    });
    setIsEnhancing(true);
    try {
      const res = await enhancePrompt(seed, meta.modality);
      const expanded = res?.enhancedPrompt || seed;
      setDescriptionText(expanded);
      setShowDescDrawer(true);
      onNotify('Description & Prompt Expanded!', 'Review or edit the expanded Description Box, or click Apply!', 'success');
    } catch {
      setShowDescDrawer(true);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleFixDislikedAspect = async (overrideFix?: string) => {
    const chosenFix = (overrideFix ?? fixText).trim();
    if (!chosenFix) {
      onNotify('Describe Change', 'Type what you want changed or tap one of the quick-fix buttons!', 'warning');
      return;
    }
    setIsFixing(true);
    try {
      const base = composeStructuredStudioPrompt({
        basePrompt: promptText || `${meta.name} project`,
        genreId: selectedGenre,
        moodThemeId: selectedMood,
        description: descriptionText,
        lowLagMode,
      });
      const res = await refineStudioPrompt({
        currentPrompt: base,
        fixInstruction: chosenFix,
        targetStudio: effectiveStudioTab,
        genre: selectedGenre,
        lowLagMode,
      });
      setDescriptionText(res.refinedPrompt);
      setFixText('');
      dispatchPromptToStudio(res.refinedPrompt, { fixNote: chosenFix });
      onNotify('Instant Fix Applied!', `Updated ${meta.name}: "${chosenFix.slice(0, 48)}"`, 'success');
    } finally {
      setIsFixing(false);
    }
  };

  return (
    <div className="mb-5 rounded-3xl bg-slate-900/95 border border-slate-800 p-3.5 sm:p-4 shadow-lg space-y-3">
      {/* Row 1: Prompt Input -> Opens Genre, Theme & Description Wizard on Submit */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        {isLandingTab && (
          <select
            id="universal-target-studio"
            name="targetStudio"
            aria-label="Target Feature Studio"
            value={targetWhenHome}
            onChange={(e) => setTargetWhenHome(e.target.value as ActiveTab)}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-bold focus:outline-none focus:border-cyan-400 cursor-pointer shrink-0"
          >
            <option value="game_studio">Target: Game Studio</option>
            <option value="image_studio">Target: Image Studio</option>
            <option value="video_audio">Target: Video & Audio</option>
            <option value="media_mixer">Target: Media Mixtures</option>
            <option value="song_studio">Target: Song & Lyrics</option>
            <option value="film_studio">Target: Film & Series</option>
            <option value="3d_engine">Target: 3D Engine</option>
            <option value="office_suite">Target: Docs / PPT / Sheets</option>
          </select>
        )}

        <input
          id="universal-studio-prompt"
          name="studioPrompt"
          type="text"
          aria-label="Universal Studio Prompt"
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handlePromptSubmitAskGenreAndDesc();
          }}
          placeholder={meta.placeholder}
          className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Primary Flow: Prompt daala -> Puchega konsa Genre, Theme & Description Box */}
          <button
            type="button"
            onClick={handlePromptSubmitAskGenreAndDesc}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Select Genre & Description → Build</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDescDrawer((prev) => !prev)}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              showDescDrawer
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Description Box</span>
            {showDescDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleExpandEnhance}
            disabled={isEnhancing}
            className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isEnhancing ? 'animate-spin' : ''}`} />
            <span>Expand</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFixDrawer((prev) => !prev)}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              showFixDrawer
                ? 'bg-indigo-600 text-white border-indigo-400'
                : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Fix Now</span>
          </button>

          {activeTab !== 'latest_releases' && (
            <button
              type="button"
              onClick={() => setActiveTab('latest_releases')}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              title="Latest Movies, Series, Anime, Cartoons, Games & Songs"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Latest Releases</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Genre + Theme + Description Box Drawer (Available on EVERY feature!) */}
      {showDescDrawer && (
        <div className="pt-3 border-t border-slate-800 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              id="universal-genre-select"
              name="genreSelect"
              aria-label="Select Genre (All Genres + 18+)"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-semibold focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              {UNIVERSAL_GENRE_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  Genre: {g.label}
                </option>
              ))}
            </select>

            <select
              id="universal-mood-select"
              name="moodSelect"
              aria-label="Select Creative Theme Mood"
              value={selectedMood}
              onChange={(e) => setSelectedMood(e.target.value)}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 text-xs font-semibold focus:outline-none focus:border-cyan-400 cursor-pointer"
            >
              {CREATIVE_MOOD_THEMES.map((m) => (
                <option key={m.id} value={m.id}>
                  Theme: {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                const next = !lowLagMode;
                setLowLagMode(next);
                window.dispatchEvent(new CustomEvent('icallog_low_lag_changed', { detail: { enabled: next } }));
              }}
              className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                lowLagMode
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{lowLagMode ? 'Low-Lag Fast Mode: ON' : 'Ultra HD Mode'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
            <textarea
              id="universal-description-box"
              name="descriptionBox"
              aria-label="Universal Studio Description Box"
              rows={3}
              value={descriptionText}
              onChange={(e) => setDescriptionText(e.target.value)}
              placeholder="Description Box: Yahan poori detail likhein (story, look, theme colors, controls, speed, camera, lyrics ya document points) taaki sab bilkul isi description ke hisab se bane..."
              className="flex-1 p-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={handleQuickApplyInline}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-4 h-4" />
              <span>Build with Description</span>
            </button>
          </div>
        </div>
      )}

      {/* Expandable Instant "Pasand Nahi Aaya? Fix Now" Drawer */}
      {showFixDrawer && (
        <div className="pt-3 border-t border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white">
              Instant Studio Refiner ({meta.name}) — Kuch pasand nahi aaya? Turant badlein:
            </span>
            {lastAppliedNote && (
              <span className="text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>{lastAppliedNote}</span>
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              id="universal-fix-input"
              name="fixInput"
              type="text"
              aria-label="Instant Fix Instruction"
              value={fixText}
              onChange={(e) => setFixText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFixDislikedAspect();
              }}
              placeholder="Write what to change (e.g. 'speed aur fast karo', 'theme bright rakho', 'Punjabi lyrics daalo', '18+ horror mode')..."
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() => handleFixDislikedAspect()}
              disabled={isFixing}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFixing ? 'animate-spin' : ''}`} />
              <span>{isFixing ? 'Fixing & Expanding...' : 'Expand & Fix Immediately'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_FIX_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => handleFixDislikedAspect(chip.text)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition-colors cursor-pointer"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
