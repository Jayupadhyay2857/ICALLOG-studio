import React, { useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Download,
  Plus,
  RefreshCw,
  Camera,
  FileText,
  Wand2,
} from 'lucide-react';
import { UserProfile } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';
import { sendChatMessage, triggerImageGen } from '../lib/api.ts';

interface MangaStoryboardStudioProps {
  user?: UserProfile;
  onNotify: (title: string, desc: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

type ShotType =
  | 'Extreme Close-Up'
  | 'Establishing Wide'
  | 'Low-Angle Hero'
  | 'Over-the-Shoulder'
  | 'Bird Eye Action';

interface ComicPanel {
  id: number;
  shotType: ShotType;
  caption: string;
  dialogue: string;
  speaker: string;
  sfx: string;
  imageUrl: string;
}

const SHOT_ROTATION: ShotType[] = [
  'Establishing Wide',
  'Low-Angle Hero',
  'Extreme Close-Up',
  'Bird Eye Action',
  'Over-the-Shoulder',
];

const FALLBACK_ART = [
  'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80',
];

function loadCanvasSafeImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const proxied =
      url.startsWith('http') && !url.includes('/api/ai/image-proxy')
        ? `/api/ai/image-proxy?url=${encodeURIComponent(url)}`
        : url;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = proxied;
  });
}

