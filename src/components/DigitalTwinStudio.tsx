import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Volume2,
  Download,
  Brain,
  Send,
  Palette,
  Radio,
  Sliders,
} from 'lucide-react';
import { UserProfile, ActiveTab } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';
import { sendChatMessage, triggerVoiceSynth } from '../lib/api.ts';

interface DigitalTwinStudioProps {
  user: UserProfile;
  setActiveTab?: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

export interface TwinConfig {
  id: string;
  name: string;
  archetype: 'visionary' | 'cyber_influencer' | 'bollywood_star' | 'philosopher' | 'anime_hero';
  gender: 'male' | 'female' | 'nonbinary';
  hologramColor: string;
  voicePitch: number;
  voiceSpeed: number;
  expressiveness: number;
  knowledgeBase: string;
  quote: string;
}

export const DigitalTwinStudio: React.FC<DigitalTwinStudioProps> = ({
  user,
  onNotify,
}) => {
  const [twinConfig, setTwinConfig] = useState<TwinConfig>({
    id: 'twin_' + Date.now(),
    name: user.name ? `${user.name} Digital Twin` : 'Creator Digital Twin',
    archetype: 'visionary',
    gender: 'male',
    hologramColor: '#06b6d4',
    voicePitch: 1.0,
    voiceSpeed: 1.0,
    expressiveness: 80,
    knowledgeBase:
      'Creative film directing, game design, 3D WebGL worlds, music production, and futuristic digital art.',
    quote: 'Ideas are immortal. Even 200 years from now, our creativity will live forever.',
  });

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'twin'; text: string; time: string }>>([
    {
      sender: 'twin',
      text: `Namaste! I am ${user.name ? `${user.name}'s` : 'your'} AI Digital Twin. Ask me anything, customize my persona memory below, or test my real-time holographic voice lip-sync!`,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [userChatInput, setUserChatInput] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);

  // Holographic Canvas Animation Loop (Facial Motion & Lip-Sync)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = 0;
    const render = () => {
      time += 0.04;
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = '#060a12';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = `${twinConfig.hologramColor}15`;
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(w / 2, h / 2 + 30);
      ctx.strokeStyle = `${twinConfig.hologramColor}45`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 110, 140, 35, time * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const headX = w / 2;
      const headY = h / 2 - 20 + Math.sin(time) * 4;

      ctx.save();
      ctx.shadowColor = twinConfig.hologramColor;
      ctx.shadowBlur = 25;

      ctx.fillStyle = `${twinConfig.hologramColor}30`;
      ctx.beginPath();
      ctx.ellipse(headX, headY, 65, 80, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = twinConfig.hologramColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(headX - 60, headY - 30);
      ctx.quadraticCurveTo(headX, headY - 110, headX + 60, headY - 30);
      ctx.stroke();

      const isBlink = Math.sin(time * 1.5) > 0.95;
      ctx.fillStyle = '#ffffff';
      if (!isBlink) {
        ctx.beginPath();
        ctx.arc(headX - 22, headY - 10, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(headX + 22, headY - 10, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(headX - 28, headY - 10, 12, 2);
        ctx.fillRect(headX + 16, headY - 10, 12, 2);
      }

      const mouthOpen = isSpeaking ? Math.abs(Math.sin(time * 9)) * 15 + 2 : 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(headX, headY + 35, 16, mouthOpen, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `${twinConfig.hologramColor}80`;
      ctx.beginPath();
      ctx.moveTo(headX - 40, headY + 20);
      ctx.lineTo(headX - 20, headY + 60);
      ctx.moveTo(headX + 40, headY + 20);
      ctx.lineTo(headX + 20, headY + 60);
      ctx.stroke();

      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [twinConfig, isSpeaking]);

  // Dual-Engine Speech Synthesis: Web Speech API + Server WAV Fallback for Mobile WebViews
  const playServerVoiceFallback = async (text: string) => {
    try {
      setIsSpeaking(true);
      const res = await triggerVoiceSynth(text.slice(0, 260), twinConfig.gender === 'female' ? 'Kore' : 'Puck');
      if (res?.audioUrl) {
        if (fallbackAudioRef.current) {
          fallbackAudioRef.current.pause();
        }
        const audio = new Audio(res.audioUrl);
        fallbackAudioRef.current = audio;
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => setIsSpeaking(false);
        await audio.play();
        return;
      }
    } catch {}
    setTimeout(() => setIsSpeaking(false), Math.min(4000, Math.max(1500, text.length * 45)));
  };

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const voices = window.speechSynthesis.getVoices();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.pitch = twinConfig.voicePitch;
        utterance.rate = twinConfig.voiceSpeed;
        let started = false;

        utterance.onstart = () => {
          started = true;
          setIsSpeaking(true);
        };
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => {
          if (!started) playServerVoiceFallback(text);
          else setIsSpeaking(false);
        };

        window.speechSynthesis.speak(utterance);
        // Mobile WebView safety: if Web Speech doesn't start within 500ms, use WAV synth
        setTimeout(() => {
          if (!started && voices.length === 0) {
            playServerVoiceFallback(text);
          }
        }, 500);
        return;
      } catch {}
    }
    playServerVoiceFallback(text);
  };

  // Interactive AI Twin Chat via Backend Gemini Route
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userChatInput.trim() || isThinking) return;

    const userMsg = userChatInput.trim();
    const userTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [...prev, { sender: 'user', text: userMsg, time: userTime }]);
    setUserChatInput('');
    setIsThinking(true);

    try {
      let reply = '';
      try {
        const aiRes = await sendChatMessage(
          `You are "${twinConfig.name}", an AI Digital Twin hologram with archetype "${twinConfig.archetype}". Your personal knowledge base is: "${twinConfig.knowledgeBase}". Your signature quote is: "${twinConfig.quote}". Reply in first person in 2-3 concise, charismatic sentences (match the user's language, Hindi/Hinglish or English) to: "${userMsg}"`
        );
        if (aiRes?.text) reply = aiRes.text.trim();
      } catch {}

      if (!reply) {
        reply = `Main ${twinConfig.name} hoon (${twinConfig.archetype}). Meri core memory "${twinConfig.knowledgeBase}" ke hisaab se: "${twinConfig.quote}" — chalo is idea ko turant studio mein build karte hain!`;
      }

      const twinTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setChatMessages((prev) => [...prev, { sender: 'twin', text: reply, time: twinTime }]);
      speakText(reply);
    } finally {
      setIsThinking(false);
    }
  };

  // Export Standalone Animated Hologram HTML (with Complete Avatar Canvas Loop!)
  const handleExportHologramHtml = () => {
    const safeName = twinConfig.name.replace(/"/g, '&quot;');
    const safeQuote = twinConfig.quote.replace(/"/g, '\\"');
    const color = twinConfig.hologramColor;
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeName} - 3D AI Digital Twin</title>
  <style>
    body { background: #060a12; color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    #hologram { border: 2px solid ${color}; border-radius: 24px; box-shadow: 0 0 40px ${color}50; max-width: 100%; height: auto; }
    h1 { color: ${color}; margin: 16px 0 6px; font-size: 22px; }
    p { color: #cbd5e1; font-size: 14px; max-width: 460px; text-align: center; font-style: italic; }
    button { margin-top: 12px; padding: 12px 24px; border-radius: 14px; background: ${color}; color: #020617; font-weight: 800; border: none; cursor: pointer; }
  </style>
</head>
<body>
  <canvas id="hologram" width="380" height="360"></canvas>
  <h1>${safeName}</h1>
  <p>"${twinConfig.quote.replace(/</g, '&lt;')}"</p>
  <button onclick="speak()">🎙️ Speak Twin Manifesto</button>
  <script>
    const canvas = document.getElementById('hologram');
    const ctx = canvas.getContext('2d');
    let speaking = false, time = 0;
    function render() {
      time += 0.04;
      const w = canvas.width, h = canvas.height;
      ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '${color}22';
      for (let y = 0; y < h; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      const hx = w / 2, hy = h / 2 - 16 + Math.sin(time) * 4;
      ctx.save();
      ctx.shadowColor = '${color}'; ctx.shadowBlur = 24;
      ctx.fillStyle = '${color}33'; ctx.strokeStyle = '${color}'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(hx, hy, 64, 78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      if (Math.sin(time * 1.5) <= 0.95) {
        ctx.beginPath(); ctx.arc(hx - 22, hy - 10, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hx + 22, hy - 10, 6, 0, Math.PI * 2); ctx.fill();
      }
      const mouth = speaking ? Math.abs(Math.sin(time * 9)) * 14 + 2 : 2;
      ctx.beginPath(); ctx.ellipse(hx, hy + 34, 16, mouth, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      requestAnimationFrame(render);
    }
    render();
    function speak() {
      speaking = true;
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance("${safeQuote}");
        u.onend = () => { speaking = false; };
        u.onerror = () => { speaking = false; };
        window.speechSynthesis.speak(u);
      } else {
        setTimeout(() => { speaking = false; }, 3000);
      }
    }
  </script>
</body>
</html>`;

    safeDownloadMedia(
      html,
      `${twinConfig.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_digital_twin.html`,
      {
        mimeType: 'text/html',
        onNotify,
      }
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* 1. Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-cyan-950/70 via-slate-950 to-indigo-950/70 border border-cyan-500/40 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold flex items-center gap-1.5 shadow-sm">
                <Bot className="w-3.5 h-3.5" />
                <span>AI Digital Twin & Virtual Human Hologram</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-mono font-bold">
                🎙️ Web Speech + AI WAV Voice Fallback
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-['Syne'] tracking-tight flex items-center gap-3">
              <span>🧬</span>
              <span>AI Digital Twin & Virtual Human Hologram Studio</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Customize your autonomous AI Digital Twin&apos;s identity, memory matrix, and hologram laser hue, chat live in Hindi or English, and export a standalone speaking hologram.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => speakText(twinConfig.quote)}
              className="px-5 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-cyan-950/50 transition-all cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Speak Twin Manifesto</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Interactive Hologram Viewport + Persona Editor + Twin Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-3xl bg-slate-950 border border-slate-800 shadow-2xl relative overflow-hidden flex flex-col items-center">
            <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-xl bg-slate-900/90 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-bold flex items-center gap-1.5">
                <Radio className={`w-3 h-3 text-cyan-400 ${isSpeaking ? 'animate-pulse' : ''}`} />
                <span>{isSpeaking ? 'SPEAKING (LIP-SYNC LIVE)' : 'STANDBY NEURAL MATRIX'}</span>
              </span>
            </div>

            <canvas
              ref={canvasRef}
              width={380}
              height={360}
              className="w-full max-w-full h-auto aspect-square rounded-2xl bg-[#060a12] border border-cyan-500/30 shadow-inner"
            />

            <div className="mt-4 text-center space-y-1">
              <h3 className="text-base font-bold text-white font-['Syne']">{twinConfig.name}</h3>
              <p className="text-xs text-slate-400 italic font-serif">&quot;{twinConfig.quote}&quot;</p>
            </div>
          </div>

          {/* Persona & Hologram Customizer */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Twin Identity & Memory Config</span>
              </h4>
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-cyan-400" />
                {['#06b6d4', '#ec4899', '#8b5cf6', '#22c55e', '#f59e0b', '#38bdf8'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTwinConfig({ ...twinConfig, hologramColor: c })}
                    style={{ backgroundColor: c }}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      twinConfig.hologramColor === c ? 'scale-125 ring-2 ring-white' : 'opacity-70'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={twinConfig.name}
                onChange={(e) => setTwinConfig({ ...twinConfig, name: e.target.value })}
                placeholder="Twin Name"
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <select
                value={twinConfig.archetype}
                onChange={(e) => setTwinConfig({ ...twinConfig, archetype: e.target.value as TwinConfig['archetype'] })}
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              >
                <option value="visionary">Visionary Architect</option>
                <option value="cyber_influencer">Cyber Creator</option>
                <option value="bollywood_star">Cinema Superstar</option>
                <option value="philosopher">Sage Philosopher</option>
                <option value="anime_hero">Shonen Protagonist</option>
              </select>
            </div>

            <input
              type="text"
              value={twinConfig.quote}
              onChange={(e) => setTwinConfig({ ...twinConfig, quote: e.target.value })}
              placeholder="Signature Manifesto Quote..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-cyan-200"
            />

            <textarea
              rows={2}
              value={twinConfig.knowledgeBase}
              onChange={(e) => setTwinConfig({ ...twinConfig, knowledgeBase: e.target.value })}
              placeholder="Personal memories, skills, and bio..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 resize-none"
            />
          </div>
        </div>

        {/* Right: Live Interactive Twin Chat */}
        <div className="lg:col-span-7 flex flex-col justify-between p-6 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Live AI Digital Twin Dialogue</h3>
                <div className="text-[11px] text-slate-400">Grounded in your custom persona & neural memory</div>
              </div>
            </div>
            <button
              onClick={handleExportHologramHtml}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Speaking Avatar (.HTML)</span>
            </button>
          </div>

          <div className="flex-1 space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {chatMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white'
                      : 'bg-slate-950 border border-slate-800 text-slate-200'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[9px] font-mono text-slate-500 mt-1 px-1">{msg.time}</span>
              </div>
            ))}
            {isThinking && (
              <div className="text-xs font-mono text-cyan-400 animate-pulse px-2">
                {twinConfig.name} is synthesizing response...
              </div>
            )}
          </div>

          <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-2 border-t border-slate-800">
            <input
              type="text"
              value={userChatInput}
              onChange={(e) => setUserChatInput(e.target.value)}
              placeholder="Ask your Digital Twin anything in Hindi or English..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400 shadow-inner"
            />
            <button
              type="submit"
              disabled={isThinking}
              className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
