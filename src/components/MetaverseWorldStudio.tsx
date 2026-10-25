import React, { useState, useEffect, useRef } from 'react';
import {
  Globe2,
  Box,
  Compass,
  Download,
  Gamepad2,
  Film,
  Music,
  Hourglass,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Brain,
  BookOpen,
  Navigation,
} from 'lucide-react';
import { UserProfile, ActiveTab } from '../types.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';

interface MetaverseWorldStudioProps {
  user: UserProfile;
  setActiveTab?: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

interface SpatialExhibit {
  id: string;
  title: string;
  desc: string;
  targetTab: ActiveTab;
  xRatio: number;
  yRatio: number;
  color: string;
  icon: string;
  cta: string;
}

const SPATIAL_EXHIBITS: SpatialExhibit[] = [
  {
    id: 'film',
    title: 'Cinema Gallery',
    desc: 'Direct multi-scene 8K films, camera blocking, and screenplays.',
    targetTab: 'film_studio',
    xRatio: 0.18,
    yRatio: 0.24,
    color: '#6366f1',
    icon: '🎬',
    cta: 'Enter Film Studio',
  },
  {
    id: 'twin',
    title: 'Digital Twin AI',
    desc: 'Converse with your autonomous holographic clone with live lip-sync.',
    targetTab: 'digital_twin',
    xRatio: 0.5,
    yRatio: 0.18,
    color: '#06b6d4',
    icon: '🧬',
    cta: 'Launch Digital Twin',
  },
  {
    id: 'music',
    title: 'Audio Soundstage',
    desc: 'Compose multi-stem tracks, vocals, and vinyl DJ remixes.',
    targetTab: 'song_studio',
    xRatio: 0.82,
    yRatio: 0.24,
    color: '#ec4899',
    icon: '🎵',
    cta: 'Enter Music Studio',
  },
  {
    id: 'holo',
    title: '3D Holo-Sculpt',
    desc: 'Sculpt procedural 3D weapons, mechs, and export OBJ / GLTF.',
    targetTab: 'holo_sculpt_3d',
    xRatio: 0.16,
    yRatio: 0.52,
    color: '#38bdf8',
    icon: '🧊',
    cta: 'Open Holo-Sculpt 3D',
  },
  {
    id: 'neural',
    title: 'Neural Dream Dome',
    desc: 'Experience 432Hz/Theta subconscious nebula visuals and poetry.',
    targetTab: 'neural_cinema',
    xRatio: 0.84,
    yRatio: 0.52,
    color: '#a855f7',
    icon: '🧠',
    cta: 'Enter Neural Cinema',
  },
  {
    id: 'arcade',
    title: '8-Genre Game Arcade',
    desc: 'Play Space Shooter, Cyber Racing, Boss Arena, Runner & RPG.',
    targetTab: 'game_studio',
    xRatio: 0.2,
    yRatio: 0.8,
    color: '#eab308',
    icon: '🎮',
    cta: 'Launch Game Arcade',
  },
  {
    id: 'manga',
    title: 'Manga Story Alley',
    desc: 'Create multi-panel anime & comic strips with speech bubbles.',
    targetTab: 'manga_storyboard',
    xRatio: 0.5,
    yRatio: 0.84,
    color: '#f97316',
    icon: '📚',
    cta: 'Open Manga Studio',
  },
  {
    id: 'capsule',
    title: '200-Yr Vault',
    desc: 'Seal encrypted memories and media into long-term time capsules.',
    targetTab: 'time_capsule',
    xRatio: 0.8,
    yRatio: 0.8,
    color: '#10b981',
    icon: '⏳',
    cta: 'Open Time Capsule Vault',
  },
];

export const MetaverseWorldStudio: React.FC<MetaverseWorldStudioProps> = ({
  user,
  setActiveTab,
  onNotify,
}) => {
  const [activeExhibitId, setActiveExhibitId] = useState<string>('twin');
  const [coordsHud, setCoordsHud] = useState({ x: 320, y: 210 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const dpadRef = useRef<{ up: boolean; down: boolean; left: boolean; right: boolean }>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const playerRef = useRef<{
    x: number;
    y: number;
    angle: number;
    targetX: number | null;
    targetY: number | null;
    isPointerDragging: boolean;
  }>({
    x: 320,
    y: 210,
    angle: 0,
    targetX: null,
    targetY: null,
    isPointerDragging: false,
  });
  const activeExhibitRef = useRef<string>('twin');
  const frameCounterRef = useRef<number>(0);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysRef.current[e.key] = true;
      keysRef.current[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key] = false;
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Zero-thrash 60fps Spatial Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let time = 0;
    const loop = () => {
      time += 0.035;
      frameCounterRef.current += 1;
      const w = canvas.width;
      const h = canvas.height;
      const p = playerRef.current;
      const speed = 3.8;

      let dx = 0;
      let dy = 0;
      if (keysRef.current['ArrowUp'] || keysRef.current['KeyW'] || dpadRef.current.up) dy -= speed;
      if (keysRef.current['ArrowDown'] || keysRef.current['KeyS'] || dpadRef.current.down) dy += speed;
      if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA'] || dpadRef.current.left) dx -= speed;
      if (keysRef.current['ArrowRight'] || keysRef.current['KeyD'] || dpadRef.current.right) dx += speed;

      if (dx !== 0 || dy !== 0) {
        p.targetX = null;
        p.targetY = null;
        p.x = Math.max(42, Math.min(w - 42, p.x + dx));
        p.y = Math.max(42, Math.min(h - 42, p.y + dy));
        p.angle = Math.atan2(dy, dx);
      } else if (p.targetX !== null && p.targetY !== null) {
        const dist = Math.hypot(p.targetX - p.x, p.targetY - p.y);
        if (dist > 4) {
          const step = Math.min(speed * 1.15, dist);
          p.angle = Math.atan2(p.targetY - p.y, p.targetX - p.x);
          p.x = Math.max(42, Math.min(w - 42, p.x + Math.cos(p.angle) * step));
          p.y = Math.max(42, Math.min(h - 42, p.y + Math.sin(p.angle) * step));
        } else {
          p.targetX = null;
          p.targetY = null;
        }
      }

      if (frameCounterRef.current % 12 === 0) {
        setCoordsHud({ x: Math.round(p.x), y: Math.round(p.y) });
      }

      // Backdrop
      const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.7);
      bgGrad.addColorStop(0, '#0b1329');
      bgGrad.addColorStop(1, '#050811');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Perspective Cyber Grid Floor
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 32; x < w; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 28);
        ctx.lineTo(x, h - 28);
        ctx.stroke();
      }
      for (let y = 28; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(32, y);
        ctx.lineTo(w - 32, y);
        ctx.stroke();
      }

      // Outer Neon Perimeter Frame
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 24, w - 56, h - 48);

