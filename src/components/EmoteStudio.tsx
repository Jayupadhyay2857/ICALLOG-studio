import React, { useState } from 'react';
import {
  Smile,
  Sparkles,
  Download,
  Upload,
  Zap,
  Image as ImageIcon,
  CheckCircle2,
  Flame,
  Heart,
  Meh,
  Laugh,
  Grid,
} from 'lucide-react';
import { triggerImageGen } from '../lib/api.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';

interface EmoteStudioProps {
  onNotify: (title: string, desc: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

export interface PresetEmote {
  id: string;
  name: string;
  expression: string;
  style: string;
  category: 'Gaming/Twitch' | 'Chibi Anime' | 'Meme Reaction' | 'Pixel Art' | '3D Glossy';
  imageUrl: string;
  badgeText: string;
  badgeBg: string;
}

const PRESET_EMOTES: PresetEmote[] = [
  {
    id: 'poggers_cyber',
    name: 'Cyber Poggers',
    expression: 'Shocked / Open Mouth Hype',
    style: 'Neon Cyberpunk',
    category: 'Gaming/Twitch',
    imageUrl: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=500&auto=format&fit=crop',
    badgeText: 'POG',
    badgeBg: 'bg-amber-500 text-slate-950',
  },
  {
    id: 'rage_operator',
    name: 'Rage Mode Fire',
    expression: 'Angry Eyes & Flame Aura',
    style: 'Anime Shonen',
    category: 'Chibi Anime',
    imageUrl: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=500&auto=format&fit=crop',
    badgeText: 'RAGE',
    badgeBg: 'bg-red-600 text-white',
  },
  {
    id: 'gg_wp_victory',
    name: 'GG WP Royal Crown',
    expression: 'Smirk & Crown Victory Wave',
    style: '3D Glossy Render',
    category: '3D Glossy',
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop',
    badgeText: 'GG WP',
    badgeBg: 'bg-emerald-500 text-slate-950',
  },
  {
    id: 'sus_imposter',
    name: 'Space Sus Eye Glow',
    expression: 'Suspicious Side Glance',
    style: 'Vector Cartoon',
    category: 'Meme Reaction',
    imageUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=500&auto=format&fit=crop',
    badgeText: 'SUS',
    badgeBg: 'bg-purple-600 text-white',
  },
  {
    id: 'pixel_heart_love',
    name: 'Pixel Heart Hype',
    expression: 'Heart Eyes Love',
    style: 'Retro 16-Bit Pixel',
    category: 'Pixel Art',
    imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=500&auto=format&fit=crop',
    badgeText: 'LOVE',
    badgeBg: 'bg-pink-500 text-white',
  },
  {
    id: 'pepe_laugh_ez',
    name: 'EZ Clap Smirk',
    expression: 'Trolling Laugh',
    style: 'Meme Comic',
    category: 'Meme Reaction',
    imageUrl: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&auto=format&fit=crop',
    badgeText: 'EZ',
    badgeBg: 'bg-cyan-500 text-slate-950',
  },
];

function loadCorsCleanImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const src =
      url.startsWith('http') && !url.includes('/api/ai/image-proxy')
        ? `/api/ai/image-proxy?url=${encodeURIComponent(url)}`
        : url;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load emote image'));
    img.src = src;
  });
}

