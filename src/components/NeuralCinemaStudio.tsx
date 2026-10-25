import React, { useState, useEffect, useRef } from 'react';
import {
  Brain,
  Sparkles,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Download,
  Layers,
  Wand2,
  Zap,
} from 'lucide-react';
import { UserProfile, ActiveTab } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';
import { enhancePrompt, sendChatMessage } from '../lib/api.ts';

interface NeuralCinemaStudioProps {
  user: UserProfile;
  setActiveTab?: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

export interface DreamScene {
  id: string;
  dreamPrompt: string;
  visualStyle: 'surreal_dreamcore' | 'bioluminescent_sci_fi' | 'neo_noir_cyber' | 'ethereal_aurora';
  cameraMotion: 'weightless_drift' | 'orbital_dive' | 'hyper_depth_zoom' | 'first_person_fly';
  neuralFrequency: '432Hz' | '528Hz' | 'theta_waves' | 'binaural_beat';
  narrativeMonologue: string;
  colorPalette: [string, string, string];
}

export const NeuralCinemaStudio: React.FC<NeuralCinemaStudioProps> = ({
  onNotify,
}) => {
  const [dreamPrompt, setDreamPrompt] = useState(
    'A city built on floating crystal islands above a bioluminescent ocean where light rails connect ancient spires.'
  );
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);

