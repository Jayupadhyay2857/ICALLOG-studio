import React, { useState, useEffect, useCallback } from 'react';
import {
  Compass,
  Search,
  RefreshCw,
  Gamepad2,
  Image as ImageIcon,
  Video,
  Music,
  Film,
  Box,
  FileText,
  Layers,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Flame,
  Globe,
} from 'lucide-react';
import { ActiveTab, UserProfile } from '../types.ts';
import { fetchLatestReleasesRadar, ClientReleaseItem, refineStudioPrompt } from '../lib/api.ts';

interface LatestReleasesStudioProps {
  user: UserProfile;
  setActiveTab: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

const RELEASE_CATEGORIES = [
  { id: 'all', label: 'All Releases' },
  { id: 'movie', label: 'Movies' },
  { id: 'series', label: 'Web Series' },
  { id: 'animation', label: 'Animation' },
  { id: 'cartoon', label: 'Cartoons' },
  { id: 'anime', label: 'Anime' },
  { id: 'game', label: 'Games' },
  { id: 'music', label: 'Music, Songs & Lyrics' },
  { id: '3d_docs', label: '3D & Docs' },
];

const REGIONS = [
  { id: 'all', label: 'Worldwide' },
  { id: 'India', label: 'India / Bollywood' },
  { id: 'Japan', label: 'Japan / Anime' },
  { id: 'Hollywood', label: 'Hollywood / West' },
];

export const LatestReleasesStudio: React.FC<LatestReleasesStudioProps> = ({
  setActiveTab,
  onNotify,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [includeExplicit, setIncludeExplicit] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [items, setItems] = useState<ClientReleaseItem[]>([]);
  const [liveSummary, setLiveSummary] = useState<string>('');
  const [sources, setSources] = useState<Array<{ title: string; url: string }>>([]);
  const [isLiveGrounded, setIsLiveGrounded] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [customPrompts, setCustomPrompts] = useState<Record<string, string>>({});
  const [expandingItemId, setExpandingItemId] = useState<string | null>(null);

  const loadReleases = useCallback(
    async (notifyUser = false) => {
      setIsLoading(true);
      try {
        const res = await fetchLatestReleasesRadar({
          category: selectedCategory,
          region: selectedRegion,
          query: searchQuery,
          includeExplicit,
        });
        setItems(res.items || []);
        setLiveSummary(res.liveSummary || '');
        setSources(res.sources || []);
        setIsLiveGrounded(Boolean(res.isLiveGrounded));
        if (res.items?.[0] && !expandedId) {
          setExpandedId(res.items[0].id);
        }
        if (notifyUser) {
          onNotify(
            'Release Radar Updated',
            res.isLiveGrounded
              ? 'Fetched live web-grounded releases across entertainment & gaming!'
              : 'Updated multi-category release radar.',
            'success'
          );
        }
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCategory, selectedRegion, searchQuery, includeExplicit, expandedId, onNotify]
  );

  useEffect(() => {
    loadReleases(false);
  }, [selectedCategory, selectedRegion, includeExplicit]);

  const launchInStudio = (targetTab: ActiveTab, item: ClientReleaseItem) => {
    const promptToSend = customPrompts[item.id] || item.creativePrompt;
    try {
      localStorage.setItem('icallog_prefill_prompt', promptToSend);
    } catch {
      // ignore
    }
    setActiveTab(targetTab);
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('icallog_apply_prompt', {
          detail: {
            prompt: promptToSend,
            tab: targetTab,
            genre: item.isExplicit18 ? 'dark_horror_18' : 'arcade_fast',
            lowLagMode: true,
          },
        })
      );
    }, 80);
    onNotify(
      `Opened in ${targetTab.replace(/_/g, ' ').toUpperCase()}`,
      `Loaded "${item.title}" creative blueprint ready to build or customize!`,
      'success'
    );
  };