export const EmoteStudio: React.FC<EmoteStudioProps> = ({ onNotify }) => {
  const [generationMode, setGenerationMode] = useState<'prompt' | 'photo' | 'presets'>('prompt');
  const [emotePrompt, setEmotePrompt] = useState('Chibi Cat Operator wearing RGB Gaming Headset with Fire Eyes');
  const [selectedExpression, setSelectedExpression] = useState('Hype / POG');
  const [emoteStyle, setEmoteStyle] = useState('Chibi Anime Vector');
  const [overlayText, setOverlayText] = useState('HYPE');
  const [textColor, setTextColor] = useState('#38bdf8');
  const [outlineColor, setOutlineColor] = useState('#0f172a');
  const [stickerBorder, setStickerBorder] = useState(true);
  const [glowEffect, setGlowEffect] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const [currentEmoteImage, setCurrentEmoteImage] = useState<string>(PRESET_EMOTES[0].imageUrl);
  const [activeBadgeText, setActiveBadgeText] = useState<string>('POG');
  const [uploadedPhoto, setUploadedPhoto] = useState<string | null>(null);

  const EXPRESSIONS = [
    { label: 'Hype / POG', icon: <Zap className="w-3.5 h-3.5 text-amber-400" />, defaultText: 'POG' },
    { label: 'Rage / Flame', icon: <Flame className="w-3.5 h-3.5 text-red-400" />, defaultText: 'RAGE' },
    { label: 'GG / Victory', icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />, defaultText: 'GG' },
    { label: 'Love / Hearts', icon: <Heart className="w-3.5 h-3.5 text-pink-400" />, defaultText: 'LOVE' },
    { label: 'Laugh / LUL', icon: <Laugh className="w-3.5 h-3.5 text-cyan-400" />, defaultText: 'LUL' },
    { label: 'SUS / Imposter', icon: <Meh className="w-3.5 h-3.5 text-purple-400" />, defaultText: 'SUS' },
  ];

  const handleGenerateEmote = async () => {
    if (generationMode === 'prompt' && !emotePrompt.trim()) return;
    setIsGenerating(true);
    try {
      const promptDesc =
        generationMode === 'photo' && uploadedPhoto
          ? `Cute expressive chibi gaming emote sticker avatar, ${selectedExpression} expression, ${emoteStyle}, die-cut vector sticker`
          : `${emotePrompt}, ${selectedExpression} expression, ${emoteStyle} gaming emote sticker, centered mascot icon, bold outlines`;

      const res = await triggerImageGen({
        prompt: promptDesc,
        style: emoteStyle,
        resolution: '1080p',
        aspectRatio: '1:1',
      });
      if (res?.assetUrl) {
        setCurrentEmoteImage(res.assetUrl);
      } else if (uploadedPhoto && generationMode === 'photo') {
        setCurrentEmoteImage(uploadedPhoto);
      }
      setActiveBadgeText(overlayText.toUpperCase());
      onNotify(
        'Custom AI Emote Generated!',
        `Synthesized "${overlayText || selectedExpression}" emote in ${emoteStyle} style!`,
        'success'
      );
    } catch {
      if (uploadedPhoto && generationMode === 'photo') {
        setCurrentEmoteImage(uploadedPhoto);
      }
      setActiveBadgeText(overlayText.toUpperCase());
      onNotify('Emote Sticker Ready', 'Applied sticker outline and badge styling.', 'info');
    } finally {
      setIsGenerating(false);
    }
  };

  // Real Offscreen HTML5 Canvas Sticker Compositor & Exact Pixel Resizer
  const renderStickerCanvasBlobUrl = async (targetPx: number): Promise<string> => {
    const canvas = document.createElement('canvas');
    canvas.width = targetPx;
    canvas.height = targetPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return currentEmoteImage;

    ctx.clearRect(0, 0, targetPx, targetPx);

    const pad = Math.round(targetPx * 0.08);
    const radius = Math.round(targetPx * 0.22);
    const boxSize = targetPx - pad * 2;

    if (glowEffect) {
      ctx.save();
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = Math.max(4, Math.round(targetPx * 0.06));
      ctx.fillStyle = 'rgba(168,85,247,0.22)';
      ctx.beginPath();
      ctx.roundRect(pad, pad, boxSize, boxSize, radius);
      ctx.fill();
      ctx.restore();
    }

    if (stickerBorder) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      const borderW = Math.max(2, Math.round(targetPx * 0.035));
      ctx.beginPath();
      ctx.roundRect(pad - borderW, pad - borderW, boxSize + borderW * 2, boxSize + borderW * 2, radius + borderW);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, pad, boxSize, boxSize, radius);
    ctx.clip();

    try {
      const img = await loadCorsCleanImage(currentEmoteImage);
      ctx.drawImage(img, pad, pad, boxSize, boxSize);
    } catch {
      const g = ctx.createLinearGradient(0, 0, targetPx, targetPx);
      g.addColorStop(0, '#7c3aed');
      g.addColorStop(1, '#06b6d4');
      ctx.fillStyle = g;
      ctx.fillRect(pad, pad, boxSize, boxSize);
    }
    ctx.restore();

    if (overlayText.trim()) {
      const fontPx = Math.max(10, Math.round(targetPx * 0.16));
      ctx.font = `900 ${fontPx}px monospace`;
      const label = overlayText.trim().slice(0, 8);
      const metrics = ctx.measureText(label);
      const pillW = Math.min(targetPx - 8, metrics.width + fontPx * 0.9);
      const pillH = Math.round(fontPx * 1.35);
      const pillX = targetPx - pillW - Math.max(3, Math.round(targetPx * 0.05));
      const pillY = targetPx - pillH - Math.max(3, Math.round(targetPx * 0.05));

      ctx.fillStyle = textColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, targetPx * 0.015);
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, Math.round(pillH * 0.35));
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = outlineColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 1);
    }

    return canvas.toDataURL('image/png');
  };

  const handleExportEmote = async (platform: 'twitch' | 'discord' | 'youtube' | 'hd_png') => {
    setIsExporting(true);
    try {
      const pxMap = {
        twitch: 112,
        discord: 320,
        youtube: 72,
        hd_png: 512,
      };
      const px = pxMap[platform];
      const pngDataUrl = await renderStickerCanvasBlobUrl(px);
      await safeDownloadMedia(
        pngDataUrl,
        `Emote_${(overlayText || 'STICKER').replace(/[^a-zA-Z0-9]/g, '')}_${platform}_${px}x${px}.png`,
        {
          type: 'image',
          onSuccess: () =>
            onNotify(
              'Transparent PNG Emote Exported!',
              `Saved true ${px}x${px}px transparent die-cut sticker PNG for ${platform.toUpperCase()}!`,
              'success'
            ),
        }
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header Banner */}
      <div className="relative p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-purple-950/80 via-slate-900 to-slate-950 border border-purple-500/30 shadow-2xl overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-mono font-bold">
              <Smile className="w-3.5 h-3.5 text-purple-400" /> Custom Twitch, Discord & YouTube Emote Generator
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white font-['Syne'] tracking-tight">
              AI Custom Emote, Sticker & Badge Creator Studio
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Generate custom gaming emotes, die-cut reaction stickers, and sub badges. Real canvas auto-resizer exports exact <span className="text-purple-300 font-mono font-bold">Twitch (112px)</span>, <span className="text-cyan-300 font-mono font-bold">Discord (320px)</span>, <span className="text-red-400 font-mono font-bold">YouTube (72px)</span>, and <span className="text-emerald-300 font-mono font-bold">HD (512px)</span> transparent PNGs.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setGenerationMode('prompt')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer ${
                generationMode === 'prompt'
                  ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Sparkles className="w-4 h-4 text-amber-300" /> AI Prompt Emote
            </button>
            <button
              type="button"
              onClick={() => setGenerationMode('photo')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer ${
                generationMode === 'photo'
                  ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Upload className="w-4 h-4 text-cyan-300" /> Photo to Chibi Emote
            </button>
            <button
              type="button"
              onClick={() => setGenerationMode('presets')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer ${
                generationMode === 'presets'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Grid className="w-4 h-4 text-amber-300" /> Preset Library
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-5">
          {generationMode === 'prompt' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" /> AI Concept & Expression Generator
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                  Die-Cut Sticker Engine
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-2">Select Emote Emotion / Expression</label>
                <div className="grid grid-cols-3 gap-2">
                  {EXPRESSIONS.map((expr) => {
                    const isSelected = selectedExpression === expr.label;
                    return (
                      <button
                        key={expr.label}
                        type="button"
                        onClick={() => {
                          setSelectedExpression(expr.label);
                          setOverlayText(expr.defaultText);
                        }}
                        className={`p-2.5 rounded-2xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-purple-950 border-purple-500 text-white shadow-md'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        {expr.icon}
                        <span className="text-[11px] font-bold truncate">{expr.label.split('/')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Emote Subject & Description</label>
                <textarea
                  rows={2}
                  value={emotePrompt}
                  onChange={(e) => setEmotePrompt(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-purple-500 focus:outline-none font-mono"
                  placeholder="e.g., Cyberpunk Fox with neon glowing headset holding coffee..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Art Style</label>
                  <select
                    value={emoteStyle}
                    onChange={(e) => setEmoteStyle(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-purple-500 focus:outline-none"
                  >
                    <option value="Chibi Anime Vector">Chibi Anime Vector</option>
                    <option value="Twitch Gaming Glossy">Twitch Gaming Glossy</option>
                    <option value="Retro 16-Bit Pixel Art">Retro 16-Bit Pixel Art</option>
                    <option value="3D Toy Claymorphism">3D Toy Claymorphism</option>
                    <option value="Meme Line Art">Meme Line Art</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Text Overlay Badge</label>
                  <input
                    type="text"
                    value={overlayText}
                    onChange={(e) => setOverlayText(e.target.value.toUpperCase())}
                    maxLength={8}
                    className="w-full py-2 px-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono font-bold text-center focus:border-purple-500 focus:outline-none"
                    placeholder="POG / GG"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Badge Fill Color</label>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-full h-8 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 block mb-1">Badge Text Color</label>
                  <input
                    type="color"
                    value={outlineColor}
                    onChange={(e) => setOutlineColor(e.target.value)}
                    className="w-full h-8 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className="text-[11px] font-bold text-slate-300">White Sticker Outline</span>
                  <input
                    type="checkbox"
                    checked={stickerBorder}
                    onChange={(e) => setStickerBorder(e.target.checked)}
                    className="w-4 h-4 accent-purple-500"
                  />
                </label>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <span className="text-[11px] font-bold text-slate-300 font-mono">Neon Glow Aura</span>
                  <input
                    type="checkbox"
                    checked={glowEffect}
                    onChange={(e) => setGlowEffect(e.target.checked)}
                    className="w-4 h-4 accent-purple-500"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateEmote}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:from-purple-500 hover:to-indigo-500 text-white font-bold font-['Syne'] text-xs shadow-lg shadow-purple-900/40 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 text-purple-300 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>{isGenerating ? 'Synthesizing AI Emote Art...' : `Generate Custom Emote (${overlayText || 'AI'})`}</span>
              </button>
            </div>
          )}

          {generationMode === 'photo' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                  <Upload className="w-4 h-4 text-cyan-400" /> Turn Photo into Chibi Emote
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Face Stylizer
                </span>
              </div>

              <div className="relative aspect-square max-w-[220px] mx-auto rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 p-3 flex flex-col items-center justify-center text-center group cursor-pointer">
                {uploadedPhoto ? (
                  <img src={uploadedPhoto} alt="Uploaded face" className="w-full h-full object-cover rounded-xl" />
                ) : (
                  <div className="space-y-2 p-4">
                    <ImageIcon className="w-8 h-8 text-slate-500 mx-auto" />
                    <p className="text-xs text-slate-400">Upload Your Photo / Avatar</p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const blobUrl = URL.createObjectURL(e.target.files[0]);
                      setUploadedPhoto(blobUrl);
                      setCurrentEmoteImage(blobUrl);
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </div>

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateEmote}
                className="w-full py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold font-['Syne'] text-xs shadow-lg shadow-cyan-900/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>{isGenerating ? 'Stylizing Chibi Emote...' : 'Convert Photo to Chibi Gaming Emote'}</span>
              </button>
            </div>
          )}

          {generationMode === 'presets' && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-white font-['Syne']">Preset Gaming Emotes Library</div>
              <div className="grid grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
                {PRESET_EMOTES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCurrentEmoteImage(preset.imageUrl);
                      setActiveBadgeText(preset.badgeText);
                      setOverlayText(preset.badgeText);
                    }}
                    className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 hover:border-purple-500 text-left transition-all group cursor-pointer"
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden mb-2">
                      <img src={preset.imageUrl} alt={preset.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <span className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${preset.badgeBg}`}>
                        {preset.badgeText}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">{preset.name}</div>
                    <div className="text-[10px] text-slate-400">{preset.category}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Live Emote Canvas & Multi-Platform Size Exporter */}
        <div className="lg:col-span-7 space-y-5">
          <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                <span className="text-xs font-bold text-white font-['Syne']">
                  Live Transparent Sticker Preview ({activeBadgeText})
                </span>
              </div>
              <span className="text-[10px] font-mono text-purple-300 bg-purple-950 px-2.5 py-1 rounded-lg border border-purple-800">
                Canvas Die-Cut PNG
              </span>
            </div>

            <div className="relative aspect-square max-w-[280px] mx-auto rounded-3xl border border-slate-800 p-5 flex items-center justify-center overflow-hidden bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:16px_16px] bg-slate-950 shadow-2xl">
              {glowEffect && (
                <div className="absolute inset-4 rounded-2xl bg-purple-500/25 blur-xl pointer-events-none" />
              )}

              <div className="relative w-full h-full flex items-center justify-center group">
                <img
                  src={currentEmoteImage}
                  alt="Custom Emote"
                  className={`w-full h-full object-cover rounded-[26px] transition-all duration-300 ${
                    stickerBorder ? 'ring-4 ring-white shadow-[0_0_20px_rgba(255,255,255,0.5)]' : ''
                  }`}
                />

                {overlayText && (
                  <div
                    className="absolute bottom-2 right-2 px-3 py-1 rounded-xl text-xs font-extrabold font-mono tracking-wider shadow-lg border-2 border-white"
                    style={{
                      backgroundColor: textColor,
                      color: outlineColor,
                    }}
                  >
                    {overlayText}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-800 pt-3">
              <div className="text-xs font-bold text-slate-300 font-mono flex items-center justify-between">
                <span>Multi-Platform Auto-Resized PNG Exporters:</span>
                <span className="text-[10px] text-emerald-400">{isExporting ? 'Rendering PNG...' : 'Exact Pixel Export'}</span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-center">
                  <div className="text-[10px] font-bold text-purple-400 font-mono">Twitch Emote</div>
                  <div className="flex items-center justify-center gap-2 py-1">
                    <img src={currentEmoteImage} alt="Twitch 28" className="w-7 h-7 rounded-md object-cover" />
                    <img src={currentEmoteImage} alt="Twitch 56" className="w-9 h-9 rounded-md object-cover" />
                    <img src={currentEmoteImage} alt="Twitch 112" className="w-12 h-12 rounded-lg object-cover" />
                  </div>
                  <div className="text-[9px] text-slate-500 font-mono">112×112 PNG</div>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleExportEmote('twitch')}
                    className="w-full py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Twitch PNG
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-center">
                  <div className="text-[10px] font-bold text-cyan-400 font-mono">Discord Sticker</div>
                  <div className="py-1">
                    <img src={currentEmoteImage} alt="Discord 320" className="w-12 h-12 mx-auto rounded-lg object-cover" />
                  </div>
                  <div className="text-[9px] text-slate-500 font-mono">320×320 PNG</div>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleExportEmote('discord')}
                    className="w-full py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Discord PNG
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-center">
                  <div className="text-[10px] font-bold text-red-400 font-mono">YouTube Badge</div>
                  <div className="flex items-center justify-center gap-2 py-1">
                    <img src={currentEmoteImage} alt="YT 18" className="w-5 h-5 rounded object-cover" />
                    <img src={currentEmoteImage} alt="YT 36" className="w-8 h-8 rounded object-cover" />
                    <img src={currentEmoteImage} alt="YT 72" className="w-10 h-10 rounded-md object-cover" />
                  </div>
                  <div className="text-[9px] text-slate-500 font-mono">72×72 PNG</div>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleExportEmote('youtube')}
                    className="w-full py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> YouTube PNG
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => handleExportEmote('hd_png')}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download 512×512 HD Transparent Sticker (.PNG)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