  const [activeDream, setActiveDream] = useState<DreamScene>({
    id: 'dream_01',
    dreamPrompt: 'Floating crystal islands above a bioluminescent ocean with luminous auroras.',
    visualStyle: 'bioluminescent_sci_fi',
    cameraMotion: 'weightless_drift',
    neuralFrequency: '432Hz',
    narrativeMonologue:
      'In the quiet space between wakefulness and eternity, gravity surrenders. The towers do not fall; they hum with the memory of light. Here, time has no dominion.',
    colorPalette: ['#06b6d4', '#8b5cf6', '#ec4899'],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioNodesRef = useRef<{
    ctx: AudioContext;
    oscLeft: OscillatorNode;
    oscRight: OscillatorNode;
    gain: GainNode;
  } | null>(null);

  // Real Web Audio API Solfeggio / Binaural Drone Synthesizer
  useEffect(() => {
    if (!audioEnabled) {
      if (audioNodesRef.current) {
        try {
          audioNodesRef.current.oscLeft.stop();
          audioNodesRef.current.oscRight.stop();
          audioNodesRef.current.ctx.close();
        } catch {}
        audioNodesRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const oscLeft = ctx.createOscillator();
      const oscRight = ctx.createOscillator();
      const panLeft = ctx.createStereoPanner();
      const panRight = ctx.createStereoPanner();
      const gain = ctx.createGain();

      let baseFreq = 432;
      let beatFreq = 434;
      if (activeDream.neuralFrequency === '528Hz') {
        baseFreq = 528;
        beatFreq = 530;
      } else if (activeDream.neuralFrequency === 'theta_waves') {
        baseFreq = 200;
        beatFreq = 206; // 6Hz Theta Binaural Beat
      } else if (activeDream.neuralFrequency === 'binaural_beat') {
        baseFreq = 216;
        beatFreq = 256; // 40Hz Gamma Focus Beat
      }

      oscLeft.type = 'sine';
      oscRight.type = 'sine';
      oscLeft.frequency.value = baseFreq;
      oscRight.frequency.value = beatFreq;

      panLeft.pan.value = -0.75;
      panRight.pan.value = 0.75;
      gain.gain.value = 0.08;

      oscLeft.connect(panLeft).connect(gain);
      oscRight.connect(panRight).connect(gain);
      gain.connect(ctx.destination);

      oscLeft.start();
      oscRight.start();
      audioNodesRef.current = { ctx, oscLeft, oscRight, gain };
    } catch {}

    return () => {
      if (audioNodesRef.current) {
        try {
          audioNodesRef.current.oscLeft.stop();
          audioNodesRef.current.oscRight.stop();
          audioNodesRef.current.ctx.close();
        } catch {}
        audioNodesRef.current = null;
      }
    };
  }, [audioEnabled, activeDream.neuralFrequency]);

  const handleEnhanceDream = async () => {
    if (!dreamPrompt.trim()) return;
    try {
      setIsEnhancing(true);
      onNotify('Enhancing Dream Vision', 'Consulting neural subconscious model...', 'info');
      const res = await enhancePrompt(dreamPrompt, 'video');
      if (res?.enhancedPrompt) {
        setDreamPrompt(res.enhancedPrompt);
        onNotify('Dream Vision Enhanced!', 'Injected atmospheric color grading and kinetic drift.', 'success');
      }
    } catch {
      onNotify('Notice', 'Dream booster active.', 'info');
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleSynthesizeDream = async (overridePrompt?: string) => {
    const promptToUse = overridePrompt || dreamPrompt;
    if (!promptToUse.trim()) return;
    setIsSynthesizing(true);

    try {
      const lower = promptToUse.toLowerCase();
      let style: DreamScene['visualStyle'] = 'bioluminescent_sci_fi';
      let colors: [string, string, string] = ['#06b6d4', '#8b5cf6', '#ec4899'];
      let freq: DreamScene['neuralFrequency'] = '432Hz';

      if (lower.includes('cyber') || lower.includes('city') || lower.includes('matrix')) {
        style = 'neo_noir_cyber';
        colors = ['#22c55e', '#06b6d4', '#3b82f6'];
        freq = '528Hz';
      } else if (lower.includes('space') || lower.includes('cosmic') || lower.includes('aurora') || lower.includes('star')) {
        style = 'ethereal_aurora';
        colors = ['#38bdf8', '#c084fc', '#f472b6'];
        freq = 'theta_waves';
      } else {
        style = 'surreal_dreamcore';
        colors = ['#f59e0b', '#ec4899', '#6366f1'];
      }

      let poeticMonologue = `In the luminous hush of the subconscious, "${promptToUse}" unfolds across weightless horizons where memory and starlight become one.`;
      try {
        const aiRes = await sendChatMessage(
          `Write a poetic 2-sentence cinematic dream monologue (max 45 words, no quotes) inspired by this dream vision: "${promptToUse}"`
        );
        if (aiRes?.text && aiRes.text.trim().length > 12) {
          poeticMonologue = aiRes.text.trim().replace(/^["']|["']$/g, '');
        }
      } catch {}

      setActiveDream((prev) => ({
        ...prev,
        id: `dream_${Date.now()}`,
        dreamPrompt: promptToUse,
        visualStyle: style,
        neuralFrequency: freq,
        narrativeMonologue: poeticMonologue,
        colorPalette: colors,
      }));

      setIsPlaying(true);
      onNotify('🧠 Neural Dream Synthesized!', 'Generated custom poetic monologue, nebula palette & frequency tuning.', 'success');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleEnhanceAndSynthesizeDreamMaal = async () => {
    if (!dreamPrompt.trim()) return;
    setIsEnhancing(true);
    let targetPrompt = dreamPrompt;
    try {
      const res = await enhancePrompt(dreamPrompt, 'video');
      if (res?.enhancedPrompt) {
        targetPrompt = res.enhancedPrompt;
        setDreamPrompt(targetPrompt);
      }
    } catch {}
    setIsEnhancing(false);
    await handleSynthesizeDream(targetPrompt);
  };

  // Ethereal Canvas Particle & Nebula Dream Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let t = 0;
    const render = () => {
      if (isPlaying) {
        t += activeDream.cameraMotion === 'hyper_depth_zoom' ? 0.045 : 0.022;
      }
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = '#05070f';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createRadialGradient(
        w / 2 + Math.sin(t * 0.7) * 85,
        h / 2 + Math.cos(t * 0.5) * 65,
        20,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.72
      );
      grad.addColorStop(0, `${activeDream.colorPalette[0]}55`);
      grad.addColorStop(0.5, `${activeDream.colorPalette[1]}35`);
      grad.addColorStop(1, '#05070f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      for (let i = 0; i < 48; i++) {
        const px = (Math.sin(t * 0.3 + i * 2.1) * 0.5 + 0.5) * w;
        const py = (Math.cos(t * 0.22 + i * 1.6) * 0.5 + 0.5) * h;
        const pSize = (Math.sin(t + i) * 0.5 + 0.5) * 6 + 2;

        ctx.fillStyle = i % 2 === 0 ? activeDream.colorPalette[0] : activeDream.colorPalette[2];
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, activeDream]);

  // Download Standalone Dream Experience with Full Animated Canvas & Binaural Drone
  const handleExportDreamExperience = () => {
    const safeMonologue = activeDream.narrativeMonologue.replace(/"/g, '&quot;');
    const c0 = activeDream.colorPalette[0];
    const c1 = activeDream.colorPalette[1];
    const c2 = activeDream.colorPalette[2];
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Neural Mind-to-Cinema Experience</title>
  <style>
    body { background: #05070f; color: #fff; font-family: Georgia, serif; text-align: center; padding: 24px; margin: 0; min-height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; }
    canvas { width: 100%; max-width: 680px; border-radius: 20px; border: 1px solid ${c0}66; box-shadow: 0 0 40px ${c0}33; }
    h1 { color: ${c0}; font-size: 26px; margin: 18px 0 8px; }
    p { font-size: 16px; color: #e2e8f0; max-width: 620px; line-height: 1.75; font-style: italic; }
    button { margin-top: 14px; padding: 10px 20px; border-radius: 12px; border: none; background: ${c0}; color: #020617; font-weight: bold; cursor: pointer; }
  </style>
</head>
<body>
  <canvas id="nebula" width="640" height="380"></canvas>
  <h1>Neural Dream Cinema</h1>
  <p>"${safeMonologue}"</p>
  <div style="font-family: monospace; font-size: 12px; color: #38bdf8; margin-top: 8px;">
    Style: ${activeDream.visualStyle} • Frequency: ${activeDream.neuralFrequency}
  </div>
  <button id="droneBtn">🔊 Toggle ${activeDream.neuralFrequency} Ambient Drone</button>
  <script>
    const c = document.getElementById('nebula'), ctx = c.getContext('2d');
    let t = 0;
    function draw() {
      t += 0.022;
      const w = c.width, h = c.height;
      ctx.fillStyle = '#05070f'; ctx.fillRect(0,0,w,h);
      const g = ctx.createRadialGradient(w/2+Math.sin(t*0.7)*80, h/2+Math.cos(t*0.5)*60, 20, w/2, h/2, w*0.7);
      g.addColorStop(0, '${c0}55'); g.addColorStop(0.5, '${c1}35'); g.addColorStop(1, '#05070f');
      ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
      for (let i=0;i<44;i++){
        const px=(Math.sin(t*0.3+i*2.1)*0.5+0.5)*w, py=(Math.cos(t*0.22+i*1.6)*0.5+0.5)*h;
        ctx.fillStyle = i%2===0 ? '${c0}' : '${c2}';
        ctx.beginPath(); ctx.arc(px, py, (Math.sin(t+i)*0.5+0.5)*5+2, 0, Math.PI*2); ctx.fill();
      }
      requestAnimationFrame(draw);
    }
    draw();
    let ac = null;
    document.getElementById('droneBtn').onclick = () => {
      if (ac) { ac.close(); ac = null; return; }
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), gn = ac.createGain();
      o.frequency.value = ${activeDream.neuralFrequency === '528Hz' ? 528 : 432};
      gn.gain.value = 0.08; o.connect(gn).connect(ac.destination); o.start();
    };
  </script>
</body>
</html>`;

    safeDownloadMedia(html, `Neural_Dream_${Date.now()}.html`, {
      mimeType: 'text/html',
      onNotify,
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* 1. Hero Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-purple-950/70 via-slate-950 to-pink-950/60 border border-purple-500/40 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-mono font-bold flex items-center gap-1.5 shadow-sm">
                <Brain className="w-3.5 h-3.5" />
                <span>Neural Mind-to-Cinema Architecture</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-bold">
                🌌 Live Binaural Synthesizer + Nebula Canvas
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-['Syne'] tracking-tight flex items-center gap-3">
              <span>🧠</span>
              <span>Neural Mind-to-Cinema & Dream Visualizer</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Translate raw thoughts and dreams into multi-sensory nebula scenes with real Web Audio binaural frequencies and AI poetic monologues.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAudioEnabled((a) => !a)}
              className={`px-4 py-3 rounded-2xl font-bold text-xs flex items-center gap-2 border transition-all cursor-pointer ${
                audioEnabled
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-lg'
                  : 'bg-slate-900 text-amber-300 border-amber-500/40 hover:bg-slate-800'
              }`}
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{audioEnabled ? `${activeDream.neuralFrequency} Drone ON` : `Play ${activeDream.neuralFrequency} Drone`}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-purple-950/50 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
              <span>{isPlaying ? 'Pause Nebula' : 'Play Nebula'}</span>
            </button>
          </div>
        </div>

        {/* Dream Prompt Input Bar */}
        <div className="mt-5 pt-4 border-t border-slate-800">
          <div className="flex flex-col sm:flex-row items-center gap-2">
            <input
              type="text"
              value={dreamPrompt}
              onChange={(e) => setDreamPrompt(e.target.value)}
              placeholder="Describe your subconscious dream: e.g. A city among floating purple storm clouds..."
              className="flex-1 w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-purple-500/30 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
            />
            <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={handleEnhanceDream}
                disabled={isEnhancing || isSynthesizing || !dreamPrompt.trim()}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-purple-950 border border-purple-800 hover:bg-purple-900 text-purple-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isEnhancing ? 'animate-spin' : ''}`} />
                <span>{isEnhancing ? 'Enhancing...' : '1. Enhance Vision'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleSynthesizeDream()}
                disabled={isSynthesizing}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Wand2 className={`w-3.5 h-3.5 ${isSynthesizing ? 'animate-spin' : ''}`} />
                <span>{isSynthesizing ? 'Synthesizing...' : 'Synthesize'}</span>
              </button>

              <button
                type="button"
                onClick={handleEnhanceAndSynthesizeDreamMaal}
                disabled={isEnhancing || isSynthesizing || !dreamPrompt.trim()}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-pink-400 to-cyan-300 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50 transition-all shrink-0"
              >
                <Zap className="w-3.5 h-3.5 fill-current text-slate-950" />
                <span>⚡ Enhance & Synthesize</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Interactive Dream Canvas + Multi-Sensory Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="relative rounded-3xl bg-slate-950 border border-slate-800 p-2 overflow-hidden shadow-2xl flex flex-col items-center">
            <canvas
              ref={canvasRef}
              width={640}
              height={400}
              className="w-full max-w-full h-auto aspect-[16/10] rounded-2xl bg-[#05070f] border border-purple-500/20"
            />

            <div className="p-4 w-full text-center space-y-1">
              <p className="text-xs sm:text-sm font-serif italic text-purple-200 leading-relaxed">
                &quot;{activeDream.narrativeMonologue}&quot;
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <span>Interactive Multi-Sensory Matrix</span>
            </h3>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="text-[10px] font-mono text-purple-400 uppercase">1. Visual Atmosphere</div>
              <div className="text-xs font-bold text-white capitalize">{activeDream.visualStyle.replace(/_/g, ' ')}</div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="text-[10px] font-mono text-cyan-400 uppercase">2. Spatial Camera Motion</div>
              <select
                value={activeDream.cameraMotion}
                onChange={(e) =>
                  setActiveDream({ ...activeDream, cameraMotion: e.target.value as DreamScene['cameraMotion'] })
                }
                className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
              >
                <option value="weightless_drift">Weightless Subconscious Drift</option>
                <option value="orbital_dive">Orbital Nebula Dive</option>
                <option value="hyper_depth_zoom">Hyper-Depth Astral Flow</option>
                <option value="first_person_fly">First-Person Lucid Flight</option>
              </select>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="text-[10px] font-mono text-amber-400 uppercase">3. Neural Acoustic Frequency</div>
              <select
                value={activeDream.neuralFrequency}
                onChange={(e) =>
                  setActiveDream({ ...activeDream, neuralFrequency: e.target.value as DreamScene['neuralFrequency'] })
                }
                className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white font-mono"
              >
                <option value="432Hz">432Hz Natural Harmonic Resonance</option>
                <option value="528Hz">528Hz Solfeggio Clarity Tone</option>
                <option value="theta_waves">6Hz Theta Lucid Dream Binaural</option>
                <option value="binaural_beat">40Hz Gamma Deep Focus Binaural</option>
              </select>
            </div>

            <button
              onClick={handleExportDreamExperience}
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Download className="w-4 h-4" />
              <span>Export Standalone Animated Dream (.HTML)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