  const handleExpandItemPrompt = async (item: ClientReleaseItem, customChange?: string) => {
    setExpandingItemId(item.id);
    try {
      const base = customPrompts[item.id] || item.creativePrompt;
      const res = await refineStudioPrompt({
        currentPrompt: base,
        fixInstruction: customChange || 'expand into a richer multi-studio prompt covering visuals, fast gameplay, music, 3D, and script',
        targetStudio: 'all_studios',
        genre: item.genre,
        lowLagMode: true,
      });
      setCustomPrompts((prev) => ({ ...prev, [item.id]: res.refinedPrompt }));
      onNotify('Prompt Expanded', `Expanded creative prompt for "${item.title}".`, 'success');
    } finally {
      setExpandingItemId(null);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-cyan-400 font-mono">
              <Compass className="w-4 h-4" />
              <span>Live Discovery & Multi-Studio Launchpad</span>
              <span>·</span>
              <span>{isLiveGrounded ? 'Live Web Search Grounded' : '2026 Curated + Live Search'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white font-['Syne'] tracking-tight">
              Latest Releases Radar — Movies, Series, Anime, Cartoons, Games & Songs
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl">
              Discover what is newly released and trending across Cinema, OTT Series, Animation, Cartoons, Anime, Fast Arcade & Console Games, Songs/Lyrics, and 3D Docs—then expand and launch any idea directly into any studio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIncludeExplicit((prev) => !prev)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                includeExplicit
                  ? 'bg-rose-600 text-white border-rose-400'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{includeExplicit ? '18+ Mature Included' : 'General Only'}</span>
            </button>

            <button
              type="button"
              onClick={() => loadReleases(true)}
              disabled={isLoading}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Scanning Releases...' : 'Refresh Live Radar'}</span>
            </button>
          </div>
        </div>

        {/* Search & Region Filter Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 pt-2 border-t border-slate-800">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') loadReleases(true);
              }}
              placeholder="Search latest movie, web series, cartoon, anime, game, song, or 3D pack (press Enter for live search)..."
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {REGIONS.map((reg) => (
              <button
                key={reg.id}
                type="button"
                onClick={() => setSelectedRegion(reg.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedRegion === reg.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{reg.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {RELEASE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-950 border border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live AI Search Radar Summary Box */}
      {liveSummary && (
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>What&apos;s New Right Now — Release Intelligence Digest</span>
            </h2>
            <span className="text-xs text-slate-400">
              {items.length} Spotlight Releases
            </span>
          </div>
          <div className="text-xs sm:text-sm text-slate-300 whitespace-pre-line leading-relaxed">
            {liveSummary}
          </div>
          {sources.length > 0 && (
            <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>Sources:</span>
              {sources.map((src, i) => (
                <span key={i} className="text-cyan-400 truncate max-w-[220px]" title={src.url}>
                  {src.title}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Expandable Release Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {items.map((item) => {
          const isOpen = expandedId === item.id;
          const activePrompt = customPrompts[item.id] ?? item.creativePrompt;
          return (
            <div
              key={item.id}
              className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                {/* Unboxed Clean Metadata Line */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-cyan-400 uppercase">{item.category.replace('_', ' & ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.releaseWindow}</span>
                  {item.isExplicit18 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-rose-400 font-bold">18+ Uncensored</span>
                    </>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white font-['Syne']">{item.title}</h3>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {item.platform} · {item.region}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <span>{isOpen ? 'Collapse' : 'Expand All'}</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.summary}</p>
              </div>

              {/* Expandable Full Details + Editable Prompt + Multi-Studio Launchers */}
              {isOpen && (
                <div className="pt-4 border-t border-slate-800 space-y-4">
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-white">Key Highlights & Audio Vibe</div>
                    <div className="text-xs text-slate-300">
                      {item.highlights.join(' · ')}
                    </div>
                    <div className="text-xs text-cyan-400">
                      Music / Sound Vibe: {item.songOrAudioVibe}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-white">Expandable Studio Prompt (Edit or Enhance Before Creating)</label>
                      <button
                        type="button"
                        disabled={expandingItemId === item.id}
                        onClick={() => handleExpandItemPrompt(item)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3 h-3 ${expandingItemId === item.id ? 'animate-spin' : ''}`} />
                        <span>{expandingItemId === item.id ? 'Expanding...' : 'Expand Prompt'}</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={activePrompt}
                      onChange={(e) => setCustomPrompts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-400"
                    />
                  </div>

                  {/* Launch Into Any Studio */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => launchInStudio('game_studio', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>Play / Build Game</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('image_studio', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Image Poster</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('video_audio', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5 text-rose-400" />
                      <span>Video Trailer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('media_mixer', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Media Mixer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('song_studio', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Music className="w-3.5 h-3.5 text-amber-400" />
                      <span>Song & Lyrics</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('film_studio', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Film Script</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('3d_engine', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5 text-cyan-400" />
                      <span>3D Rig Model</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => launchInStudio('office_suite', item)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Docs & Slides</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Compact Quick Action Footer when collapsed */}
              {!isOpen && (
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => launchInStudio('game_studio', item)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>Play Game</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchInStudio('image_studio', item)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Image
                  </button>
                  <button
                    type="button"
                    onClick={() => launchInStudio('video_audio', item)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Video
                  </button>
                  <button
                    type="button"
                    onClick={() => launchInStudio('song_studio', item)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Song & Lyrics
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