export const MangaStoryboardStudio: React.FC<MangaStoryboardStudioProps> = ({ onNotify }) => {
  const [comicTitle, setComicTitle] = useState('Cyber Samurai: Dawn of Neo-Kashi');
  const [storyPrompt, setStoryPrompt] = useState(
    'In a rain-soaked futuristic city, the last cybernetic samurai awakens atop a neon skyscraper. He draws his laser katana as shadowy drone sentinels circle the sky.'
  );
  const [artStyle, setArtStyle] = useState<'shonen_manga' | 'marvel_comic' | 'cyberpunk_novel' | 'pixar_storyboard' | 'noir'>('shonen_manga');
  const [layoutMode, setLayoutMode] = useState<'4_panel_webtoon' | '6_panel_manga' | 'storyboard_grid'>('4_panel_webtoon');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStitchingPng, setIsStitchingPng] = useState(false);
  const [regeneratingPanelId, setRegeneratingPanelId] = useState<number | null>(null);

  const [panels, setPanels] = useState<ComicPanel[]>([
    {
      id: 1,
      shotType: 'Establishing Wide',
      caption: 'NEO-KASHI CITY — YEAR 2099',
      dialogue: 'The city never sleeps... neither do its hunters.',
      speaker: 'Narration',
      sfx: '⚡ BZZZZT',
      imageUrl: FALLBACK_ART[0],
    },
    {
      id: 2,
      shotType: 'Low-Angle Hero',
      caption: 'THE ROOFTOP AWAKENING',
      dialogue: 'My blade is sharp. The code is pure.',
      speaker: 'Ren (Samurai)',
      sfx: '⚔️ SHINNNG',
      imageUrl: FALLBACK_ART[1],
    },
    {
      id: 3,
      shotType: 'Extreme Close-Up',
      caption: 'COMBAT SENSORS ACTIVE',
      dialogue: 'Three hunter drones locked at 400 meters.',
      speaker: 'AI Visor',
      sfx: '🎯 BEEP-BEEP',
      imageUrl: FALLBACK_ART[2],
    },
    {
      id: 4,
      shotType: 'Bird Eye Action',
      caption: 'THE LEAP OF FAITH',
      dialogue: 'Let the dance begin!',
      speaker: 'Ren',
      sfx: '💥 BOOOOM!',
      imageUrl: FALLBACK_ART[3],
    },
  ]);

  const handleUpdatePanel = (id: number, patch: Partial<ComicPanel>) => {
    setPanels((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleRegenerateSinglePanelArt = async (panel: ComicPanel) => {
    try {
      setRegeneratingPanelId(panel.id);
      const res = await triggerImageGen({
        prompt: `${artStyle.replace('_', ' ')} comic panel, ${panel.shotType}, ${panel.caption}, ${storyPrompt}`,
        style: artStyle,
        resolution: '1080p',
        aspectRatio: '16:9',
      });
      if (res?.assetUrl) {
        handleUpdatePanel(panel.id, { imageUrl: res.assetUrl });
        onNotify('Panel Artwork Updated', `Regenerated artwork for Panel #${panel.id}`, 'success');
      }
    } catch {
      onNotify('Notice', 'Could not refresh panel artwork right now.', 'warning');
    } finally {
      setRegeneratingPanelId(null);
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!storyPrompt.trim()) {
      onNotify('Prompt Empty', 'Please enter a story scene or script premise.', 'warning');
      return;
    }

    setIsGenerating(true);
    const targetCount = layoutMode === '6_panel_manga' ? 6 : 4;

    try {
      let parsedPanels: Array<Partial<ComicPanel> & { visualPrompt?: string }> = [];
      try {
        const aiRes = await sendChatMessage(
          `Create a ${targetCount}-panel comic storyboard in JSON array format for title "${comicTitle}" and story: "${storyPrompt}" in ${artStyle} style. Return ONLY a valid JSON array of ${targetCount} objects with keys: "shotType", "caption", "speaker", "dialogue", "sfx", "visualPrompt". Keep dialogue punchy.`
        );
        const match = aiRes?.text?.match(/\[[\s\S]*\]/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            parsedPanels = parsed.slice(0, targetCount);
          }
        }
      } catch {
        // Fallback deterministic split from storyPrompt sentences
      }

      const sentences = storyPrompt
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const nextPanels: ComicPanel[] = await Promise.all(
        Array.from({ length: targetCount }).map(async (_, idx) => {
          const raw = parsedPanels[idx] || {};
          const fallbackLine = sentences[idx % Math.max(1, sentences.length)] || storyPrompt.slice(0, 70);
          const shotType = SHOT_ROTATION[idx % SHOT_ROTATION.length];
          const caption = String(raw.caption || `SCENE ${idx + 1} — ${shotType.toUpperCase()}`).slice(0, 44);
          const speaker = String(raw.speaker || (idx === 0 ? 'Narrator' : 'Hero')).slice(0, 24);
          const dialogue = String(raw.dialogue || fallbackLine).slice(0, 110);
          const sfx = String(raw.sfx || ['⚡ WHOOSH', '⚔️ CLANG!', '💥 KRAKOOM', '🔥 FWOOSH', '🎯 LOCK-ON', '🌪️ ZING!'][idx % 6]);
          const visualDesc = String(raw.visualPrompt || `${artStyle.replace('_', ' ')} ${shotType} of ${fallbackLine}`);

          let imageUrl = FALLBACK_ART[idx % FALLBACK_ART.length];
          try {
            const imgRes = await triggerImageGen({
              prompt: `${visualDesc}, ${artStyle.replace('_', ' ')} comic illustration, dramatic ink & lighting`,
              style: artStyle,
              resolution: '1080p',
              aspectRatio: '16:9',
            });
            if (imgRes?.assetUrl) imageUrl = imgRes.assetUrl;
          } catch {
            // Keep clean fallback image
          }

          return {
            id: idx + 1,
            shotType,
            caption,
            speaker,
            dialogue,
            sfx,
            imageUrl,
          };
        })
      );

      setPanels(nextPanels);
      onNotify(
        '🎨 Manga Storyboard Generated!',
        `Synthesized ${nextPanels.length} custom panels with ${artStyle.replace('_', ' ').toUpperCase()} artwork & dialogue!`,
        'success'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Real Multi-Panel Stitched Comic Page PNG Exporter
  const handleExportComicPng = async () => {
    try {
      setIsStitchingPng(true);
      const cols = 2;
      const rows = Math.ceil(panels.length / cols);
      const pad = 28;
      const headerH = 88;
      const panelW = 560;
      const panelH = 340;

      const canvas = document.createElement('canvas');
      canvas.width = pad * 3 + panelW * cols;
      canvas.height = headerH + pad * (rows + 1) + panelH * rows;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Page Background
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header Banner
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(pad, 20, canvas.width - pad * 2, 54);
      ctx.fillStyle = '#090d16';
      ctx.font = '900 24px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`📚 ${comicTitle.toUpperCase()}`, pad + 18, 47);
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${artStyle.replace('_', ' ').toUpperCase()} • ${panels.length} PANELS`, canvas.width - pad - 18, 47);
      ctx.textAlign = 'left';

      for (let i = 0; i < panels.length; i++) {
        const p = panels[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = pad + col * (panelW + pad);
        const y = headerH + pad + row * (panelH + pad);

        // Panel Frame
        ctx.fillStyle = '#020617';
        ctx.fillRect(x, y, panelW, panelH);

        try {
          const img = await loadCanvasSafeImage(p.imageUrl);
          ctx.drawImage(img, x, y, panelW, panelH);
        } catch {
          const grad = ctx.createLinearGradient(x, y, x + panelW, y + panelH);
          grad.addColorStop(0, '#1e1b4b');
          grad.addColorStop(1, '#312e81');
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, panelW, panelH);
        }

        // Comic Ink Border
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.strokeRect(x, y, panelW, panelH);

        // SFX Badge Top-Left
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(x + 12, y + 12, 132, 28);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 13px monospace';
        ctx.fillText(p.sfx.slice(0, 14), x + 20, y + 27);

        // Speech Bubble Top-Right
        const bubbleW = Math.min(340, panelW - 165);
        const bubbleX = x + panelW - bubbleW - 14;
        const bubbleY = y + 14;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#020617';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(bubbleX, bubbleY, bubbleW, 66, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#475569';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`${p.speaker.toUpperCase()}:`, bubbleX + 12, bubbleY + 18);

        ctx.fillStyle = '#020617';
        ctx.font = 'bold 13px sans-serif';
        const words = `"${p.dialogue}"`.split(' ');
        let line1 = '';
        let line2 = '';
        words.forEach((w) => {
          if ((line1 + ' ' + w).length < 38) line1 = (line1 + ' ' + w).trim();
          else if ((line2 + ' ' + w).length < 38) line2 = (line2 + ' ' + w).trim();
        });
        ctx.fillText(line1, bubbleX + 12, bubbleY + 38);
        if (line2) ctx.fillText(line2, bubbleX + 12, bubbleY + 54);

        // Yellow Narration Caption Bottom-Left
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(x + 12, y + panelH - 38, Math.min(panelW - 24, 340), 26);
        ctx.strokeRect(x + 12, y + panelH - 38, Math.min(panelW - 24, 340), 26);
        ctx.fillStyle = '#020617';
        ctx.font = '900 12px monospace';
        ctx.fillText(`#${i + 1} ${p.caption.slice(0, 36)}`, x + 20, y + panelH - 24);
      }

      const dataUrl = canvas.toDataURL('image/png');
      await safeDownloadMedia(
        dataUrl,
        `${comicTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_full_manga_page.png`,
        {
          type: 'image',
          onSuccess: (msg) => onNotify('Full Stitched Manga Page Saved!', msg, 'success'),
        }
      );
    } finally {
      setIsStitchingPng(false);
    }
  };

  const handleExportStoryboardDoc = () => {
    let doc = `==========================================================\n`;
    doc += `   iCALLOG AI VISUAL STORYBOARD & MANGA PRODUCTION SCRIPT \n`;
    doc += `==========================================================\n\n`;
    doc += `Title: ${comicTitle}\n`;
    doc += `Style: ${artStyle.toUpperCase()} | Layout: ${layoutMode}\n`;
    doc += `Created: ${new Date().toLocaleString()}\n`;
    doc += `----------------------------------------------------------\n\n`;

    panels.forEach((p, idx) => {
      doc += `[PANEL #${idx + 1}] - Camera: ${p.shotType}\n`;
      doc += `  Caption:   ${p.caption}\n`;
      doc += `  Speaker:   ${p.speaker}\n`;
      doc += `  Dialogue:  "${p.dialogue}"\n`;
      doc += `  SFX Sound: ${p.sfx}\n`;
      doc += `  Visual:    ${p.imageUrl}\n\n`;
    });

    const blob = new Blob([doc], { type: 'text/plain;charset=utf-8' });
    safeDownloadMedia(blob, `${comicTitle.toLowerCase().replace(/[^a-z0-9]/g, '_')}_storyboard.txt`, {
      type: 'text',
      onSuccess: (msg) => onNotify('Storyboard Script Saved', msg, 'success'),
    });
  };

  const handleAddBlankPanel = () => {
    const nextId = panels.length + 1;
    setPanels([
      ...panels,
      {
        id: nextId,
        shotType: SHOT_ROTATION[(nextId - 1) % SHOT_ROTATION.length],
        caption: `PANEL #${nextId} CLIMAX`,
        speaker: 'Hero',
        dialogue: 'This ends right here!',
        sfx: '⚡ FLASH!',
        imageUrl: FALLBACK_ART[(nextId - 1) % FALLBACK_ART.length],
      },
    ]);
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-amber-950/60 to-orange-950/40 border border-amber-500/40 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-600 to-red-600 flex items-center justify-center text-white shadow-xl shadow-amber-950/50 text-2xl">
              📚
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white font-['Syne']">
                  AI Storyboard & Comic / Manga Strip Studio
                </h1>
                <span className="px-3 py-0.5 rounded-lg text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-400/40">
                  Webtoon • Manga • Stitched Page Export
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 font-mono mt-1">
                Generate custom multi-panel AI comics, edit speech bubbles live, and download full stitched manga pages.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-center">
            <button
              type="button"
              onClick={handleExportStoryboardDoc}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs flex items-center gap-2 border border-slate-700 transition-all cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Export Script</span>
            </button>
            <button
              type="button"
              disabled={isStitchingPng}
              onClick={handleExportComicPng}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs shadow-lg flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-slate-950 stroke-[3]" />
              <span>{isStitchingPng ? 'Stitching Page...' : 'Download Full Manga Page (.PNG)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Creator Controls */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Story / Episode Title</label>
              <input
                type="text"
                value={comicTitle}
                onChange={(e) => setComicTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Story Prompt / Screenplay Scene</label>
              <textarea
                rows={4}
                value={storyPrompt}
                onChange={(e) => setStoryPrompt(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500 resize-none font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Panel Layout Count</label>
              <select
                value={layoutMode}
                onChange={(e) => setLayoutMode(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
              >
                <option value="4_panel_webtoon">4-Panel Webtoon Strip</option>
                <option value="6_panel_manga">6-Panel Full Manga Page</option>
                <option value="storyboard_grid">4-Shot Director Storyboard</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">Manga & Comic Art Style</label>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  { id: 'shonen_manga', label: 'Japanese Shonen Manga (Ink & Speed Lines)', icon: '🇯🇵' },
                  { id: 'marvel_comic', label: 'Marvel Superhero Comic (Dynamic Color)', icon: '🦸' },
                  { id: 'cyberpunk_novel', label: 'Cyberpunk Graphic Novel (Neon Noir)', icon: '🌃' },
                  { id: 'pixar_storyboard', label: 'Pixar 3D Cinematic Storyboard', icon: '🎬' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setArtStyle(st.id as any)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      artStyle === st.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-sm'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>{st.icon}</span>
                    <span className="truncate">{st.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateStoryboard}
              disabled={isGenerating}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-red-600 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-xl shadow-amber-950/50 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Generating Story & Panel Art...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-slate-950" />
                  <span>Generate Multi-Panel Manga Strip</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Editable Comic Strip Panels */}
        <div className="lg:col-span-8 space-y-4">
          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <h2 className="text-sm font-black text-white font-['Syne'] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" /> {comicTitle}
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-amber-400 font-bold">
                  {panels.length} Story Panels
                </span>
                <button
                  type="button"
                  onClick={handleAddBlankPanel}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Panel
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {panels.map((panel, idx) => (
                <div
                  key={panel.id}
                  className="rounded-2xl bg-black border-2 border-slate-800 hover:border-amber-500/60 transition-all overflow-hidden shadow-2xl flex flex-col justify-between"
                >
                  <div className="p-2.5 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold text-amber-400 flex items-center gap-1 truncate">
                      <Camera className="w-3 h-3 shrink-0" /> #{idx + 1}: {panel.shotType}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={regeneratingPanelId === panel.id}
                        onClick={() => handleRegenerateSinglePanelArt(panel)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-cyan-300 flex items-center gap-1 cursor-pointer"
                        title="Regenerate this panel image"
                      >
                        <Wand2 className={`w-2.5 h-2.5 ${regeneratingPanelId === panel.id ? 'animate-spin' : ''}`} />
                        <span>Redraw</span>
                      </button>
                      <span className="text-[10px] font-mono font-bold text-rose-400 bg-rose-950/60 px-2 py-0.5 rounded border border-rose-800/40">
                        {panel.sfx}
                      </span>
                    </div>
                  </div>

                  <div className="relative aspect-video overflow-hidden bg-slate-950">
                    <img
                      src={panel.imageUrl}
                      alt={panel.caption}
                      className="w-full h-full object-cover"
                    />

                    <div className="absolute top-2 right-2 max-w-[75%] p-2 rounded-2xl bg-white text-slate-950 shadow-2xl border-2 border-black">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-slate-600">
                        {panel.speaker}:
                      </div>
                      <div className="text-[11px] font-black leading-tight">
                        &quot;{panel.dialogue}&quot;
                      </div>
                    </div>

                    <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-mono font-black text-[10px] uppercase tracking-wider shadow-lg border border-black">
                      {panel.caption}
                    </div>
                  </div>

                  {/* Quick Inline Dialogue & Caption Editor */}
                  <div className="p-2.5 bg-slate-950 border-t border-slate-800 grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={panel.caption}
                      onChange={(e) => handleUpdatePanel(panel.id, { caption: e.target.value })}
                      placeholder="Caption"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] text-amber-300 font-mono"
                    />
                    <input
                      type="text"
                      value={panel.sfx}
                      onChange={(e) => handleUpdatePanel(panel.id, { sfx: e.target.value })}
                      placeholder="SFX"
                      className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] text-rose-300 font-mono"
                    />
                    <input
                      type="text"
                      value={panel.dialogue}
                      onChange={(e) => handleUpdatePanel(panel.id, { dialogue: e.target.value })}
                      placeholder="Speech bubble dialogue..."
                      className="col-span-2 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] text-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
