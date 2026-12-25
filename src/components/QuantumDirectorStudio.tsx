import React, { useState, useMemo, useEffect } from 'react';
import {
  Sparkles,
  Film,
  Bot,
  Download,
  CheckCircle2,
  RefreshCw,
  Sliders,
  Wand2,
  Volume2,
  Sun,
  Zap,
  Copy,
  Check,
  Eye,
  EyeOff,
  History,
  Trash2,
} from 'lucide-react';
import { UserProfile, ActiveTab } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';
import { sendChatMessage, triggerImageGen, triggerVoiceSynth } from '../lib/api.ts';
import {
  CinematicLightingCue,
  ContrastRatio,
  LightingMotionMode,
  LightingPresetId,
  LIGHTING_PRESETS,
  CONTRAST_OPTIONS,
  MOTION_OPTIONS,
  buildDynamicLightingCues,
  formatLightingSheetMarkdown,
  getPresetConfig,
  kelvinToTintHex,
  resolveEffectivePresetId,
} from '../lib/cinematicLightingEngine.ts';

interface QuantumDirectorStudioProps {
  user: UserProfile;
  setActiveTab?: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

interface StoryboardFrame {
  shotNumber: number;
  prompt: string;
  imageUrl: string;
}

export const QuantumDirectorStudio: React.FC<QuantumDirectorStudioProps> = ({
  setActiveTab,
  onNotify,
}) => {
  const [prompt, setPrompt] = useState('An elite cyber-detective discovering a secret portal under Tokyo in 2150');
  const [genre, setGenre] = useState('Cyberpunk Sci-Fi');
  const [style, setStyle] = useState('8K Anamorphic Cinematic');
  const [lightingPreset, setLightingPreset] = useState<LightingPresetId>('auto');
  const [contrastRatio, setContrastRatio] = useState<ContrastRatio>('8:1');
  const [colorTempK, setColorTempK] = useState<number>(6200);
  const [motionMode, setMotionMode] = useState<LightingMotionMode>('pulse');
  const [showLightingOverlay, setShowLightingOverlay] = useState(true);
  const [copiedLightingSheet, setCopiedLightingSheet] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [flickerOpacity, setFlickerOpacity] = useState(0.55);
  const [savedBlueprints, setSavedBlueprints] = useState<
    Array<{
      id: string;
      title: string;
      logline: string;
      genre: string;
      style: string;
      lightingPreset: LightingPresetId;
      colorTempK: number;
      contrastRatio: ContrastRatio;
      motionMode: LightingMotionMode;
      script: string[];
      visualPrompts: string[];
      frames: StoryboardFrame[];
      lightingCues: CinematicLightingCue[];
      audioPrompt: string;
      savedAt: string;
    }>
  >(() => {
    try {
      const raw = localStorage.getItem('icallog_qd_blueprints_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [generatedResult, setGeneratedResult] = useState<{
    title: string;
    logline: string;
    script: string[];
    visualPrompts: string[];
    frames: StoryboardFrame[];
    lightingCues: CinematicLightingCue[];
    narrationAudioUrl: string | null;
    audioPrompt: string;
    status: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('icallog_qd_blueprints_v1', JSON.stringify(savedBlueprints.slice(0, 6)));
    } catch {
      // ignore storage quota errors
    }
  }, [savedBlueprints]);

  useEffect(() => {
    if (!showLightingOverlay || !generatedResult || motionMode !== 'flicker') {
      return;
    }
    const levels = [0.22, 0.72, 0.45, 0.8, 0.28, 0.62];
    let step = 0;
    const timer = window.setInterval(() => {
      step = (step + 1) % levels.length;
      setFlickerOpacity(levels[step]);
    }, 240);
    return () => window.clearInterval(timer);
  }, [showLightingOverlay, generatedResult, motionMode]);

  const effectivePresetId = useMemo(
    () => resolveEffectivePresetId(lightingPreset, genre, style),
    [lightingPreset, genre, style]
  );
  const activePresetConfig = useMemo(
    () => getPresetConfig(effectivePresetId),
    [effectivePresetId]
  );

  const steps = [
    'Initializing Quantum AI Autonomous Engine...',
    'Writing Custom 3-Act Narrative Script & Dynamic Lighting Cues...',
    'Rendering Lit Cinematic Storyboard Frames...',
    'Synthesizing AI Trailer Voiceover Narration...',
    'Packaging Master Production & DP Lighting Blueprint...',
  ];

  const handlePresetChange = (nextId: LightingPresetId) => {
    setLightingPreset(nextId);
    const cfg = getPresetConfig(
      nextId === 'auto' ? resolveEffectivePresetId('auto', genre, style) : nextId
    );
    setColorTempK(cfg.defaultTempK);
    setContrastRatio(cfg.defaultContrast);

    // Immediately re-light any active blueprint live without re-generating images
    if (generatedResult) {
      const updatedCues = buildDynamicLightingCues({
        presetId: nextId,
        genre,
        style,
        colorTempK: cfg.defaultTempK,
        contrastRatio: cfg.defaultContrast,
        motionMode,
        shotCount: generatedResult.frames.length,
      });
      setGeneratedResult((prev) => (prev ? { ...prev, lightingCues: updatedCues } : prev));
    }
  };

  const handleQuickAdjustLighting = (next: {
    tempK?: number;
    ratio?: ContrastRatio;
    motion?: LightingMotionMode;
  }) => {
    const temp = next.tempK ?? colorTempK;
    const ratio = next.ratio ?? contrastRatio;
    const motion = next.motion ?? motionMode;
    if (next.tempK !== undefined) setColorTempK(temp);
    if (next.ratio !== undefined) setContrastRatio(ratio);
    if (next.motion !== undefined) setMotionMode(motion);

    if (generatedResult) {
      const updatedCues = buildDynamicLightingCues({
        presetId: lightingPreset,
        genre,
        style,
        colorTempK: temp,
        contrastRatio: ratio,
        motionMode: motion,
        shotCount: generatedResult.frames.length,
      });
      setGeneratedResult((prev) => (prev ? { ...prev, lightingCues: updatedCues } : prev));
    }
  };

  const handleStartAutopilot = async () => {
    if (!prompt.trim()) {
      onNotify('Error', 'Please enter a creative premise or logline.', 'error');
      return;
    }

    setIsGenerating(true);
    setProgressStep(0);

    try {
      setProgressStep(1);
      let parsed: {
        title?: string;
        script?: string[];
        visualPrompts?: string[];
        lightingCues?: Array<Partial<CinematicLightingCue>>;
        audioPrompt?: string;
        narrationLine?: string;
      } = {};

      try {
        const aiRes = await sendChatMessage(
          `Act as a film director and cinematographer (DP). Based on premise: "${prompt}", genre: "${genre}", visual style: "${style}", lighting preset: "${activePresetConfig.label}" (${activePresetConfig.gelPair}, target ${colorTempK}K, contrast ${contrastRatio}, motion: ${motionMode}), return ONLY a valid JSON object with keys:
          "title" (epic movie title),
          "script" (array of 6 screenplay lines including INT./EXT. sluglines and character dialogue),
          "visualPrompts" (array of 3 vivid camera shot descriptions),
          "lightingCues" (array of 3 objects matching each shot with keys: "setup", "keyLight", "fillAndBack", "colorTempK" number 2700-8500, "contrastRatio" one of "2:1"|"4:1"|"8:1"|"16:1", "accentHex" like "#22d3ee", "secondaryHex" like "#e879f9", "transitionCue", "moodNote", "gelPair"),
          "audioPrompt" (soundtrack direction),
          "narrationLine" (1 dramatic movie trailer voiceover sentence).`
        );
        const jsonMatch = aiRes?.text?.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        }
      } catch {
        // Fallback structured script & dynamic lighting cues tailored to user prompt
      }

      const title =
        parsed.title ||
        `${genre.split(' ')[0]} Odyssey: ${prompt.split(' ').slice(0, 5).join(' ')}`;
      const script =
        Array.isArray(parsed.script) && parsed.script.length > 0
          ? parsed.script
          : [
              `EXT. ${genre.toUpperCase()} SECTOR - NIGHT`,
              `Atmospheric ${style} framing lit in ${activePresetConfig.label} (${colorTempK}K) reveals: ${prompt}.`,
              `PROTAGONIST (V.O.)`,
              `"Every signal led us to this threshold. There is no turning back now."`,
              `ACT II — Escalating tension builds as ${activePresetConfig.gelPair} rim shadows shift across the room.`,
              `ACT III — Climactic revelation explodes in peak ${contrastRatio} contrast, transforming their world forever.`,
            ];

      const visualPrompts =
        Array.isArray(parsed.visualPrompts) && parsed.visualPrompts.length > 0
          ? parsed.visualPrompts.slice(0, 3)
          : [
              `Establishing wide ${style} shot of ${prompt}, ${activePresetConfig.label} volumetric lighting`,
              `Intense close-up hero portrait in ${genre} atmosphere, shallow depth of field, sculpted key light`,
              `Climactic wide action frame of ${prompt}, dramatic rim light and anamorphic lens flare`,
            ];

      const lightingCues = buildDynamicLightingCues({
        presetId: lightingPreset,
        genre,
        style,
        colorTempK,
        contrastRatio,
        motionMode,
        shotCount: visualPrompts.length,
        aiCues: Array.isArray(parsed.lightingCues) ? parsed.lightingCues : undefined,
      });

      const audioPrompt =
        parsed.audioPrompt ||
        `${genre} orchestral hybrid score with deep sub-bass pulses, emotional strings, and atmospheric spatial foley.`;

      setProgressStep(2);
      const fallbackImgs = [
        'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80',
      ];

      const frames: StoryboardFrame[] = await Promise.all(
        visualPrompts.map(async (vp, idx) => {
          const cue = lightingCues[idx];
          let imageUrl = fallbackImgs[idx % fallbackImgs.length];
          try {
            const imgRes = await triggerImageGen({
              prompt: `${vp}, ${cue.setup}, ${cue.keyLight}, ${cue.colorTempK}K lighting, ${cue.contrastRatio} contrast, ${style}, ${genre}`,
              style,
              resolution: '1080p',
              aspectRatio: '16:9',
            });
            if (imgRes?.assetUrl) imageUrl = imgRes.assetUrl;
          } catch {}
          return { shotNumber: idx + 1, prompt: vp, imageUrl };
        })
      );

      setProgressStep(3);
      let narrationAudioUrl: string | null = null;
      try {
        const trailerText =
          parsed.narrationLine || `In a world of ${genre}, ${prompt}. Coming soon.`;
        const ttsRes = await triggerVoiceSynth(trailerText, 'Charon');
        if (ttsRes?.audioUrl) narrationAudioUrl = ttsRes.audioUrl;
      } catch {}

      setProgressStep(4);
      setGeneratedResult({
        title,
        logline: prompt,
        script,
        visualPrompts,
        frames,
        lightingCues,
        narrationAudioUrl,
        audioPrompt,
        status: 'Custom Film Blueprint, Keyframes & Lighting Cues Produced',
      });
      setSavedBlueprints((prev) => [
        {
          id: `qd_${Date.now()}`,
          title,
          logline: prompt,
          genre,
          style,
          lightingPreset,
          colorTempK,
          contrastRatio,
          motionMode,
          script,
          visualPrompts,
          frames: frames.map((f) => ({
            ...f,
            // Avoid blowing localStorage quota with huge base64 data URLs
            imageUrl: f.imageUrl.startsWith('data:') && f.imageUrl.length > 60_000
              ? fallbackImgs[(f.shotNumber - 1) % fallbackImgs.length]
              : f.imageUrl,
          })),
          lightingCues,
          audioPrompt,
          savedAt: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 6));
      onNotify(
        'Quantum Auto-Direction Complete!',
        `Produced "${title}" with script, keyframes, trailer voiceover & dynamic lighting sheet!`,
        'success'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLightingSheet = async () => {
    if (!generatedResult) return;
    try {
      const sheet = `DP LIGHTING SHEET — ${generatedResult.title}\nPreset: ${activePresetConfig.label} | Base Temp: ${colorTempK}K | Contrast: ${contrastRatio} | Motion: ${motionMode}\n\n${formatLightingSheetMarkdown(generatedResult.lightingCues)}`;
      await navigator.clipboard.writeText(sheet);
      setCopiedLightingSheet(true);
      setTimeout(() => setCopiedLightingSheet(false), 1800);
      onNotify('Lighting Sheet Copied', 'Shot-by-shot DP & Gaffer cues copied to clipboard.', 'success');
    } catch {
      onNotify('Copy Failed', 'Clipboard permission denied.', 'warning');
    }
  };

  const handleDownloadPackage = () => {
    if (!generatedResult) return;
    const lightingSection = formatLightingSheetMarkdown(generatedResult.lightingCues);
    const content = `# ${generatedResult.title}\n\nGENRE: ${genre} | STYLE: ${style}\nLIGHTING PRESET: ${activePresetConfig.label} (${colorTempK}K, ${contrastRatio}, ${motionMode})\n\nLOGLINE:\n${generatedResult.logline}\n\n3-ACT SCREENPLAY:\n${generatedResult.script.join('\n')}\n\nVISUAL STORYBOARD SHOTS:\n${generatedResult.visualPrompts.map((v, i) => `${i + 1}. ${v}`).join('\n')}\n\nDYNAMIC CINEMATIC LIGHTING CUES (DP & GAFFER SHEET):\n${lightingSection}\n\nSOUNDTRACK DIRECTION:\n${generatedResult.audioPrompt}`;
    safeDownloadMedia(
      content,
      `${generatedResult.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_package.md`,
      { type: 'text', onNotify }
    );
  };

  const motionClass =
    motionMode === 'pulse' ? 'animate-pulse opacity-55' : motionMode === 'flicker' ? '' : 'opacity-45';

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 text-white">
      {/* Header */}
      <div className="relative overflow-hidden p-8 rounded-3xl bg-gradient-to-r from-indigo-950 via-purple-950 to-slate-950 border border-indigo-500/30 shadow-2xl">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            Quantum AI Autonomous Director (ऑटोनॉमस एआई डायरेक्टर)
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-indigo-200 to-indigo-400">
            1-Click AI Auto-Movie Producer &amp; Script-to-Screen Engine
          </h1>
          <p className="text-slate-300 max-w-2xl text-sm leading-relaxed">
            Enter any Hindi or English movie premise and let the autonomous director write a custom screenplay, design shot-by-shot dynamic cinematic lighting cues, render lit storyboard frames, and synthesize trailer voiceover audio.
          </p>
        </div>
      </div>

      {/* Main Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-5 p-6 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-xl">
          <h3 className="text-lg font-bold flex items-center gap-2 text-indigo-300">
            <Sliders className="w-5 h-5" /> Directorial Parameters
          </h3>

          <div className="space-y-4">
            <div>
              <label htmlFor="qd_premise" className="block text-xs font-medium text-slate-400 mb-1">
                Movie / Video Premise (लॉगलाइन)
              </label>
              <textarea
                id="qd_premise"
                name="qd_premise"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                placeholder="Describe your film or viral video idea..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              <div>
                <label htmlFor="qd_genre" className="block text-xs font-medium text-slate-400 mb-1">
                  Genre
                </label>
                <select
                  id="qd_genre"
                  name="qd_genre"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Cyberpunk Sci-Fi">Cyberpunk Sci-Fi</option>
                  <option value="Epic Fantasy Adventure">Epic Fantasy Adventure</option>
                  <option value="Psychological Thriller">Psychological Thriller</option>
                  <option value="Bollywood Action Drama">Bollywood Action Drama</option>
                  <option value="Cosmic Documentary">Cosmic Documentary</option>
                </select>
              </div>

              <div>
                <label htmlFor="qd_style" className="block text-xs font-medium text-slate-400 mb-1">
                  Cinematic Style
                </label>
                <select
                  id="qd_style"
                  name="qd_style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="8K Anamorphic Cinematic">8K Anamorphic Cinematic</option>
                  <option value="IMAX 70mm Epic">IMAX 70mm Epic</option>
                  <option value="Gritty Neo-Noir Grain">Gritty Neo-Noir Grain</option>
                  <option value="Hyper-Realistic Anime">Hyper-Realistic Anime</option>
                </select>
              </div>
            </div>

            {/* Dynamic Cinematic Lighting Controls */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-500/25 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Sun className="w-4 h-4 text-amber-400" />
                  Dynamic Lighting Setup
                </span>
                <div className="flex items-center gap-1">
                  <span
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{ backgroundColor: activePresetConfig.accentHex }}
                    title={`Key gel: ${activePresetConfig.accentHex}`}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-white/30"
                    style={{ backgroundColor: activePresetConfig.secondaryHex }}
                    title={`Rim gel: ${activePresetConfig.secondaryHex}`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="qd_lighting_preset" className="block text-[11px] font-medium text-slate-400 mb-1">
                  Lighting Mood Preset
                </label>
                <select
                  id="qd_lighting_preset"
                  name="qd_lighting_preset"
                  value={lightingPreset}
                  onChange={(e) => handlePresetChange(e.target.value as LightingPresetId)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {LIGHTING_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">{activePresetConfig.shortDesc}</p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="qd_contrast_ratio" className="block text-[11px] font-medium text-slate-400 mb-1">
                    Key:Fill Contrast
                  </label>
                  <select
                    id="qd_contrast_ratio"
                    name="qd_contrast_ratio"
                    value={contrastRatio}
                    onChange={(e) => handleQuickAdjustLighting({ ratio: e.target.value as ContrastRatio })}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    {CONTRAST_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="qd_motion_mode" className="block text-[11px] font-medium text-slate-400 mb-1">
                    Dynamic Motion
                  </label>
                  <select
                    id="qd_motion_mode"
                    name="qd_motion_mode"
                    value={motionMode}
                    onChange={(e) => handleQuickAdjustLighting({ motion: e.target.value as LightingMotionMode })}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    {MOTION_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <label htmlFor="qd_kelvin_temp" className="font-medium text-slate-400">
                    Color Temperature (Kelvin)
                  </label>
                  <span
                    className="font-mono font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800"
                    style={{ color: kelvinToTintHex(colorTempK) }}
                  >
                    {colorTempK}K
                  </span>
                </div>
                <input
                  id="qd_kelvin_temp"
                  name="qd_kelvin_temp"
                  type="range"
                  min={2700}
                  max={8500}
                  step={100}
                  value={colorTempK}
                  onChange={(e) => handleQuickAdjustLighting({ tempK: Number(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-slate-500 font-mono">
                  <span>2700K Warm</span>
                  <span>5600K Daylight</span>
                  <span>8500K Ice</span>
                </div>
              </div>
            </div>

            <button
              onClick={handleStartAutopilot}
              disabled={isGenerating}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:opacity-90 font-bold text-sm shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" /> Directing Masterpiece...
                </>
              ) : (
                <>
                  <Wand2 className="w-5 h-5" /> Start Quantum Auto-Direction
                </>
              )}
            </button>

            {savedBlueprints.length > 0 && (
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-indigo-400" />
                    Saved Blueprints ({savedBlueprints.length})
                  </span>
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {savedBlueprints.map((bp) => (
                    <div
                      key={bp.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPrompt(bp.logline);
                          setGenre(bp.genre);
                          setStyle(bp.style);
                          setLightingPreset(bp.lightingPreset);
                          setColorTempK(bp.colorTempK);
                          setContrastRatio(bp.contrastRatio);
                          setMotionMode(bp.motionMode);
                          setGeneratedResult({
                            title: bp.title,
                            logline: bp.logline,
                            script: bp.script,
                            visualPrompts: bp.visualPrompts,
                            frames: bp.frames,
                            lightingCues: bp.lightingCues,
                            narrationAudioUrl: null,
                            audioPrompt: bp.audioPrompt,
                            status: 'Loaded from Saved Blueprints',
                          });
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-[11px] font-bold text-white truncate">{bp.title}</div>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          {bp.colorTempK}K • {bp.contrastRatio} • {bp.genre}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedBlueprints((prev) => prev.filter((item) => item.id !== bp.id))
                        }
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                        title="Remove saved blueprint"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Output Area */}
        <div className="lg:col-span-2 space-y-6">
          {isGenerating && (
            <div className="p-8 rounded-3xl bg-slate-900/90 border border-indigo-500/30 text-center space-y-6 shadow-2xl">
              <div className="relative w-20 h-20 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                <Bot className="absolute inset-0 m-auto w-8 h-8 text-indigo-400" />
              </div>
              <div className="space-y-2">
                <h4 className="text-lg font-bold text-indigo-300">{steps[progressStep]}</h4>
                <p className="text-xs text-slate-400">
                  Generating bespoke screenplay, lighting blueprint, keyframes &amp; voiceover...
                </p>
              </div>
              <div className="w-full bg-slate-950 rounded-full h-2.5 max-w-md mx-auto overflow-hidden">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-pink-500 h-2.5 transition-all duration-500 rounded-full"
                  style={{ width: `${((progressStep + 1) / steps.length) * 100}%` }}
                />
              </div>
            </div>
          )}

          {!isGenerating && !generatedResult && (
            <div className="p-12 rounded-3xl bg-slate-900/50 border border-slate-800 text-center space-y-4">
              <Film className="w-16 h-16 text-slate-600 mx-auto" />
              <h3 className="text-lg font-bold text-slate-300">Awaiting Quantum Director Premise</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Enter your story premise, pick a dynamic lighting mood, and click &apos;Start Quantum Auto-Direction&apos; to generate a screenplay, shot-by-shot DP lighting cues, rendered keyframes, and trailer narration.
              </p>
            </div>
          )}

          {!isGenerating && generatedResult && (
            <div className="p-6 rounded-3xl bg-slate-900/90 border border-indigo-500/40 space-y-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold mb-1">
                    <CheckCircle2 className="w-4 h-4" /> {generatedResult.status}
                  </div>
                  <h2 className="text-xl font-black text-white">{generatedResult.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleDownloadPackage}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold flex items-center gap-2 shadow-md transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Download Script Package
                  </button>
                  {setActiveTab && (
                    <button
                      onClick={() => setActiveTab('film_studio')}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Film className="w-4 h-4" /> Open Film Studio
                    </button>
                  )}
                </div>
              </div>

              {/* Rendered Visual Storyboard Keyframes with Live Lighting Overlay */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Rendered Cinematic Storyboard Keyframes
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowLightingOverlay((v) => !v)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      showLightingOverlay
                        ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {showLightingOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span>Lighting Tint Overlay: {showLightingOverlay ? 'ON' : 'OFF'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {generatedResult.frames.map((frame, idx) => {
                    const cue = generatedResult.lightingCues[idx];
                    return (
                      <div
                        key={frame.shotNumber}
                        className="rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex flex-col"
                      >
                        <div className="relative aspect-video bg-black overflow-hidden">
                          <img
                            src={frame.imageUrl}
                            alt={`Shot ${frame.shotNumber}`}
                            className="w-full h-full object-cover"
                          />
                          {showLightingOverlay && cue && (
                            <div
                              className={`absolute inset-0 pointer-events-none mix-blend-screen transition-opacity duration-200 ${motionClass}`}
                              style={{
                                opacity: motionMode === 'flicker' ? flickerOpacity : undefined,
                                background: `linear-gradient(125deg, ${cue.accentHex}66 0%, transparent 50%, ${cue.secondaryHex}66 100%)`,
                              }}
                            />
                          )}
                          {cue && (
                            <div className="absolute top-2 left-2 right-2 flex items-center justify-between text-[10px] font-mono pointer-events-none">
                              <span className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-white/15 text-amber-200">
                                {cue.colorTempK}K
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-950/85 border border-white/15 text-cyan-200">
                                {cue.contrastRatio}
                              </span>
                            </div>
                          )}
                          {cue && (
                            <div
                              className="absolute bottom-0 inset-x-0 h-1 pointer-events-none"
                              style={{
                                background: `linear-gradient(90deg, ${cue.accentHex}, ${cue.secondaryHex})`,
                              }}
                            />
                          )}
                        </div>
                        <div className="p-2.5 text-[11px] text-slate-300 leading-snug">
                          <span className="text-indigo-400 font-mono font-bold mr-1">SHOT #{frame.shotNumber}:</span>
                          {frame.prompt}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Cinematic Lighting Cues (DP & Gaffer Sheet) */}
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-amber-400" />
                      Dynamic Cinematic Lighting Cues (DP &amp; Gaffer Sheet)
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Preset: <span className="text-white font-semibold">{activePresetConfig.label}</span> • Motion:{' '}
                      <span className="text-cyan-300 font-mono">{motionMode}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyLightingSheet}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedLightingSheet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLightingSheet ? 'Copied Sheet' : 'Copy DP Sheet'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {generatedResult.lightingCues.map((cue) => (
                    <div
                      key={cue.shotNumber}
                      className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-amber-300">SHOT #{cue.shotNumber}</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: cue.accentHex }}
                            title={cue.accentHex}
                          />
                          <span
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: cue.secondaryHex }}
                            title={cue.secondaryHex}
                          />
                        </div>
                      </div>
                      <div className="font-bold text-white leading-snug">{cue.setup}</div>
                      <div className="space-y-1 text-slate-300">
                        <div>
                          <span className="text-slate-500 font-semibold">Key:</span> {cue.keyLight}
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Fill/Rim:</span> {cue.fillAndBack}
                        </div>
                        <div>
                          <span className="text-slate-500 font-semibold">Gels:</span>{' '}
                          <span className="text-cyan-300 font-mono">{cue.gelPair}</span>
                        </div>
                      </div>
                      <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between font-mono text-[10px] text-slate-400">
                        <span>{cue.colorTempK}K</span>
                        <span>Ratio {cue.contrastRatio}</span>
                      </div>
                      <div className="text-[10px] text-amber-200/90 bg-amber-950/30 border border-amber-500/20 rounded-lg p-2 leading-snug">
                        <span className="font-bold">Transition:</span> {cue.transitionCue}
                      </div>
                      <p className="text-[10px] text-slate-400 italic">{cue.moodNote}</p>
                    </div>
                  ))}
                </div>
              </div>

              {generatedResult.narrationAudioUrl && (
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-indigo-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
                    <Volume2 className="w-4 h-4 text-indigo-400" />
                    <span>AI Trailer Voiceover Narration</span>
                  </div>
                  <audio controls src={generatedResult.narrationAudioUrl} className="h-9 w-full sm:w-72" />
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Generated 3-Act Screenplay
                  </h4>
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2 font-mono text-xs text-indigo-200 max-h-56 overflow-y-auto">
                    {generatedResult.script.map((line, idx) => (
                      <p
                        key={idx}
                        className={
                          line.includes('(V.O.)') || line.includes('INT.') || line.includes('EXT.')
                            ? 'text-amber-300 font-bold'
                            : ''
                        }
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Soundtrack &amp; Audio Direction
                  </h4>
                  <p className="text-xs text-slate-300 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
                    🎵 {generatedResult.audioPrompt}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