      // Center Floating Quantum Core
      const cx = w / 2;
      const cy = h / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, 48 + Math.sin(time * 1.5) * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowColor = '#06b6d4';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = '#22d3ee';
      ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const floatY = Math.sin(time * 1.4) * 6;
      ctx.moveTo(cx, cy - 30 + floatY);
      ctx.lineTo(cx + 22, cy + floatY);
      ctx.lineTo(cx, cy + 30 + floatY);
      ctx.lineTo(cx - 22, cy + floatY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Draw Exhibit Portals & Detect Proximity
      let nearestId: string | null = null;
      let nearestDist = Infinity;

      SPATIAL_EXHIBITS.forEach((ex) => {
        const exX = ex.xRatio * w;
        const exY = ex.yRatio * h;
        const dist = Math.hypot(p.x - exX, p.y - exY);
        const isCurrent = activeExhibitRef.current === ex.id;

        if (dist < 56 && dist < nearestDist) {
          nearestDist = dist;
          nearestId = ex.id;
        }

        // Light tether to center
        ctx.strokeStyle = `${ex.color}25`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(exX, exY);
        ctx.stroke();

        ctx.save();
        ctx.shadowColor = ex.color;
        ctx.shadowBlur = isCurrent ? 24 : 12;
        ctx.fillStyle = isCurrent ? `${ex.color}42` : `${ex.color}22`;
        ctx.beginPath();
        ctx.arc(exX, exY, isCurrent ? 34 : 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ex.color;
        ctx.lineWidth = isCurrent ? 2.8 : 1.8;
        ctx.stroke();

        ctx.font = '19px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ex.icon, exX, exY);

        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = isCurrent ? '#ffffff' : '#cbd5e1';
        ctx.fillText(ex.title, exX, exY + 42);
        ctx.restore();
      });

      if (nearestId && nearestId !== activeExhibitRef.current) {
        activeExhibitRef.current = nearestId;
        setActiveExhibitId(nearestId);
      }

      // Draw Tap-to-Walk Destination Ring
      if (p.targetX !== null && p.targetY !== null) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(p.targetX, p.targetY, 14 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Player Avatar with Directional Heading Cone
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-6, -9);
      ctx.lineTo(-6, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#67e8f9';
      ctx.textAlign = 'center';
      ctx.fillText(user?.name?.split(' ')[0] || 'CREATOR', p.x, p.y - 16);
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [user?.name]);

  // Direct Canvas Pointer Tap / Drag-to-Walk
  const updateTargetFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    playerRef.current.targetX = (e.clientX - rect.left) * scaleX;
    playerRef.current.targetY = (e.clientY - rect.top) * scaleY;
  };

  const teleportToExhibit = (ex: SpatialExhibit) => {
    const canvas = canvasRef.current;
    const w = canvas ? canvas.width : 640;
    const h = canvas ? canvas.height : 420;
    playerRef.current.targetX = ex.xRatio * w;
    playerRef.current.targetY = ex.yRatio * h;
    activeExhibitRef.current = ex.id;
    setActiveExhibitId(ex.id);
  };

  const currentExhibit =
    SPATIAL_EXHIBITS.find((e) => e.id === activeExhibitId) || SPATIAL_EXHIBITS[1];

  // Export Complete Interactive Standalone Metaverse World HTML
  const handleExportMetaverseHtml = () => {
    const exhibitsJson = JSON.stringify(
      SPATIAL_EXHIBITS.map(({ id, title, desc, xRatio, yRatio, color, icon }) => ({
        id,
        title,
        desc,
        xRatio,
        yRatio,
        color,
        icon,
      }))
    );
    const creatorLabel = (user?.name || 'Creator').replace(/"/g, '');
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <title>${creatorLabel} - 3D Spatial Metaverse World</title>
  <style>
    * { box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    body { background: #050811; color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 16px; }
    canvas { width: 100%; max-width: 680px; height: auto; border: 2px solid #06b6d4; border-radius: 20px; box-shadow: 0 0 35px rgba(6,182,212,0.28); touch-action: none; background: #060913; }
    .hud { margin-top: 12px; padding: 12px 18px; border-radius: 16px; background: #0f172a; border: 1px solid #1e293b; max-width: 680px; width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .dpad { display: grid; grid-template-columns: repeat(3, 48px); grid-template-rows: repeat(2, 48px); gap: 6px; margin-top: 12px; }
    .btn { background: #1e293b; color: #38bdf8; border: 1px solid #334155; border-radius: 12px; font-weight: 800; font-size: 16px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    .btn:active { background: #06b6d4; color: #020617; }
  </style>
</head>
<body>
  <canvas id="world" width="640" height="420"></canvas>
  <div class="hud">
    <div>
      <div id="exTitle" style="color:#22d3ee;font-weight:800;font-size:15px;">🧬 Digital Twin AI</div>
      <div id="exDesc" style="color:#94a3b8;font-size:12px;margin-top:2px;">Walk with WASD / Arrow Keys, Tap Canvas, or use the D-Pad below.</div>
    </div>
    <div style="font-family:monospace;font-size:11px;color:#67e8f9;">Creator: ${creatorLabel}</div>
  </div>
  <div class="dpad">
    <div></div><button class="btn" id="up">▲</button><div></div>
    <button class="btn" id="left">◀</button><button class="btn" id="down">▼</button><button class="btn" id="right">▶</button>
  </div>
  <script>
    const canvas = document.getElementById('world');
    const ctx = canvas.getContext('2d');
    const exhibits = ${exhibitsJson};
    const keys = {};
    const player = { x: 320, y: 210, targetX: null, targetY: null };
    window.addEventListener('keydown', e => { keys[e.code] = true; player.targetX = null; });
    window.addEventListener('keyup', e => { keys[e.code] = false; });
    ['up','down','left','right'].forEach(dir => {
      const el = document.getElementById(dir);
      const code = dir === 'up' ? 'ArrowUp' : dir === 'down' ? 'ArrowDown' : dir === 'left' ? 'ArrowLeft' : 'ArrowRight';
      el.addEventListener('pointerdown', e => { e.preventDefault(); keys[code] = true; player.targetX = null; });
      el.addEventListener('pointerup', () => keys[code] = false);
      el.addEventListener('pointerleave', () => keys[code] = false);
    });
    canvas.addEventListener('pointerdown', e => {
      const r = canvas.getBoundingClientRect();
      player.targetX = (e.clientX - r.left) * (canvas.width / r.width);
      player.targetY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    let t = 0;
    function loop() {
      t += 0.035;
      const w = canvas.width, h = canvas.height, s = 3.8;
      if (keys.ArrowUp || keys.KeyW) player.y -= s;
      if (keys.ArrowDown || keys.KeyS) player.y += s;
      if (keys.ArrowLeft || keys.KeyA) player.x -= s;
      if (keys.ArrowRight || keys.KeyD) player.x += s;
      if (player.targetX !== null) {
        const d = Math.hypot(player.targetX - player.x, player.targetY - player.y);
        if (d > 4) {
          const a = Math.atan2(player.targetY - player.y, player.targetX - player.x);
          player.x += Math.cos(a) * s; player.y += Math.sin(a) * s;
        } else player.targetX = null;
      }
      player.x = Math.max(40, Math.min(w - 40, player.x));
      player.y = Math.max(40, Math.min(h - 40, player.y));
      ctx.fillStyle = '#060913'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(6,182,212,0.14)';
      for (let x = 32; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, h - 24); ctx.stroke(); }
      for (let y = 24; y < h; y += 36) { ctx.beginPath(); ctx.moveTo(32, y); ctx.lineTo(w - 32, y); ctx.stroke(); }
      exhibits.forEach(ex => {
        const exX = ex.xRatio * w, exY = ex.yRatio * h;
        ctx.fillStyle = ex.color + '30'; ctx.strokeStyle = ex.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(exX, exY, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ex.icon, exX, exY);
        ctx.font = 'bold 10px monospace'; ctx.fillStyle = '#fff'; ctx.fillText(ex.title, exX, exY + 42);
        if (Math.hypot(player.x - exX, player.y - exY) < 52) {
          document.getElementById('exTitle').textContent = ex.icon + ' ' + ex.title;
          document.getElementById('exDesc').textContent = ex.desc;
        }
      });
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(player.x, player.y, 10, 0, Math.PI * 2); ctx.fill();
      requestAnimationFrame(loop);
    }
    loop();
  </script>
</body>
</html>`;

    safeDownloadMedia(html, `Metaverse_World_${Date.now()}.html`, {
      mimeType: 'text/html',
      onNotify,
    });
  };

  const bindDpad = (dir: 'up' | 'down' | 'left' | 'right') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      dpadRef.current[dir] = true;
      playerRef.current.targetX = null;
      playerRef.current.targetY = null;
    },
    onPointerUp: () => {
      dpadRef.current[dir] = false;
    },
    onPointerLeave: () => {
      dpadRef.current[dir] = false;
    },
    onPointerCancel: () => {
      dpadRef.current[dir] = false;
    },
  });

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* 1. Hero Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-cyan-950/70 via-slate-950 to-indigo-950/70 border border-cyan-500/40 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5 shadow-sm">
                <Globe2 className="w-3.5 h-3.5" />
                <span>3D Spatial Metaverse Exhibition Hub</span>
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[10px] font-mono font-bold">
                🕹️ WASD + Touch Tap + Virtual D-Pad
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white font-['Syne'] tracking-tight flex items-center gap-3">
              <span>🌐</span>
              <span>3D Metaverse Virtual Exhibition World</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Walk freely across your interactive spatial studio hub using keyboard, direct canvas touch/drag, or the virtual arcade D-Pad to enter any creative portal.
            </p>
          </div>

          <button
            onClick={handleExportMetaverseHtml}
            className="px-5 py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-950/50 cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Export Playable 3D World (.HTML)</span>
          </button>
        </div>
      </div>

      {/* 2. Walkable Canvas + Mobile D-Pad + Interactive Exhibit HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          <div className="relative rounded-3xl bg-slate-950 border border-slate-800 p-2 sm:p-3 overflow-hidden shadow-2xl flex flex-col items-center space-y-3">
            {/* Top HUD */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
              <div className="px-3 py-1 rounded-xl bg-slate-900/90 border border-slate-700 text-cyan-300 font-mono text-[11px] flex items-center gap-2">
                <Compass className="w-3.5 h-3.5" />
                <span>WASD / ARROWS • TAP OR DRAG CANVAS TO WALK</span>
              </div>
              <div className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-400">
                POS: {coordsHud.x}, {coordsHud.y}
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              onPointerDown={(e) => {
                playerRef.current.isPointerDragging = true;
                updateTargetFromPointer(e);
              }}
              onPointerMove={(e) => {
                if (playerRef.current.isPointerDragging) {
                  updateTargetFromPointer(e);
                }
              }}
              onPointerUp={() => {
                playerRef.current.isPointerDragging = false;
              }}
              onPointerLeave={() => {
                playerRef.current.isPointerDragging = false;
              }}
              className="w-full max-w-full h-auto aspect-[16/10] rounded-2xl bg-[#060913] border border-cyan-500/25 cursor-crosshair touch-none select-none"
            />

            {/* On-Screen Mobile & Desktop Virtual Thumb D-Pad + Portal Action */}
            <div className="w-full p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-4 select-none">
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <div />
                  <button
                    type="button"
                    aria-label="Walk Up"
                    {...bindDpad('up')}
                    className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-950 active:bg-cyan-500 active:text-slate-950 border border-slate-700 text-cyan-300 flex items-center justify-center shadow-md touch-none cursor-pointer"
                  >
                    <ArrowUp className="w-5 h-5" />
                  </button>
                  <div />
                  <button
                    type="button"
                    aria-label="Walk Left"
                    {...bindDpad('left')}
                    className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-950 active:bg-cyan-500 active:text-slate-950 border border-slate-700 text-cyan-300 flex items-center justify-center shadow-md touch-none cursor-pointer"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Walk Down"
                    {...bindDpad('down')}
                    className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-950 active:bg-cyan-500 active:text-slate-950 border border-slate-700 text-cyan-300 flex items-center justify-center shadow-md touch-none cursor-pointer"
                  >
                    <ArrowDown className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Walk Right"
                    {...bindDpad('right')}
                    className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-950 active:bg-cyan-500 active:text-slate-950 border border-slate-700 text-cyan-300 flex items-center justify-center shadow-md touch-none cursor-pointer"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-400 font-mono hidden sm:block pl-2">
                  <div className="text-cyan-300 font-bold">Dual Touch Controls</div>
                  <div>Hold D-Pad or tap anywhere on map</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab(currentExhibit.targetTab)}
                className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
              >
                <span>{currentExhibit.icon}</span>
                <span>{currentExhibit.cta}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Exhibit Detail & Quick Teleport Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Box className="w-4 h-4 text-cyan-400" />
              <span>Active Spatial Portal</span>
            </h3>

            <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/30 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{currentExhibit.icon}</span>
                <div>
                  <div className="text-sm font-black text-white">{currentExhibit.title}</div>
                  <div className="text-[10px] font-mono text-cyan-400">PROXIMITY LINKED</div>
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{currentExhibit.desc}</p>
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab(currentExhibit.targetTab)}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition-all cursor-pointer"
              >
                {currentExhibit.cta}
              </button>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-mono font-bold text-slate-400 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-indigo-400" />
                <span>Quick Auto-Walk Teleport Stations:</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SPATIAL_EXHIBITS.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => teleportToExhibit(ex)}
                    className={`p-2 rounded-xl border text-left text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeExhibitId === ex.id
                        ? 'bg-cyan-950/70 border-cyan-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <span>{ex.icon}</span>
                    <span className="truncate">{ex.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
