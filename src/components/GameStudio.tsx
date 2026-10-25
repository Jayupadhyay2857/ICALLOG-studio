import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Gamepad2,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Download,
  Sliders,
  Volume2,
  VolumeX,
  Palette,
  Video,
  Trophy,
  Zap,
  Shield,
  Heart,
  RefreshCw,
  Code,
  Save,
  Smartphone,
  FolderKanban,
  Wand2,
  Music,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Upload,
} from 'lucide-react';
import { UserProfile, ActiveTab, ProjectItem } from '../types.ts';
import { safeDownloadMedia, generateSyntheticWavBlob } from '../lib/downloadHelper.ts';
import { sendChatMessage, enhancePrompt } from '../lib/api.ts';

interface GameStudioProps {
  user: UserProfile;
  tokenBalance?: number;
  setActiveTab?: (tab: ActiveTab) => void;
  openPaymentModal?: () => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error' | 'admin') => void;
}

export type GameGenre =
  | 'space_shooter'
  | 'neon_runner'
  | 'brick_breaker'
  | 'cyber_snake'
  | 'dungeon_hero'
  | 'memory_matrix'
  | 'cyber_racing'
  | 'boss_arena';

export interface GameConfig {
  id: string;
  title: string;
  genre: GameGenre;
  theme: 'cyberpunk' | 'retro8bit' | 'synthwave' | 'matrix' | 'darkfantasy';
  playerSpeed: number;
  gravity: number;
  bulletSpeed: number;
  enemySpawnRate: number;
  maxLives: number;
  difficulty: 'casual' | 'arcade' | 'nightmare' | 'godmode';
  soundEnabled: boolean;
  bgmEnabled: boolean;
  useCustomSprite: boolean;
  scoreMultiplier: number;
  customColor: string;
}

const GENRE_META: { id: GameGenre; label: string; emoji: string; desc: string; defaultColor: string }[] = [
  { id: 'space_shooter', label: 'Space Shooter', emoji: '🚀', desc: 'Galactic laser & boss waves', defaultColor: '#06b6d4' },
  { id: 'neon_runner', label: 'Neon Runner', emoji: '🏃', desc: 'Cyber parkour & coins', defaultColor: '#ec4899' },
  { id: 'brick_breaker', label: 'Brick Breaker', emoji: '🧱', desc: 'Quantum physics crusher', defaultColor: '#eab308' },
  { id: 'cyber_snake', label: 'Cyber Snake', emoji: '🐍', desc: 'Matrix grid collector', defaultColor: '#22c55e' },
  { id: 'dungeon_hero', label: 'Dungeon Hero', emoji: '⚔️', desc: 'RPG sword arena', defaultColor: '#8b5cf6' },
  { id: 'memory_matrix', label: 'Memory Matrix', emoji: '🧠', desc: 'AI cyber node hacking', defaultColor: '#38bdf8' },
  { id: 'cyber_racing', label: 'Cyber Racing', emoji: '🏎️', desc: 'Turbo highway nitro', defaultColor: '#f97316' },
  { id: 'boss_arena', label: 'Boss Arena', emoji: '👾', desc: '360° Titan mech raid', defaultColor: '#f43f5e' },
];

function createPresetSprite(kind: 'ship' | 'racer' | 'knight' | 'mech'): string[][] {
  const grid = Array(16)
    .fill(null)
    .map(() => Array(16).fill('#00000000'));

  if (kind === 'ship') {
    for (let y = 2; y < 14; y++) {
      const half = Math.floor((y - 1) / 2);
      for (let x = 8 - half; x <= 8 + half; x++) {
        if (x >= 1 && x < 15) grid[y][x] = y < 6 ? '#38bdf8' : '#06b6d4';
      }
    }
    grid[7][7] = '#ffffff';
    grid[7][8] = '#ffffff';
    grid[14][5] = '#f59e0b';
    grid[14][10] = '#f59e0b';
  } else if (kind === 'racer') {
    for (let y = 2; y <= 13; y++) {
      for (let x = 5; x <= 10; x++) {
        grid[y][x] = y >= 5 && y <= 8 ? '#0f172a' : '#f97316';
      }
    }
    [3, 4, 11, 12].forEach((ry) => {
      grid[ry][3] = '#94a3b8';
      grid[ry][4] = '#94a3b8';
      grid[ry][11] = '#94a3b8';
      grid[ry][12] = '#94a3b8';
    });
    grid[2][6] = '#fef08a';
    grid[2][9] = '#fef08a';
  } else if (kind === 'knight') {
    for (let y = 2; y <= 6; y++) {
      for (let x = 5; x <= 10; x++) grid[y][x] = '#8b5cf6';
    }
    grid[4][6] = '#38bdf8';
    grid[4][9] = '#38bdf8';
    for (let y = 7; y <= 13; y++) {
      for (let x = 4; x <= 11; x++) grid[y][x] = '#6366f1';
    }
    for (let y = 3; y <= 11; y++) grid[y][13] = '#e2e8f0';
    grid[9][12] = '#f59e0b';
    grid[9][14] = '#f59e0b';
  } else {
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 12; x++) {
        if ((x > 4 && x < 11) || (y > 5 && y < 10)) grid[y][x] = '#f43f5e';
      }
    }
    grid[5][6] = '#22d3ee';
    grid[5][7] = '#22d3ee';
    grid[5][8] = '#22d3ee';
    grid[5][9] = '#22d3ee';
    grid[13][5] = '#94a3b8';
    grid[13][10] = '#94a3b8';
  }
  return grid;
}

export const GameStudio: React.FC<GameStudioProps> = ({
  onNotify,
}) => {
  const [activeGenre, setActiveGenre] = useState<GameGenre>('space_shooter');
  const [config, setConfig] = useState<GameConfig>({
    id: 'game_proj_' + Date.now(),
    title: 'Cyber Space Shooter 2099',
    genre: 'space_shooter',
    theme: 'cyberpunk',
    playerSpeed: 7,
    gravity: 0.6,
    bulletSpeed: 12,
    enemySpawnRate: 1.2,
    maxLives: 3,
    difficulty: 'arcade',
    soundEnabled: true,
    bgmEnabled: false,
    useCustomSprite: false,
    scoreMultiplier: 1,
    customColor: '#06b6d4',
  });

  const [subTab, setSubTab] = useState<'arcade' | 'editor' | 'sprites' | 'audio' | 'export'>('arcade');
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'paused' | 'gameover'>('idle');
  const [score, setScore] = useState(0);
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('icallog_genre_high_scores_v2');
      if (saved) return JSON.parse(saved);
      const legacy = parseInt(localStorage.getItem('icallog_game_high_score') || '0', 10);
      return { space_shooter: legacy };
    } catch {
      return {};
    }
  });
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);

  // AI Prompt Copilot
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGeneratingGame, setIsGeneratingGame] = useState(false);
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);

  // 16x16 Pixel Sprite Editor State
  const [spriteGrid, setSpriteGrid] = useState<string[][]>(() => createPresetSprite('ship'));
  const [selectedColor, setSelectedColor] = useState('#06b6d4');
  const [brushMode, setBrushMode] = useState<'draw' | 'erase'>('draw');
  const [isPaintingSprite, setIsPaintingSprite] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bgmIntervalRef = useRef<number | null>(null);
  const importJsonInputRef = useRef<HTMLInputElement | null>(null);

  const highScore = highScores[activeGenre] || 0;

  const updateHighScore = useCallback(
    (genre: GameGenre, nextScore: number) => {
      setHighScores((prev) => {
        const currentMax = prev[genre] || 0;
        if (nextScore <= currentMax) return prev;
        const updated = { ...prev, [genre]: nextScore };
        try {
          localStorage.setItem('icallog_genre_high_scores_v2', JSON.stringify(updated));
          localStorage.setItem('icallog_game_high_score', String(nextScore));
        } catch {
          // ignore storage quota
        }
        return updated;
      });
    },
    []
  );

  // Sync 16x16 spriteGrid into an offscreen canvas for 60fps rendering
  useEffect(() => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 16;
    offscreen.height = 16;
    const sctx = offscreen.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, 16, 16);
      for (let r = 0; r < 16; r++) {
        for (let c = 0; c < 16; c++) {
          const col = spriteGrid[r]?.[c];
          if (col && col !== '#00000000') {
            sctx.fillStyle = col;
            sctx.fillRect(c, r, 1, 1);
          }
        }
      }
    }
    spriteCanvasRef.current = offscreen;
  }, [spriteGrid]);

  const ensureAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  // Web Audio Synth Helper
  const playSound = useCallback(
    (type: 'laser' | 'jump' | 'coin' | 'explosion' | 'powerup' | 'gameover' | 'node', pitchOverride?: number) => {
      if (!config.soundEnabled) return;
      try {
        const ctx = ensureAudioCtx();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'laser') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(880, now);
          osc.frequency.exponentialRampToValueAtTime(120, now + 0.14);
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.14);
          osc.start(now);
          osc.stop(now + 0.14);
        } else if (type === 'jump') {
          osc.type = 'square';
          osc.frequency.setValueAtTime(180, now);
          osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);
          gain.gain.setValueAtTime(0.2, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.16);
          osc.start(now);
          osc.stop(now + 0.16);
        } else if (type === 'coin') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(987.77, now);
          osc.frequency.setValueAtTime(1318.51, now + 0.07);
          gain.gain.setValueAtTime(0.25, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.22);
        } else if (type === 'explosion') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(130, now);
          osc.frequency.exponentialRampToValueAtTime(24, now + 0.28);
          gain.gain.setValueAtTime(0.35, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.28);
          osc.start(now);
          osc.stop(now + 0.28);
        } else if (type === 'powerup') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(330, now);
          osc.frequency.setValueAtTime(440, now + 0.07);
          osc.frequency.setValueAtTime(554.37, now + 0.14);
          osc.frequency.setValueAtTime(659.25, now + 0.21);
          gain.gain.setValueAtTime(0.28, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.36);
          osc.start(now);
          osc.stop(now + 0.36);
        } else if (type === 'node') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(pitchOverride || 440, now);
          gain.gain.setValueAtTime(0.26, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.22);
        } else if (type === 'gameover') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(300, now);
          osc.frequency.linearRampToValueAtTime(180, now + 0.2);
          osc.frequency.linearRampToValueAtTime(95, now + 0.5);
          gain.gain.setValueAtTime(0.32, now);
          gain.gain.linearRampToValueAtTime(0.01, now + 0.55);
          osc.start(now);
          osc.stop(now + 0.55);
        }
      } catch {
        // ignore audio errors
      }
    },
    [config.soundEnabled, ensureAudioCtx]
  );

  // 8-Bit Chiptune Background Music Sequencer
  useEffect(() => {
    if (bgmIntervalRef.current) {
      window.clearInterval(bgmIntervalRef.current);
      bgmIntervalRef.current = null;
    }

    if (!config.bgmEnabled || !config.soundEnabled || (gameState !== 'playing' && subTab !== 'audio')) {
      return;
    }

    const melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 246.94, 329.63, 392.0, 493.88];
    const bass = [130.81, 130.81, 164.81, 130.81, 146.83, 146.83, 174.61, 146.83];
    let step = 0;

    bgmIntervalRef.current = window.setInterval(() => {
      try {
        const ctx = ensureAudioCtx();
        const now = ctx.currentTime;

        const leadOsc = ctx.createOscillator();
        const leadGain = ctx.createGain();
        leadOsc.type = 'square';
        leadOsc.frequency.setValueAtTime(melody[step % melody.length], now);
        leadGain.gain.setValueAtTime(0.05, now);
        leadGain.gain.exponentialRampToValueAtTime(0.005, now + 0.16);
        leadOsc.connect(leadGain);
        leadGain.connect(ctx.destination);
        leadOsc.start(now);
        leadOsc.stop(now + 0.16);

        if (step % 2 === 0) {
          const bassOsc = ctx.createOscillator();
          const bassGain = ctx.createGain();
          bassOsc.type = 'triangle';
          bassOsc.frequency.setValueAtTime(bass[(step / 2) % bass.length], now);
          bassGain.gain.setValueAtTime(0.08, now);
          bassGain.gain.exponentialRampToValueAtTime(0.008, now + 0.28);
          bassOsc.connect(bassGain);
          bassGain.connect(ctx.destination);
          bassOsc.start(now);
          bassOsc.stop(now + 0.28);
        }

        step++;
      } catch {
        // ignore
      }
    }, 185);

    return () => {
      if (bgmIntervalRef.current) {
        window.clearInterval(bgmIntervalRef.current);
        bgmIntervalRef.current = null;
      }
    };
  }, [config.bgmEnabled, config.soundEnabled, gameState, subTab, ensureAudioCtx]);

  // Unified Input State (Keyboard + Mobile Virtual D-Pad + Canvas Touch Drag)
  const keysRef = useRef<Record<string, boolean>>({});
  const pointerRef = useRef<{ active: boolean; x: number; y: number; justTapped: boolean }>({
    active: false,
    x: 320,
    y: 240,
    justTapped: false,
  });

  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const levelRef = useRef(1);

  const gameVariables = useRef({
    player: { x: 300, y: 390, vx: 0, vy: 0, w: 36, h: 36, isGrounded: false, jumpsLeft: 2, shieldTimer: 0, color: '#06b6d4' },
    bullets: [] as { x: number; y: number; vx: number; vy: number; radius: number; color: string; fromBoss?: boolean }[],
    enemies: [] as { x: number; y: number; vx: number; vy: number; w: number; h: number; hp: number; maxHp: number; color: string; type: string }[],
    particles: [] as { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number }[],
    coins: [] as { x: number; y: number; w: number; h: number; collected: boolean }[],
    obstacles: [] as { x: number; y: number; w: number; h: number; color: string }[],
    bricks: [] as { x: number; y: number; w: number; h: number; hp: number; color: string }[],
    ball: { x: 320, y: 400, vx: 4, vy: -5, radius: 8, active: true },
    snake: {
      body: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }],
      dir: { x: 1, y: 0 },
      food: { x: 15, y: 15 },
      goldenFood: null as { x: number; y: number; life: number } | null,
      timer: 0,
      gridSize: 20,
    },
    hero: { x: 320, y: 240, hp: 100, maxHp: 100, attackTimer: 0, slashAngle: 0, xp: 0 },
    memory: {
      sequence: [0, 5, 10] as number[],
      userIndex: 0,
      phase: 'watch' as 'watch' | 'input',
      flashIndex: 0,
      flashTimer: 0,
      activeTile: -1,
      cursorTile: 0,
      feedbackTile: -1,
      feedbackColor: '#22c55e',
    },
    racing: {
      carX: 300,
      carY: 390,
      roadOffset: 0,
      nitro: 100,
      boosting: false,
      traffic: [] as { x: number; y: number; speed: number; color: string; isNitro?: boolean }[],
    },
    boss: {
      x: 320,
      y: 110,
      vx: 2.2,
      hp: 250,
      maxHp: 250,
      name: 'OMEGA CORE MK-I',
      fireTimer: 0,
      phase: 1,
      angle: 0,
    },
    fireCooldown: 0,
    spawnTimer: 0,
  });

  const spawnParticles = (x: number, y: number, color: string, count = 12) => {
    const gv = gameVariables.current;
    for (let i = 0; i < count; i++) {
      gv.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 7,
        vy: (Math.random() - 0.5) * 7,
        life: 24,
        maxLife: 24,
        color,
        size: Math.random() * 3.5 + 1.5,
      });
    }
  };

  const addScore = useCallback(
    (points: number) => {
      const diffMult = config.difficulty === 'nightmare' ? 2 : 1;
      const delta = Math.round(points * config.scoreMultiplier * diffMult);
      const next = scoreRef.current + delta;
      scoreRef.current = next;
      setScore(next);
      updateHighScore(activeGenre, next);

      const computedLevel = Math.floor(next / 600) + 1;
      if (computedLevel > levelRef.current && activeGenre !== 'memory_matrix' && activeGenre !== 'boss_arena') {
        levelRef.current = computedLevel;
        setLevel(computedLevel);
        setStatusBanner(`⚡ LEVEL ${computedLevel} UNLOCKED!`);
        playSound('powerup');
        window.setTimeout(() => setStatusBanner(''), 1800);
      }
    },
    [activeGenre, config.difficulty, config.scoreMultiplier, playSound, updateHighScore]
  );

  const damagePlayer = useCallback(() => {
    const gv = gameVariables.current;
    if (config.difficulty === 'godmode' || gv.player.shieldTimer > 0) {
      gv.player.shieldTimer = Math.max(gv.player.shieldTimer, 20);
      return false;
    }
    const nextLives = livesRef.current - 1;
    livesRef.current = nextLives;
    setLives(nextLives);
    gv.player.shieldTimer = 45;
    playSound('explosion');

    if (nextLives <= 0) {
      playSound('gameover');
      setGameState('gameover');
      return true;
    }
    return false;
  }, [config.difficulty, playSound]);

  const buildBrickGrid = (lvl: number) => {
    const bricks: { x: number; y: number; w: number; h: number; hp: number; color: string }[] = [];
    const brickColors = ['#f43f5e', '#fb923c', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6'];
    const rows = Math.min(7, 4 + lvl);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 8; c++) {
        bricks.push({
          x: 36 + c * 72,
          y: 48 + r * 25,
          w: 64,
          h: 18,
          hp: r === 0 && lvl > 1 ? 2 : 1,
          color: brickColors[r % brickColors.length],
        });
      }
    }
    return bricks;
  };

  const generateMemorySequence = (len: number) => {
    const seq: number[] = [];
    for (let i = 0; i < len; i++) {
      seq.push(Math.floor(Math.random() * 16));
    }
    return seq;
  };

  const initGame = useCallback(
    (genre: GameGenre) => {
      scoreRef.current = 0;
      const startingLives = config.difficulty === 'casual' ? config.maxLives + 2 : config.maxLives;
      livesRef.current = startingLives;
      levelRef.current = 1;
      setScore(0);
      setLives(startingLives);
      setLevel(1);
      setStatusBanner('');

      const gv = gameVariables.current;
      gv.bullets = [];
      gv.enemies = [];
      gv.particles = [];
      gv.coins = [];
      gv.obstacles = [];
      gv.bricks = [];
      gv.fireCooldown = 0;
      gv.spawnTimer = 0;

      if (genre === 'space_shooter') {
        gv.player = { x: 302, y: 405, vx: 0, vy: 0, w: 36, h: 36, isGrounded: false, jumpsLeft: 2, shieldTimer: 0, color: config.customColor };
      } else if (genre === 'neon_runner') {
        gv.player = { x: 84, y: 360, vx: 0, vy: 0, w: 30, h: 42, isGrounded: true, jumpsLeft: 2, shieldTimer: 0, color: config.customColor };
      } else if (genre === 'brick_breaker') {
        gv.player = { x: 272, y: 440, vx: 0, vy: 0, w: 96, h: 14, isGrounded: false, jumpsLeft: 0, shieldTimer: 0, color: config.customColor };
        gv.ball = { x: 320, y: 420, vx: 4.2 * (Math.random() > 0.5 ? 1 : -1), vy: -5.2, radius: 7, active: true };
        gv.bricks = buildBrickGrid(1);
      } else if (genre === 'cyber_snake') {
        gv.snake = {
          body: [{ x: 10, y: 12 }, { x: 9, y: 12 }, { x: 8, y: 12 }],
          dir: { x: 1, y: 0 },
          food: { x: 18, y: 12 },
          goldenFood: null,
          timer: 0,
          gridSize: 20,
        };
      } else if (genre === 'dungeon_hero') {
        gv.hero = { x: 320, y: 240, hp: 100, maxHp: 100, attackTimer: 0, slashAngle: 0, xp: 0 };
        gv.player.shieldTimer = 0;
      } else if (genre === 'memory_matrix') {
        gv.memory = {
          sequence: generateMemorySequence(3),
          userIndex: 0,
          phase: 'watch',
          flashIndex: 0,
          flashTimer: 35,
          activeTile: -1,
          cursorTile: 5,
          feedbackTile: -1,
          feedbackColor: '#22c55e',
        };
      } else if (genre === 'cyber_racing') {
        gv.racing = {
          carX: 302,
          carY: 390,
          roadOffset: 0,
          nitro: 100,
          boosting: false,
          traffic: [],
        };
        gv.player.shieldTimer = 0;
      } else if (genre === 'boss_arena') {
        gv.player = { x: 304, y: 390, vx: 0, vy: 0, w: 34, h: 34, isGrounded: false, jumpsLeft: 0, shieldTimer: 0, color: config.customColor };
        gv.boss = {
          x: 320,
          y: 110,
          vx: 2.4,
          hp: 260,
          maxHp: 260,
          name: 'OMEGA CORE MK-I',
          fireTimer: 0,
          phase: 1,
          angle: 0,
        };
      }
    },
    [config.customColor, config.difficulty, config.maxLives]
  );

  const handleMemoryTileSelect = useCallback(
    (tileIdx: number) => {
      const mem = gameVariables.current.memory;
      if (mem.phase !== 'input' || tileIdx < 0 || tileIdx > 15) return;

      const nodeFreq = 260 + tileIdx * 38;
      const expected = mem.sequence[mem.userIndex];

      if (tileIdx === expected) {
        playSound('node', nodeFreq);
        mem.feedbackTile = tileIdx;
        mem.feedbackColor = '#22c55e';
        mem.userIndex += 1;
        addScore(75);

        const col = tileIdx % 4;
        const row = Math.floor(tileIdx / 4);
        spawnParticles(170 + col * 100, 115 + row * 85, '#22c55e', 10);

        if (mem.userIndex >= mem.sequence.length) {
          const nextLvl = levelRef.current + 1;
          levelRef.current = nextLvl;
          setLevel(nextLvl);
          addScore(250);
          playSound('powerup');
          setStatusBanner(`🧠 FIREWALL LEVEL ${nextLvl} DECRYPTED!`);
          window.setTimeout(() => setStatusBanner(''), 1600);

          mem.sequence = generateMemorySequence(Math.min(12, 2 + nextLvl));
          mem.userIndex = 0;
          mem.phase = 'watch';
          mem.flashIndex = 0;
          mem.flashTimer = 42;
          mem.activeTile = -1;
        }
      } else {
        mem.feedbackTile = tileIdx;
        mem.feedbackColor = '#f43f5e';
        const died = damagePlayer();
        if (!died) {
          setStatusBanner('⚠️ CIPHER MISMATCH! REPLAYING SEQUENCE...');
          window.setTimeout(() => setStatusBanner(''), 1500);
          mem.userIndex = 0;
          mem.phase = 'watch';
          mem.flashIndex = 0;
          mem.flashTimer = 45;
          mem.activeTile = -1;
        }
      }
    },
    [addScore, damagePlayer, playSound]
  );

  // Unified Action Button Trigger (Spacebar / Mobile ACTION Button)
  const triggerPrimaryAction = useCallback(() => {
    const gv = gameVariables.current;
    if (gameState !== 'playing') {
      initGame(activeGenre);
      setGameState('playing');
      playSound('powerup');
      return;
    }

    if (activeGenre === 'space_shooter') {
      gv.bullets.push({
        x: gv.player.x + gv.player.w / 2,
        y: gv.player.y,
        vx: 0,
        vy: -config.bulletSpeed,
        radius: 4.5,
        color: config.customColor,
      });
      if (levelRef.current >= 2) {
        gv.bullets.push(
          { x: gv.player.x + 4, y: gv.player.y + 8, vx: -1.8, vy: -config.bulletSpeed, radius: 3.5, color: '#38bdf8' },
          { x: gv.player.x + gv.player.w - 4, y: gv.player.y + 8, vx: 1.8, vy: -config.bulletSpeed, radius: 3.5, color: '#38bdf8' }
        );
      }
      playSound('laser');
    } else if (activeGenre === 'neon_runner') {
      if (gv.player.isGrounded || gv.player.jumpsLeft > 0) {
        gv.player.vy = -12.5;
        gv.player.isGrounded = false;
        gv.player.jumpsLeft = Math.max(0, gv.player.jumpsLeft - 1);
        playSound('jump');
        spawnParticles(gv.player.x + 14, gv.player.y + 40, config.customColor, 8);
      }
    } else if (activeGenre === 'brick_breaker') {
      gv.bullets.push({
        x: gv.player.x + gv.player.w / 2,
        y: gv.player.y - 6,
        vx: 0,
        vy: -10,
        radius: 4,
        color: '#facc15',
      });
      playSound('laser');
    } else if (activeGenre === 'dungeon_hero') {
      gv.hero.attackTimer = 16;
      playSound('laser');
    } else if (activeGenre === 'memory_matrix') {
      handleMemoryTileSelect(gv.memory.cursorTile);
    } else if (activeGenre === 'cyber_racing') {
      if (gv.racing.nitro >= 20) {
        gv.racing.boosting = true;
        playSound('powerup');
      }
    } else if (activeGenre === 'boss_arena') {
      gv.bullets.push(
        { x: gv.player.x + gv.player.w / 2, y: gv.player.y, vx: 0, vy: -config.bulletSpeed, radius: 5, color: config.customColor },
        { x: gv.player.x + gv.player.w / 2, y: gv.player.y, vx: -2.2, vy: -config.bulletSpeed * 0.95, radius: 4, color: '#facc15' },
        { x: gv.player.x + gv.player.w / 2, y: gv.player.y, vx: 2.2, vy: -config.bulletSpeed * 0.95, radius: 4, color: '#facc15' }
      );
      gv.player.shieldTimer = Math.max(gv.player.shieldTimer, 22);
      playSound('laser');
    }
  }, [activeGenre, config.bulletSpeed, config.customColor, gameState, handleMemoryTileSelect, initGame, playSound]);

  // Keyboard Listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        return;
      }

      keysRef.current[e.code] = true;
      keysRef.current[e.key] = true;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (gameState === 'playing') e.preventDefault();
      }

      if (activeGenre === 'memory_matrix' && gameState === 'playing') {
        const mem = gameVariables.current.memory;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') mem.cursorTile = (mem.cursorTile + 1) % 16;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') mem.cursorTile = (mem.cursorTile + 15) % 16;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') mem.cursorTile = (mem.cursorTile + 4) % 16;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') mem.cursorTile = (mem.cursorTile + 12) % 16;
      }

      if (e.code === 'Space') {
        triggerPrimaryAction();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      keysRef.current[e.key] = false;
      if (e.code === 'Space') {
        gameVariables.current.racing.boosting = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [activeGenre, gameState, triggerPrimaryAction]);

  // Direct Canvas Touch / Pointer Controls
  const updateCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>, isDownEvent = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    pointerRef.current.x = cx;
    pointerRef.current.y = cy;

    if (isDownEvent) {
      if (gameState === 'idle' || gameState === 'gameover') {
        initGame(activeGenre);
        setGameState('playing');
        playSound('powerup');
        return;
      }

      if (activeGenre === 'memory_matrix') {
        for (let idx = 0; idx < 16; idx++) {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          const tx = 130 + col * 100;
          const ty = 78 + row * 85;
          if (cx >= tx && cx <= tx + 80 && cy >= ty && cy <= ty + 70) {
            gameVariables.current.memory.cursorTile = idx;
            handleMemoryTileSelect(idx);
            break;
          }
        }
      } else if (activeGenre === 'neon_runner') {
        triggerPrimaryAction();
      } else if (activeGenre === 'cyber_snake') {
        const snk = gameVariables.current.snake;
        const headPxX = snk.body[0].x * snk.gridSize;
        const headPxY = snk.body[0].y * snk.gridSize;
        const dx = cx - headPxX;
        const dy = cy - headPxY;
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0 && snk.dir.x === 0) snk.dir = { x: 1, y: 0 };
          else if (dx < 0 && snk.dir.x === 0) snk.dir = { x: -1, y: 0 };
        } else {
          if (dy > 0 && snk.dir.y === 0) snk.dir = { x: 0, y: 1 };
          else if (dy < 0 && snk.dir.y === 0) snk.dir = { x: 0, y: -1 };
        }
      } else if (activeGenre === 'dungeon_hero') {
        gameVariables.current.hero.attackTimer = 14;
      }
    }
  };

  // Helper to set virtual directional button press
  const setVirtualKey = (code: string, pressed: boolean) => {
    keysRef.current[code] = pressed;
    if (pressed && activeGenre === 'memory_matrix' && gameState === 'playing') {
      const mem = gameVariables.current.memory;
      if (code === 'ArrowRight') mem.cursorTile = (mem.cursorTile + 1) % 16;
      if (code === 'ArrowLeft') mem.cursorTile = (mem.cursorTile + 15) % 16;
      if (code === 'ArrowDown') mem.cursorTile = (mem.cursorTile + 4) % 16;
      if (code === 'ArrowUp') mem.cursorTile = (mem.cursorTile + 12) % 16;
    }
    if (pressed && code === 'ArrowUp' && activeGenre === 'neon_runner' && gameState === 'playing') {
      triggerPrimaryAction();
    }
  };

  // Main 60FPS Game Loop Across All 8 Genres
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const diffSpeedFactor =
      config.difficulty === 'casual' ? 0.75 : config.difficulty === 'nightmare' ? 1.45 : 1.0;

    const drawCustomOrFallbackHero = (x: number, y: number, w: number, h: number, fallbackDraw: () => void) => {
      if (config.useCustomSprite && spriteCanvasRef.current) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.shadowColor = config.customColor;
        ctx.shadowBlur = 12;
        ctx.drawImage(spriteCanvasRef.current, x, y, w, h);
        ctx.restore();
      } else {
        fallbackDraw();
      }
    };

    const gameLoop = () => {
      const width = canvas.width;
      const height = canvas.height;
      const gv = gameVariables.current;

      // Backdrop Theme
      ctx.fillStyle = config.theme === 'matrix' ? '#021208' : config.theme === 'synthwave' ? '#120524' : '#070b14';
      ctx.fillRect(0, 0, width, height);

      // Subtle Grid
      ctx.strokeStyle = config.theme === 'matrix' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = 0; gy < height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      if (gameState !== 'playing') {
        animFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      if (gv.player.shieldTimer > 0) gv.player.shieldTimer--;
      if (gv.fireCooldown > 0) gv.fireCooldown--;

      // =====================================================================
      // GENRE 1: SPACE SHOOTER
      // =====================================================================
      if (activeGenre === 'space_shooter') {
        const p = gv.player;
        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) p.x -= config.playerSpeed;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) p.x += config.playerSpeed;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) p.y -= config.playerSpeed;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) p.y += config.playerSpeed;

        if (pointerRef.current.active) {
          p.x += (pointerRef.current.x - p.w / 2 - p.x) * 0.24;
          p.y += (pointerRef.current.y - p.h / 2 - p.y) * 0.24;
          if (gv.fireCooldown === 0) {
            gv.bullets.push({ x: p.x + p.w / 2, y: p.y, vx: 0, vy: -config.bulletSpeed, radius: 4, color: config.customColor });
            gv.fireCooldown = 12;
            playSound('laser');
          }
        }

        p.x = Math.max(10, Math.min(width - p.w - 10, p.x));
        p.y = Math.max(40, Math.min(height - p.h - 10, p.y));

        drawCustomOrFallbackHero(p.x, p.y, p.w, p.h, () => {
          ctx.save();
          ctx.shadowColor = config.customColor;
          ctx.shadowBlur = 15;
          ctx.fillStyle = gv.player.shieldTimer % 4 < 2 ? config.customColor : '#ffffff';
          ctx.beginPath();
          ctx.moveTo(p.x + p.w / 2, p.y);
          ctx.lineTo(p.x + p.w, p.y + p.h);
          ctx.lineTo(p.x + p.w / 2, p.y + p.h - 9);
          ctx.lineTo(p.x, p.y + p.h);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        });

        gv.spawnTimer += 0.02 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const isMiniBoss = gv.enemies.length === 0 && scoreRef.current > 0 && scoreRef.current % 900 < 150;
          gv.enemies.push({
            x: isMiniBoss ? width / 2 - 36 : Math.random() * (width - 44) + 12,
            y: -40,
            vx: (Math.random() - 0.5) * 2.2 * diffSpeedFactor,
            vy: (isMiniBoss ? 1.1 : Math.random() * 1.8 + 1.8) * diffSpeedFactor,
            w: isMiniBoss ? 72 : 30,
            h: isMiniBoss ? 44 : 30,
            hp: isMiniBoss ? 6 : 1 + Math.floor(levelRef.current / 3),
            maxHp: isMiniBoss ? 6 : 1 + Math.floor(levelRef.current / 3),
            color: isMiniBoss ? '#f59e0b' : '#f43f5e',
            type: isMiniBoss ? 'boss' : 'drone',
          });
        }

        for (let i = gv.bullets.length - 1; i >= 0; i--) {
          const b = gv.bullets[i];
          b.x += b.vx;
          b.y += b.vy;
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          if (b.y < -15 || b.y > height + 15 || b.x < -15 || b.x > width + 15) gv.bullets.splice(i, 1);
        }

        for (let i = gv.enemies.length - 1; i >= 0; i--) {
          const e = gv.enemies[i];
          e.x += e.vx;
          e.y += e.vy;
          if (e.x <= 8 || e.x + e.w >= width - 8) e.vx *= -1;

          ctx.save();
          ctx.shadowColor = e.color;
          ctx.shadowBlur = 10;
          ctx.fillStyle = e.color;
          ctx.fillRect(e.x, e.y, e.w, e.h);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(e.x + 6, e.y + 8, 6, 6);
          ctx.fillRect(e.x + e.w - 12, e.y + 8, 6, 6);
          if (e.maxHp > 1) {
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(e.x, e.y - 7, (e.hp / e.maxHp) * e.w, 4);
          }
          ctx.restore();

          for (let j = gv.bullets.length - 1; j >= 0; j--) {
            const b = gv.bullets[j];
            if (b.x > e.x - 4 && b.x < e.x + e.w + 4 && b.y > e.y - 4 && b.y < e.y + e.h + 4) {
              gv.bullets.splice(j, 1);
              e.hp -= 1;
              if (e.hp <= 0) {
                spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, e.type === 'boss' ? 24 : 12);
                playSound('explosion');
                addScore(e.type === 'boss' ? 400 : 100);
                gv.enemies.splice(i, 1);
              }
              break;
            }
          }

          if (
            gv.enemies[i] &&
            p.x < e.x + e.w &&
            p.x + p.w > e.x &&
            p.y < e.y + e.h &&
            p.y + p.h > e.y
          ) {
            spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#ffffff', 16);
            gv.enemies.splice(i, 1);
            damagePlayer();
          } else if (gv.enemies[i] && e.y > height + 20) {
            gv.enemies.splice(i, 1);
          }
        }
      }

      // =====================================================================
      // GENRE 2: NEON RUNNER
      // =====================================================================
      else if (activeGenre === 'neon_runner') {
        const p = gv.player;
        const groundY = 400;

        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) p.x -= config.playerSpeed * 0.75;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) p.x += config.playerSpeed * 0.75;
        p.x = Math.max(30, Math.min(width - 80, p.x));

        p.vy += config.gravity;
        p.y += p.vy;
        if (p.y + p.h >= groundY) {
          p.y = groundY - p.h;
          p.vy = 0;
          p.isGrounded = true;
          p.jumpsLeft = 2;
        }

        ctx.strokeStyle = config.customColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(width, groundY);
        ctx.stroke();

        drawCustomOrFallbackHero(p.x, p.y, p.w, p.h, () => {
          ctx.save();
          ctx.shadowColor = config.customColor;
          ctx.shadowBlur = 15;
          ctx.fillStyle = config.customColor;
          ctx.fillRect(p.x, p.y, p.w, p.h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(p.x + p.w - 9, p.y + 8, 6, 6);
          ctx.restore();
        });

        gv.spawnTimer += 0.018 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const h = Math.random() > 0.45 ? 46 : 30;
          gv.obstacles.push({ x: width + 20, y: groundY - h, w: 26, h, color: '#f43f5e' });
          if (Math.random() > 0.35) {
            gv.coins.push({ x: width + 90, y: groundY - 95 - Math.random() * 55, w: 18, h: 18, collected: false });
          }
        }

        const runSpeed = (5.2 + levelRef.current * 0.45) * diffSpeedFactor;
        for (let i = gv.obstacles.length - 1; i >= 0; i--) {
          const obs = gv.obstacles[i];
          obs.x -= runSpeed;
          ctx.save();
          ctx.shadowColor = obs.color;
          ctx.shadowBlur = 10;
          ctx.fillStyle = obs.color;
          ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
          ctx.restore();

          if (p.x < obs.x + obs.w && p.x + p.w > obs.x && p.y < obs.y + obs.h && p.y + p.h > obs.y) {
            gv.obstacles.splice(i, 1);
            spawnParticles(p.x + 15, p.y + 20, '#f43f5e', 14);
            damagePlayer();
          } else if (obs.x + obs.w < 0) {
            gv.obstacles.splice(i, 1);
            addScore(25);
          }
        }

        for (let i = gv.coins.length - 1; i >= 0; i--) {
          const c = gv.coins[i];
          c.x -= runSpeed;
          ctx.save();
          ctx.shadowColor = '#eab308';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.arc(c.x + 9, c.y + 9, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (p.x < c.x + c.w && p.x + p.w > c.x && p.y < c.y + c.h && p.y + p.h > c.y) {
            playSound('coin');
            addScore(60);
            spawnParticles(c.x + 9, c.y + 9, '#eab308', 8);
            gv.coins.splice(i, 1);
          } else if (c.x < -25) {
            gv.coins.splice(i, 1);
          }
        }
      }

      // =====================================================================
      // GENRE 3: BRICK BREAKER
      // =====================================================================
      else if (activeGenre === 'brick_breaker') {
        const p = gv.player;
        const b = gv.ball;

        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) p.x -= config.playerSpeed * 1.35;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) p.x += config.playerSpeed * 1.35;
        if (pointerRef.current.active) {
          p.x += (pointerRef.current.x - p.w / 2 - p.x) * 0.35;
        }
        p.x = Math.max(10, Math.min(width - p.w - 10, p.x));

        ctx.save();
        ctx.shadowColor = config.customColor;
        ctx.shadowBlur = 12;
        ctx.fillStyle = config.customColor;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.restore();

        b.x += b.vx * diffSpeedFactor;
        b.y += b.vy * diffSpeedFactor;

        if (b.x - b.radius < 0) {
          b.x = b.radius;
          b.vx *= -1;
        } else if (b.x + b.radius > width) {
          b.x = width - b.radius;
          b.vx *= -1;
        }
        if (b.y - b.radius < 0) {
          b.y = b.radius;
          b.vy *= -1;
        }

        if (b.vy > 0 && b.y + b.radius >= p.y && b.y - b.radius <= p.y + p.h && b.x >= p.x - 4 && b.x <= p.x + p.w + 4) {
          b.vy = -Math.abs(b.vy);
          const hitOffset = (b.x - (p.x + p.w / 2)) / (p.w / 2);
          b.vx = hitOffset * 6.5;
          playSound('jump');
        }

        if (b.y > height + 10) {
          const dead = damagePlayer();
          if (!dead) {
            b.x = p.x + p.w / 2;
            b.y = p.y - 20;
            b.vx = 4 * (Math.random() > 0.5 ? 1 : -1);
            b.vy = -5.2;
          }
        }

        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Laser bullets in brick breaker
        for (let bi = gv.bullets.length - 1; bi >= 0; bi--) {
          const bl = gv.bullets[bi];
          bl.y += bl.vy;
          ctx.fillStyle = bl.color;
          ctx.fillRect(bl.x - 2, bl.y, 4, 10);
          if (bl.y < 0) gv.bullets.splice(bi, 1);
        }

        for (let i = gv.bricks.length - 1; i >= 0; i--) {
          const br = gv.bricks[i];
          ctx.save();
          ctx.fillStyle = br.color;
          ctx.shadowColor = br.color;
          ctx.shadowBlur = 6;
          ctx.fillRect(br.x, br.y, br.w, br.h);
          if (br.hp > 1) {
            ctx.strokeStyle = '#ffffff';
            ctx.strokeRect(br.x + 2, br.y + 2, br.w - 4, br.h - 4);
          }
          ctx.restore();

          if (b.x + b.radius > br.x && b.x - b.radius < br.x + br.w && b.y + b.radius > br.y && b.y - b.radius < br.y + br.h) {
            b.vy *= -1;
            br.hp -= 1;
            if (br.hp <= 0) {
              spawnParticles(br.x + br.w / 2, br.y + br.h / 2, br.color, 8);
              gv.bricks.splice(i, 1);
              playSound('coin');
              addScore(50);
            } else {
              playSound('jump');
            }
          } else {
            for (let bi = gv.bullets.length - 1; bi >= 0; bi--) {
              const bl = gv.bullets[bi];
              if (bl.x > br.x && bl.x < br.x + br.w && bl.y > br.y && bl.y < br.y + br.h) {
                gv.bullets.splice(bi, 1);
                br.hp -= 1;
                if (br.hp <= 0) {
                  spawnParticles(br.x + br.w / 2, br.y + br.h / 2, br.color, 6);
                  gv.bricks.splice(i, 1);
                  addScore(40);
                }
                break;
              }
            }
          }
        }

        if (gv.bricks.length === 0) {
          const nextLvl = levelRef.current + 1;
          levelRef.current = nextLvl;
          setLevel(nextLvl);
          gv.bricks = buildBrickGrid(nextLvl);
          b.x = p.x + p.w / 2;
          b.y = p.y - 24;
          b.vy = -5.6;
          playSound('powerup');
          setStatusBanner(`🧱 WAVE ${nextLvl} — ARMORED BRICKS!`);
          window.setTimeout(() => setStatusBanner(''), 1600);
        }
      }

      // =====================================================================
      // GENRE 4: CYBER SNAKE
      // =====================================================================
      else if (activeGenre === 'cyber_snake') {
        const snk = gv.snake;
        if ((keysRef.current['ArrowUp'] || keysRef.current['KeyW']) && snk.dir.y === 0) snk.dir = { x: 0, y: -1 };
        if ((keysRef.current['ArrowDown'] || keysRef.current['KeyS']) && snk.dir.y === 0) snk.dir = { x: 0, y: 1 };
        if ((keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) && snk.dir.x === 0) snk.dir = { x: -1, y: 0 };
        if ((keysRef.current['ArrowRight'] || keysRef.current['KeyD']) && snk.dir.x === 0) snk.dir = { x: 1, y: 0 };

        snk.timer += 1;
        const speedTick = Math.max(3, Math.round((11 - config.playerSpeed * 0.7) / diffSpeedFactor));

        if (snk.timer >= speedTick) {
          snk.timer = 0;
          const cols = Math.floor(width / snk.gridSize);
          const rows = Math.floor(height / snk.gridSize);
          let headX = snk.body[0].x + snk.dir.x;
          let headY = snk.body[0].y + snk.dir.y;

          if (config.difficulty === 'casual' || config.difficulty === 'godmode') {
            headX = (headX + cols) % cols;
            headY = (headY + rows) % rows;
          } else if (headX < 0 || headX >= cols || headY < 0 || headY >= rows) {
            const dead = damagePlayer();
            if (!dead) {
              snk.body = [{ x: 10, y: 12 }, { x: 9, y: 12 }, { x: 8, y: 12 }];
              snk.dir = { x: 1, y: 0 };
            }
            animFrameRef.current = requestAnimationFrame(gameLoop);
            return;
          }

          for (let i = 0; i < snk.body.length; i++) {
            if (headX === snk.body[i].x && headY === snk.body[i].y && config.difficulty !== 'godmode') {
              const dead = damagePlayer();
              if (!dead) {
                snk.body = [{ x: 10, y: 12 }, { x: 9, y: 12 }, { x: 8, y: 12 }];
                snk.dir = { x: 1, y: 0 };
              }
              animFrameRef.current = requestAnimationFrame(gameLoop);
              return;
            }
          }

          const head = { x: headX, y: headY };
          snk.body.unshift(head);

          if (head.x === snk.food.x && head.y === snk.food.y) {
            playSound('coin');
            addScore(100);
            spawnParticles(head.x * snk.gridSize + 10, head.y * snk.gridSize + 10, '#22c55e', 10);
            snk.food = {
              x: Math.floor(Math.random() * (cols - 4)) + 2,
              y: Math.floor(Math.random() * (rows - 4)) + 2,
            };
            if (!snk.goldenFood && Math.random() > 0.6) {
              snk.goldenFood = {
                x: Math.floor(Math.random() * (cols - 4)) + 2,
                y: Math.floor(Math.random() * (rows - 4)) + 2,
                life: 80,
              };
            }
          } else if (snk.goldenFood && head.x === snk.goldenFood.x && head.y === snk.goldenFood.y) {
            playSound('powerup');
            addScore(300);
            snk.goldenFood = null;
          } else {
            snk.body.pop();
          }

          if (snk.goldenFood) {
            snk.goldenFood.life -= 1;
            if (snk.goldenFood.life <= 0) snk.goldenFood = null;
          }
        }

        ctx.save();
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(snk.food.x * snk.gridSize + 2, snk.food.y * snk.gridSize + 2, snk.gridSize - 4, snk.gridSize - 4);
        if (snk.goldenFood) {
          ctx.shadowColor = '#facc15';
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(snk.goldenFood.x * snk.gridSize + 10, snk.goldenFood.y * snk.gridSize + 10, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        snk.body.forEach((seg, idx) => {
          ctx.save();
          ctx.fillStyle = idx === 0 ? '#ffffff' : config.customColor;
          ctx.shadowColor = config.customColor;
          ctx.shadowBlur = idx === 0 ? 14 : 5;
          ctx.fillRect(seg.x * snk.gridSize + 1, seg.y * snk.gridSize + 1, snk.gridSize - 2, snk.gridSize - 2);
          ctx.restore();
        });
      }

      // =====================================================================
      // GENRE 5: DUNGEON HERO
      // =====================================================================
      else if (activeGenre === 'dungeon_hero') {
        const h = gv.hero;
        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) h.x -= config.playerSpeed * 0.85;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) h.x += config.playerSpeed * 0.85;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) h.y -= config.playerSpeed * 0.85;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) h.y += config.playerSpeed * 0.85;

        if (pointerRef.current.active) {
          h.x += (pointerRef.current.x - h.x) * 0.14;
          h.y += (pointerRef.current.y - h.y) * 0.14;
        }

        h.x = Math.max(24, Math.min(width - 24, h.x));
        h.y = Math.max(36, Math.min(height - 24, h.y));

        drawCustomOrFallbackHero(h.x - 18, h.y - 18, 36, 36, () => {
          ctx.save();
          ctx.shadowColor = config.customColor;
          ctx.shadowBlur = 15;
          ctx.fillStyle = config.customColor;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        if (h.attackTimer > 0) {
          h.attackTimer--;
          ctx.save();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 5;
          ctx.shadowColor = '#f59e0b';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 50, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        gv.spawnTimer += 0.02 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const edge = Math.floor(Math.random() * 4);
          let ex = 0;
          let ey = 0;
          if (edge === 0) { ex = Math.random() * width; ey = -20; }
          else if (edge === 1) { ex = width + 20; ey = Math.random() * height; }
          else if (edge === 2) { ex = Math.random() * width; ey = height + 20; }
          else { ex = -20; ey = Math.random() * height; }

          const isOgre = Math.random() > 0.8;
          gv.enemies.push({
            x: ex,
            y: ey,
            vx: 0,
            vy: 0,
            w: isOgre ? 34 : 24,
            h: isOgre ? 34 : 24,
            hp: isOgre ? 3 : 1,
            maxHp: isOgre ? 3 : 1,
            color: isOgre ? '#f59e0b' : '#ef4444',
            type: isOgre ? 'ogre' : 'goblin',
          });
        }

        for (let i = gv.enemies.length - 1; i >= 0; i--) {
          const e = gv.enemies[i];
          const angle = Math.atan2(h.y - e.y, h.x - e.x);
          const spd = (e.type === 'ogre' ? 1.5 : 2.3) * diffSpeedFactor;
          e.x += Math.cos(angle) * spd;
          e.y += Math.sin(angle) * spd;

          ctx.save();
          ctx.fillStyle = e.color;
          ctx.shadowColor = e.color;
          ctx.shadowBlur = 8;
          ctx.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);
          ctx.restore();

          const dist = Math.hypot(h.x - e.x, h.y - e.y);
          if (h.attackTimer > 0 && dist < 62) {
            e.hp -= 1;
            if (e.hp <= 0) {
              playSound('explosion');
              addScore(e.type === 'ogre' ? 250 : 100);
              spawnParticles(e.x, e.y, e.color, 12);
              gv.enemies.splice(i, 1);
            }
          } else if (dist < 24) {
            gv.enemies.splice(i, 1);
            damagePlayer();
          }
        }
      }

      // =====================================================================
      // GENRE 6: MEMORY MATRIX (Cyber Node Decryption Puzzle)
      // =====================================================================
      else if (activeGenre === 'memory_matrix') {
        const mem = gv.memory;

        if (mem.phase === 'watch') {
          mem.flashTimer -= 1;
          const speed = Math.max(18, Math.round(34 / diffSpeedFactor));
          if (mem.flashTimer <= 0) {
            if (mem.activeTile !== -1) {
              mem.activeTile = -1;
              mem.flashTimer = 10;
              mem.flashIndex += 1;
              if (mem.flashIndex >= mem.sequence.length) {
                mem.phase = 'input';
                mem.userIndex = 0;
              }
            } else if (mem.flashIndex < mem.sequence.length) {
              mem.activeTile = mem.sequence[mem.flashIndex];
              playSound('node', 260 + mem.activeTile * 38);
              mem.flashTimer = speed;
            }
          }
        }

        ctx.save();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          mem.phase === 'watch'
            ? `👁️ WATCH CYBER SEQUENCE (${mem.flashIndex + 1}/${mem.sequence.length})...`
            : `⚡ TAP / SELECT DECRYPTION NODES (${mem.userIndex}/${mem.sequence.length})`,
          width / 2,
          50
        );
        ctx.restore();

        for (let idx = 0; idx < 16; idx++) {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          const tx = 130 + col * 100;
          const ty = 78 + row * 85;
          const isFlashing = mem.activeTile === idx;
          const isFeedback = mem.feedbackTile === idx;
          const isCursor = mem.cursorTile === idx;

          ctx.save();
          if (isFlashing) {
            ctx.fillStyle = config.customColor;
            ctx.shadowColor = config.customColor;
            ctx.shadowBlur = 24;
          } else if (isFeedback) {
            ctx.fillStyle = `${mem.feedbackColor}66`;
            ctx.shadowColor = mem.feedbackColor;
            ctx.shadowBlur = 14;
          } else {
            ctx.fillStyle = '#0f172a';
          }

          ctx.strokeStyle = isCursor ? '#facc15' : isFlashing ? '#ffffff' : '#334155';
          ctx.lineWidth = isCursor ? 3 : 2;
          ctx.beginPath();
          ctx.roundRect(tx, ty, 80, 70, 14);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isFlashing ? '#020617' : '#94a3b8';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`0x0${idx.toString(16).toUpperCase()}`, tx + 40, ty + 35);
          ctx.restore();
        }

        if (mem.feedbackTile !== -1 && Math.random() < 0.12) {
          mem.feedbackTile = -1;
        }
      }

      // =====================================================================
      // GENRE 7: CYBER TURBO RACING
      // =====================================================================
      else if (activeGenre === 'cyber_racing') {
        const rc = gv.racing;
        const roadLeft = 130;
        const roadRight = width - 130;
        const roadW = roadRight - roadLeft;

        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) rc.carX -= config.playerSpeed * 1.1;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) rc.carX += config.playerSpeed * 1.1;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) rc.carY -= config.playerSpeed * 0.7;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) rc.carY += config.playerSpeed * 0.7;

        if (pointerRef.current.active) {
          rc.carX += (pointerRef.current.x - 18 - rc.carX) * 0.25;
        }

        rc.carX = Math.max(roadLeft + 12, Math.min(roadRight - 48, rc.carX));
        rc.carY = Math.max(120, Math.min(height - 70, rc.carY));

        if (rc.boosting && rc.nitro > 0) {
          rc.nitro = Math.max(0, rc.nitro - 0.8);
          if (rc.nitro <= 0) rc.boosting = false;
        } else {
          rc.nitro = Math.min(100, rc.nitro + 0.18);
        }

        const baseSpeed = (rc.boosting ? 11.5 : 6.5 + levelRef.current * 0.5) * diffSpeedFactor;
        rc.roadOffset = (rc.roadOffset + baseSpeed) % 60;

        // Synthwave Roadside & Asphalt
        ctx.fillStyle = '#0b1120';
        ctx.fillRect(roadLeft, 0, roadW, height);
        ctx.strokeStyle = config.customColor;
        ctx.lineWidth = 4;
        ctx.strokeRect(roadLeft, -4, roadW, height + 8);

        // 4-Lane Dashed Dividers
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        for (let lane = 1; lane < 4; lane++) {
          const lx = roadLeft + (roadW / 4) * lane;
          for (let dashY = -60 + rc.roadOffset; dashY < height; dashY += 60) {
            ctx.beginPath();
            ctx.moveTo(lx, dashY);
            ctx.lineTo(lx, dashY + 30);
            ctx.stroke();
          }
        }

        // Spawn rival traffic & Nitro cells
        gv.spawnTimer += 0.025 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const laneIdx = Math.floor(Math.random() * 4);
          const laneX = roadLeft + laneIdx * (roadW / 4) + (roadW / 8 - 18);
          const isNitro = Math.random() > 0.82;
          rc.traffic.push({
            x: laneX,
            y: -60,
            speed: isNitro ? 4 : 2.5 + Math.random() * 2.2,
            color: isNitro ? '#22d3ee' : ['#f43f5e', '#eab308', '#a855f7'][laneIdx % 3],
            isNitro,
          });
        }

        for (let i = rc.traffic.length - 1; i >= 0; i--) {
          const tr = rc.traffic[i];
          tr.y += baseSpeed - (tr.isNitro ? 1.5 : tr.speed);

          ctx.save();
          ctx.shadowColor = tr.color;
          ctx.shadowBlur = 12;
          ctx.fillStyle = tr.color;
          if (tr.isNitro) {
            ctx.beginPath();
            ctx.arc(tr.x + 18, tr.y + 18, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#020617';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('N2O', tr.x + 18, tr.y + 22);
          } else {
            ctx.fillRect(tr.x, tr.y, 36, 56);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(tr.x + 5, tr.y + 12, 26, 16);
          }
          ctx.restore();

          if (rc.carX < tr.x + 34 && rc.carX + 36 > tr.x && rc.carY < tr.y + (tr.isNitro ? 34 : 54) && rc.carY + 56 > tr.y) {
            if (tr.isNitro) {
              rc.nitro = Math.min(100, rc.nitro + 40);
              addScore(150);
              playSound('powerup');
              spawnParticles(tr.x + 18, tr.y + 18, '#22d3ee', 12);
              rc.traffic.splice(i, 1);
            } else {
              rc.traffic.splice(i, 1);
              spawnParticles(rc.carX + 18, rc.carY + 28, '#f43f5e', 18);
              damagePlayer();
            }
          } else if (tr.y > height + 60) {
            rc.traffic.splice(i, 1);
            if (!tr.isNitro) addScore(rc.boosting ? 70 : 35);
          }
        }

        // Draw Player Race Car
        drawCustomOrFallbackHero(rc.carX, rc.carY, 36, 56, () => {
          ctx.save();
          ctx.shadowColor = rc.boosting ? '#facc15' : config.customColor;
          ctx.shadowBlur = rc.boosting ? 24 : 14;
          ctx.fillStyle = config.customColor;
          ctx.roundRect(rc.carX, rc.carY, 36, 56, 8);
          ctx.fill();
          ctx.fillStyle = '#020617';
          ctx.fillRect(rc.carX + 6, rc.carY + 14, 24, 16);
          if (rc.boosting) {
            ctx.fillStyle = '#f97316';
            ctx.fillRect(rc.carX + 8, rc.carY + 56, 6, 16);
            ctx.fillRect(rc.carX + 22, rc.carY + 56, 6, 16);
          }
          ctx.restore();
        });

        // Nitro HUD Bar
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(16, height - 26, 130, 12);
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(16, height - 26, (rc.nitro / 100) * 130, 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(`NITRO ${Math.round(rc.nitro)}%`, 20, height - 31);
      }

      // =====================================================================
      // GENRE 8: MECH BOSS ARENA
      // =====================================================================
      else if (activeGenre === 'boss_arena') {
        const p = gv.player;
        const boss = gv.boss;

        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) p.x -= config.playerSpeed;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) p.x += config.playerSpeed;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) p.y -= config.playerSpeed;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) p.y += config.playerSpeed;

        if (pointerRef.current.active) {
          p.x += (pointerRef.current.x - p.w / 2 - p.x) * 0.24;
          p.y += (pointerRef.current.y - p.h / 2 - p.y) * 0.24;
        }
        p.x = Math.max(16, Math.min(width - p.w - 16, p.x));
        p.y = Math.max(160, Math.min(height - p.h - 16, p.y));

        // Auto-cannon steady pulse + manual triple burst on Action
        if (gv.fireCooldown === 0) {
          gv.bullets.push({
            x: p.x + p.w / 2,
            y: p.y,
            vx: 0,
            vy: -config.bulletSpeed,
            radius: 4,
            color: config.customColor,
          });
          gv.fireCooldown = 14;
        }

        // Boss Movement & Attack Patterns
        boss.angle += 0.03 * diffSpeedFactor;
        boss.x += boss.vx * diffSpeedFactor;
        if (boss.x < 90 || boss.x > width - 90) boss.vx *= -1;
        boss.y = 105 + Math.sin(boss.angle) * 24;

        boss.fireTimer += 1;
        const fireInterval = Math.max(24, Math.round(52 / diffSpeedFactor) - boss.phase * 4);
        if (boss.fireTimer >= fireInterval) {
          boss.fireTimer = 0;
          const spokes = 4 + Math.min(6, boss.phase);
          for (let s = 0; s < spokes; s++) {
            const ang = boss.angle + (Math.PI * 2 * s) / spokes;
            gv.bullets.push({
              x: boss.x,
              y: boss.y,
              vx: Math.cos(ang) * 3.4 * diffSpeedFactor,
              vy: Math.sin(ang) * 3.4 * diffSpeedFactor,
              radius: 5.5,
              color: '#f43f5e',
              fromBoss: true,
            });
          }
        }

        // Draw Boss Titan
        ctx.save();
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, 50, boss.angle, boss.angle + Math.PI * 1.3);
        ctx.stroke();
        ctx.fillStyle = '#020617';
        ctx.fillRect(boss.x - 18, boss.y - 8, 36, 12);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(boss.x - 12, boss.y - 5, 8, 6);
        ctx.fillRect(boss.x + 4, boss.y - 5, 8, 6);
        ctx.restore();

        // Boss Top HP Bar
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(120, 42, width - 240, 12);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(120, 42, Math.max(0, (boss.hp / boss.maxHp) * (width - 240)), 12);
        ctx.strokeStyle = '#475569';
        ctx.strokeRect(120, 42, width - 240, 12);
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`👾 ${boss.name} — HP ${Math.max(0, boss.hp)}/${boss.maxHp}`, width / 2, 36);
        ctx.restore();

        // Draw Player Mech
        drawCustomOrFallbackHero(p.x, p.y, p.w, p.h, () => {
          ctx.save();
          ctx.shadowColor = p.shieldTimer > 0 ? '#facc15' : config.customColor;
          ctx.shadowBlur = 16;
          ctx.fillStyle = config.customColor;
          ctx.fillRect(p.x, p.y, p.w, p.h);
          if (p.shieldTimer > 0) {
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w * 0.8, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        });

        for (let i = gv.bullets.length - 1; i >= 0; i--) {
          const b = gv.bullets[i];
          b.x += b.vx;
          b.y += b.vy;

          ctx.save();
          ctx.fillStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (b.fromBoss) {
            if (b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) {
              gv.bullets.splice(i, 1);
              spawnParticles(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 14);
              damagePlayer();
              continue;
            }
          } else {
            const distToBoss = Math.hypot(b.x - boss.x, b.y - boss.y);
            if (distToBoss < 44) {
              gv.bullets.splice(i, 1);
              boss.hp -= 5;
              spawnParticles(b.x, b.y, '#facc15', 5);
              addScore(20);

              if (boss.hp <= 0) {
                const nextPhase = boss.phase + 1;
                const bossNames = ['OMEGA CORE MK-I', 'VALKYRIE TITAN II', 'VOID LEVIATHAN III', 'QUANTUM EMPEROR IV'];
                boss.phase = nextPhase;
                boss.maxHp = 260 + nextPhase * 120;
                boss.hp = boss.maxHp;
                boss.name = bossNames[(nextPhase - 1) % bossNames.length];
                levelRef.current = nextPhase;
                setLevel(nextPhase);
                addScore(600);
                playSound('powerup');
                spawnParticles(boss.x, boss.y, '#facc15', 30);
                setStatusBanner(`🏆 BOSS DEFEATED! NEXT TITAN: ${boss.name}`);
                window.setTimeout(() => setStatusBanner(''), 2000);
              }
              continue;
            }
          }

          if (b.x < -20 || b.x > width + 20 || b.y < -20 || b.y > height + 20) {
            gv.bullets.splice(i, 1);
          }
        }
      }

      // Render Explosion & Combo Particles
      for (let pIdx = gv.particles.length - 1; pIdx >= 0; pIdx--) {
        const pt = gv.particles[pIdx];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life--;
        ctx.save();
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (pt.life <= 0) gv.particles.splice(pIdx, 1);
      }

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [activeGenre, addScore, config, damagePlayer, gameState, playSound]);

  // Start / Pause / Reset
  const handleStartGame = () => {
    if (gameState === 'idle' || gameState === 'gameover') {
      initGame(activeGenre);
    }
    setGameState('playing');
    playSound('powerup');
  };

  const handlePauseGame = () => setGameState('paused');

  const handleResetGame = () => {
    initGame(activeGenre);
    setGameState('playing');
  };

  // Enhance AI Game Prompt
  const handleEnhanceGamePrompt = async () => {
    if (!aiPrompt.trim()) return;
    setIsEnhancingPrompt(true);
    try {
      const res = await enhancePrompt(aiPrompt, 'game');
      if (res?.enhancedPrompt) {
        setAiPrompt(res.enhancedPrompt);
        onNotify('Prompt Enhanced', 'Added arcade mechanics, wave scaling & visual theme cues!', 'success');
      }
    } catch {
      // ignore
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // Real Gemini AI Game Architect (Supports Hindi, Hinglish & English across all 8 genres)
  const handleGenerateGameFromPrompt = async () => {
    if (!aiPrompt.trim()) {
      onNotify('Prompt Needed', 'Type any game idea in Hindi or English first!', 'warning');
      return;
    }
    setIsGeneratingGame(true);

    const lower = aiPrompt.toLowerCase();
    let genre: GameGenre = activeGenre;
    let theme: GameConfig['theme'] = 'cyberpunk';
    let title = aiPrompt.trim().slice(0, 34);
    let speed = 7;
    let color = '#06b6d4';
    let difficulty: GameConfig['difficulty'] = 'arcade';

    if (lower.includes('race') || lower.includes('car') || lower.includes('racing') || lower.includes('bike') || lower.includes('gaadi')) {
      genre = 'cyber_racing';
      color = '#f97316';
      theme = 'synthwave';
      speed = 8;
    } else if (lower.includes('boss') || lower.includes('arena') || lower.includes('mech') || lower.includes('fight') || lower.includes('titan')) {
      genre = 'boss_arena';
      color = '#f43f5e';
      theme = 'cyberpunk';
      speed = 7;
    } else if (lower.includes('memory') || lower.includes('puzzle') || lower.includes('hack') || lower.includes('matrix') || lower.includes('dimag')) {
      genre = 'memory_matrix';
      color = '#38bdf8';
      theme = 'matrix';
    } else if (lower.includes('runner') || lower.includes('jump') || lower.includes('dash') || lower.includes('bhagne')) {
      genre = 'neon_runner';
      color = '#ec4899';
      theme = 'synthwave';
      speed = 8;
    } else if (lower.includes('brick') || lower.includes('ball') || lower.includes('paddle') || lower.includes('arkanoid')) {
      genre = 'brick_breaker';
      color = '#eab308';
      theme = 'retro8bit';
    } else if (lower.includes('snake') || lower.includes('saanp') || lower.includes('worm')) {
      genre = 'cyber_snake';
      color = '#22c55e';
      theme = 'matrix';
    } else if (lower.includes('dungeon') || lower.includes('sword') || lower.includes('rpg') || lower.includes('hero') || lower.includes('talwar')) {
      genre = 'dungeon_hero';
      color = '#8b5cf6';
      theme = 'darkfantasy';
    } else {
      genre = 'space_shooter';
      color = '#06b6d4';
      theme = 'cyberpunk';
    }

    if (lower.includes('hard') || lower.includes('nightmare') || lower.includes('fast') || lower.includes('khatarnak')) {
      difficulty = 'nightmare';
    } else if (lower.includes('easy') || lower.includes('casual') || lower.includes('kids')) {
      difficulty = 'casual';
    } else if (lower.includes('god') || lower.includes('invincible')) {
      difficulty = 'godmode';
    }

    try {
      const aiRes = await sendChatMessage(
        `Return ONLY compact JSON without markdown for an arcade game config matching user prompt: "${aiPrompt}". Allowed genre values: space_shooter, neon_runner, brick_breaker, cyber_snake, dungeon_hero, memory_matrix, cyber_racing, boss_arena. JSON keys: {"title":"...","genre":"...","customColor":"#hex","playerSpeed":7}`
      );
      const match = aiRes?.text?.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.title && typeof parsed.title === 'string') title = parsed.title.slice(0, 36);
        if (parsed.genre && GENRE_META.some((g) => g.id === parsed.genre)) genre = parsed.genre;
        if (parsed.customColor && /^#[0-9a-fA-F]{6}$/.test(parsed.customColor)) color = parsed.customColor;
        if (typeof parsed.playerSpeed === 'number') speed = Math.max(4, Math.min(12, parsed.playerSpeed));
      }
    } catch {
      // heuristic values above remain active
    }

    setActiveGenre(genre);
    setConfig((prev) => ({
      ...prev,
      genre,
      theme,
      title,
      difficulty,
      playerSpeed: speed,
      customColor: color,
    }));
    initGame(genre);
    setGameState('playing');
    setIsGeneratingGame(false);
    onNotify(
      '🎮 AI Game Built & Launched!',
      `Configured "${title}" (${genre.replace('_', ' ').toUpperCase()}) with mobile & keyboard controls!`,
      'success'
    );
  };

  // Gameplay Video Screen Recording
  const handleToggleRecordGameplay = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      onNotify('📹 Recording Finished', 'Gameplay video clip generated and ready to download in Export tab!', 'success');
    } else {
      try {
        const stream = canvas.captureStream(60);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        recordedChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          setRecordedVideoUrl(URL.createObjectURL(blob));
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecording(true);
        if (gameState !== 'playing') handleStartGame();
        onNotify('🔴 Recording Gameplay...', 'Capturing 60 FPS canvas video. Click Stop Clip when done.', 'info');
      } catch {
        onNotify('Recording Error', 'Canvas stream capture is not supported on this device browser.', 'error');
      }
    }
  };

  // Multi-Genre Standalone Playable HTML5 Game Exporter (with Mobile Touch D-Pad + Custom Sprite!)
  const handleExportStandaloneHtmlGame = () => {
    const serializedConfig = JSON.stringify({ ...config, genre: activeGenre });
    const serializedSprite = JSON.stringify(spriteGrid);

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${config.title} - Standalone HTML5 Arcade</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
    body {
      background: #050811;
      color: #f8fafc;
      font-family: system-ui, -apple-system, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      padding: 12px;
    }
    #hud {
      width: 100%;
      max-width: 640px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 14px;
      background: #0f172a;
      border: 1px solid #1e293b;
      border-radius: 14px;
      margin-bottom: 10px;
      font-family: monospace;
      font-size: 13px;
    }
    canvas {
      width: 100%;
      max-width: 640px;
      height: auto;
      aspect-ratio: 4 / 3;
      background: #070b14;
      border: 2px solid ${config.customColor};
      border-radius: 16px;
      box-shadow: 0 0 28px ${config.customColor}35;
      touch-action: none;
      display: block;
    }
    .pad-bar {
      width: 100%;
      max-width: 640px;
      margin-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .dpad { display: grid; grid-template-columns: repeat(3, 48px); grid-template-rows: repeat(2, 46px); gap: 6px; }
    .btn {
      background: #1e293b;
      color: #fff;
      border: 1px solid #334155;
      border-radius: 12px;
      font-weight: 800;
      font-size: 15px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      touch-action: manipulation;
    }
    .btn:active { background: ${config.customColor}; color: #020617; transform: scale(0.95); }
    .fire-btn {
      padding: 16px 26px;
      background: ${config.customColor};
      color: #020617;
      border-radius: 16px;
      font-size: 14px;
      font-weight: 900;
      border: none;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div id="hud">
    <div><strong>${config.title}</strong> (${activeGenre.replace('_', ' ').toUpperCase()})</div>
    <div id="stats">SCORE: 0 | LVL: 1 | ❤️ ${config.maxLives}</div>
  </div>
  <canvas id="c" width="640" height="480"></canvas>
  <div class="pad-bar">
    <div class="dpad">
      <div></div>
      <button class="btn" data-k="ArrowUp">▲</button>
      <div></div>
      <button class="btn" data-k="ArrowLeft">◀</button>
      <button class="btn" data-k="ArrowDown">▼</button>
      <button class="btn" data-k="ArrowRight">▶</button>
    </div>
    <button class="fire-btn" id="actBtn">⚡ ACTION / FIRE</button>
  </div>
  <script>
    const cfg = ${serializedConfig};
    const sprite = ${serializedSprite};
    const canvas = document.getElementById('c');
    const ctx = canvas.getContext('2d');
    const stats = document.getElementById('stats');
    const off = document.createElement('canvas'); off.width = 16; off.height = 16;
    const octx = off.getContext('2d');
    sprite.forEach((row, r) => row.forEach((col, c) => { if(col && col !== '#00000000'){ octx.fillStyle = col; octx.fillRect(c,r,1,1); } }));

    let keys = {}, ptr = { active: false, x: 320, y: 400 };
    let score = 0, lives = cfg.maxLives, level = 1;
    let p = { x: 300, y: 390, vy: 0, w: cfg.genre === 'brick_breaker' ? 96 : 36, h: cfg.genre === 'brick_breaker' ? 14 : 36 };
    let bullets = [], enemies = [], bricks = [], ball = { x: 320, y: 400, vx: 4, vy: -5 };
    let snake = [{x:10,y:10},{x:9,y:10},{x:8,y:10}], sdir = {x:1,y:0}, food = {x:16,y:12}, stimer = 0;
    let mem = { seq: [0,5,10], idx: 0, show: 0, timer: 35, active: -1 };
    let boss = { x: 320, y: 100, vx: 2.5, hp: 200, maxHp: 200 };

    if (cfg.genre === 'brick_breaker') {
      for(let r=0;r<5;r++) for(let c=0;c<8;c++) bricks.push({x:36+c*72,y:50+r*25,w:64,h:18,c:['#f43f5e','#eab308','#22c55e','#06b6d4'][r%4]});
    }

    function beep(f=520, d=0.12) {
      try {
        const ac = window._ac || (window._ac = new (window.AudioContext || window.webkitAudioContext)());
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = f; g.gain.value = 0.15;
        o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
      } catch(e){}
    }

    function action() {
      beep(660, 0.1);
      if (cfg.genre === 'neon_runner' && p.y >= 355) p.vy = -12;
      else bullets.push({ x: p.x + p.w/2, y: p.y, vx: 0, vy: -10 });
    }

    window.onkeydown = e => { keys[e.code] = true; if (e.code === 'Space') action(); };
    window.onkeyup = e => { keys[e.code] = false; };
    document.querySelectorAll('[data-k]').forEach(b => {
      const k = b.getAttribute('data-k');
      b.onpointerdown = e => { e.preventDefault(); keys[k] = true; if(k==='ArrowUp' && cfg.genre==='neon_runner') action(); };
      b.onpointerup = b.onpointerleave = () => { keys[k] = false; };
    });
    document.getElementById('actBtn').onpointerdown = e => { e.preventDefault(); action(); };

    canvas.onpointerdown = e => {
      ptr.active = true;
      const r = canvas.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) * (canvas.width / r.width);
      ptr.y = (e.clientY - r.top) * (canvas.height / r.height);
      if (cfg.genre === 'memory_matrix' && mem.show >= mem.seq.length) {
        for(let i=0;i<16;i++){
          const tx = 130 + (i%4)*100, ty = 78 + Math.floor(i/4)*85;
          if(ptr.x>=tx && ptr.x<=tx+80 && ptr.y>=ty && ptr.y<=ty+70){
            if(i === mem.seq[mem.idx]){ beep(350+i*35); score+=100; mem.idx++; if(mem.idx>=mem.seq.length){ level++; mem.seq.push(Math.floor(Math.random()*16)); mem.idx=0; mem.show=0; mem.timer=35; } }
            else { beep(140,0.3); mem.idx=0; mem.show=0; mem.timer=35; }
          }
        }
      } else action();
    };
    canvas.onpointermove = e => {
      if(!ptr.active) return;
      const r = canvas.getBoundingClientRect();
      ptr.x = (e.clientX - r.left) * (canvas.width / r.width);
      ptr.y = (e.clientY - r.top) * (canvas.height / r.height);
    };
    window.onpointerup = () => { ptr.active = false; };

    function loop() {
      ctx.fillStyle = '#070b14'; ctx.fillRect(0,0,640,480);
      stats.textContent = 'SCORE: ' + score + ' | LVL: ' + level + ' | ❤️ ' + lives;

      if (cfg.genre === 'memory_matrix') {
        if (mem.show < mem.seq.length) {
          mem.timer--;
          if (mem.timer <= 0) {
            if (mem.active !== -1) { mem.active = -1; mem.timer = 10; mem.show++; }
            else { mem.active = mem.seq[mem.show]; beep(320 + mem.active*35); mem.timer = 28; }
          }
        }
        for(let i=0;i<16;i++){
          const tx = 130 + (i%4)*100, ty = 78 + Math.floor(i/4)*85;
          ctx.fillStyle = mem.active === i ? cfg.customColor : '#0f172a';
          ctx.strokeStyle = cfg.customColor; ctx.fillRect(tx,ty,80,70); ctx.strokeRect(tx,ty,80,70);
        }
        requestAnimationFrame(loop); return;
      }

      if (cfg.genre === 'cyber_snake') {
        if (keys.ArrowUp && !sdir.y) sdir={x:0,y:-1};
        if (keys.ArrowDown && !sdir.y) sdir={x:0,y:1};
        if (keys.ArrowLeft && !sdir.x) sdir={x:-1,y:0};
        if (keys.ArrowRight && !sdir.x) sdir={x:1,y:0};
        if (++stimer > 6) {
          stimer = 0;
          const hx = (snake[0].x + sdir.x + 32) % 32, hy = (snake[0].y + sdir.y + 24) % 24;
          snake.unshift({x:hx,y:hy});
          if (hx===food.x && hy===food.y) { score+=100; beep(880); food={x:Math.floor(Math.random()*28)+2,y:Math.floor(Math.random()*20)+2}; }
          else snake.pop();
        }
        ctx.fillStyle = '#f43f5e'; ctx.fillRect(food.x*20+2,food.y*20+2,16,16);
        snake.forEach((s,i)=>{ ctx.fillStyle = i?cfg.customColor:'#fff'; ctx.fillRect(s.x*20+1,s.y*20+1,18,18); });
        requestAnimationFrame(loop); return;
      }

      if (keys.ArrowLeft) p.x -= cfg.playerSpeed;
      if (keys.ArrowRight) p.x += cfg.playerSpeed;
      if (cfg.genre !== 'neon_runner' && cfg.genre !== 'brick_breaker') {
        if (keys.ArrowUp) p.y -= cfg.playerSpeed;
        if (keys.ArrowDown) p.y += cfg.playerSpeed;
      }
      if (ptr.active) { p.x += (ptr.x - p.w/2 - p.x)*0.25; if(cfg.genre==='space_shooter'||cfg.genre==='boss_arena'||cfg.genre==='dungeon_hero') p.y += (ptr.y - p.h/2 - p.y)*0.25; }
      p.x = Math.max(12, Math.min(628 - p.w, p.x));

      if (cfg.genre === 'neon_runner') {
        p.vy += 0.6; p.y += p.vy;
        if (p.y > 364) { p.y = 364; p.vy = 0; }
        ctx.fillStyle = cfg.customColor; ctx.fillRect(0, 400, 640, 3);
      }

      if (cfg.useCustomSprite && cfg.genre !== 'brick_breaker') {
        ctx.imageSmoothingEnabled = false; ctx.drawImage(off, p.x, p.y, p.w, p.h);
      } else {
        ctx.fillStyle = cfg.customColor; ctx.fillRect(p.x, p.y, p.w, p.h);
      }

      if (cfg.genre === 'brick_breaker') {
        ball.x += ball.vx; ball.y += ball.vy;
        if (ball.x < 8 || ball.x > 632) ball.vx *= -1;
        if (ball.y < 8 || (ball.y > p.y - 8 && ball.x > p.x && ball.x < p.x + p.w)) ball.vy *= -1;
        if (ball.y > 480) { ball.x = 320; ball.y = 380; ball.vy = -5; }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ball.x,ball.y,7,0,7); ctx.fill();
        for(let i=bricks.length-1;i>=0;i--){
          const br = bricks[i]; ctx.fillStyle = br.c; ctx.fillRect(br.x,br.y,br.w,br.h);
          if(ball.x>br.x && ball.x<br.x+br.w && ball.y>br.y && ball.y<br.y+br.h){ bricks.splice(i,1); ball.vy*=-1; score+=50; beep(740); }
        }
        requestAnimationFrame(loop); return;
      }

      if (cfg.genre === 'boss_arena') {
        boss.x += boss.vx; if(boss.x<80||boss.x>560) boss.vx*=-1;
        ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.arc(boss.x,boss.y,38,0,7); ctx.fill();
        ctx.fillStyle = '#22c55e'; ctx.fillRect(170, 20, (boss.hp/boss.maxHp)*300, 8);
      }

      if (Math.random() < 0.035) {
        enemies.push({ x: cfg.genre==='neon_runner' ? 650 : Math.random()*580+20, y: cfg.genre==='neon_runner' ? 368 : -30, vx: cfg.genre==='neon_runner' ? -6 : 0, vy: cfg.genre==='neon_runner' ? 0 : 3.5 });
      }
      for(let i=bullets.length-1;i>=0;i--){
        const b = bullets[i]; b.y += b.vy; ctx.fillStyle = '#38bdf8'; ctx.fillRect(b.x-2,b.y,4,10);
        if (cfg.genre==='boss_arena' && Math.hypot(b.x-boss.x,b.y-boss.y)<40){ bullets.splice(i,1); boss.hp-=5; score+=25; if(boss.hp<=0){ level++; boss.maxHp+=100; boss.hp=boss.maxHp; score+=500; beep(980,0.25); } continue; }
        if(b.y<0) bullets.splice(i,1);
      }
      for(let i=enemies.length-1;i>=0;i--){
        const e = enemies[i]; e.x += e.vx; e.y += e.vy;
        ctx.fillStyle = '#f43f5e'; ctx.fillRect(e.x,e.y,28,32);
        for(let j=bullets.length-1;j>=0;j--){
          const b = bullets[j];
          if(b.x>e.x && b.x<e.x+28 && b.y>e.y && b.y<e.y+32){ enemies.splice(i,1); bullets.splice(j,1); score+=100; beep(420); break; }
        }
        if(enemies[i] && (e.y>500 || e.x<-40)) { enemies.splice(i,1); score+=15; }
      }
      requestAnimationFrame(loop);
    }
    loop();
  </script>
</body>
</html>`;

    safeDownloadMedia(
      htmlContent,
      `${config.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${activeGenre}.html`,
      { mimeType: 'text/html', onNotify }
    );
  };

  // Export Custom 16x16 Pixel Sprite as High-Res PNG
  const handleExportSpritePng = () => {
    const out = document.createElement('canvas');
    out.width = 256;
    out.height = 256;
    const octx = out.getContext('2d');
    if (octx && spriteCanvasRef.current) {
      octx.imageSmoothingEnabled = false;
      octx.drawImage(spriteCanvasRef.current, 0, 0, 256, 256);
      safeDownloadMedia(out.toDataURL('image/png'), `custom_sprite_16x16_${Date.now()}.png`, {
        type: 'image',
        onNotify,
      });
    }
  };

  // Save Game Project to Projects Hub
  const handleSaveToProjectsHub = () => {
    try {
      const saved = localStorage.getItem('icallog_user_projects_v1');
      const projects: ProjectItem[] = saved ? JSON.parse(saved) : [];
      const newProj: ProjectItem = {
        id: config.id,
        title: config.title,
        description: `Interactive ${activeGenre.toUpperCase()} Game with mobile D-Pad, custom sprite & chiptune synth.`,
        category: 'general',
        isPinned: true,
        activeTool: 'game_studio',
        subTool: activeGenre,
        content: JSON.stringify({ config: { ...config, genre: activeGenre }, spriteGrid }),
        tags: ['game', activeGenre, config.theme, 'mobile_ready'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      projects.unshift(newProj);
      localStorage.setItem('icallog_user_projects_v1', JSON.stringify(projects));
      onNotify('💾 Game Project Saved', `"${config.title}" saved to Projects Hub!`, 'success');
    } catch {
      onNotify('Save Failed', 'Could not save game project to local storage.', 'error');
    }
  };

  const paintSpriteCell = (rIdx: number, cIdx: number) => {
    setSpriteGrid((prev) =>
      prev.map((r, ri) =>
        r.map((c, ci) => (ri === rIdx && ci === cIdx ? (brushMode === 'draw' ? selectedColor : '#00000000') : c))
      )
    );
    if (!config.useCustomSprite) {
      setConfig((prev) => ({ ...prev, useCustomSprite: true }));
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* 1. Header Banner */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950/80 to-slate-900 border border-indigo-500/30 shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-cyan-300 font-mono">
              <Gamepad2 className="w-4 h-4 text-cyan-400" />
              <span>AI Game Maker & 8-Mode Arcade Engine</span>
              <span>·</span>
              <span>Mobile Touch D-Pad + Canvas Drag</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white font-['Syne'] tracking-tight">
              AI Game Studio & Standalone HTML5 Builder
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Play, customize, and export 8 complete arcade genres—now including Memory Matrix, Cyber Racing, and Boss Arena—with full mobile touch D-Pad, finger-drag steering, custom 16x16 pixel sprites, and 8-bit chiptune BGM.
            </p>
          </div>

          {/* Sub-Tabs Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/90 p-1.5 rounded-2xl border border-slate-800">
            {[
              { id: 'arcade', label: 'Arcade Play', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
              { id: 'editor', label: 'Physics & Rules', icon: <Sliders className="w-3.5 h-3.5" /> },
              { id: 'sprites', label: '16x16 Sprites', icon: <Palette className="w-3.5 h-3.5" /> },
              { id: 'audio', label: '8-Bit BGM & SFX', icon: <Music className="w-3.5 h-3.5" /> },
              { id: 'export', label: 'Export .HTML', icon: <Download className="w-3.5 h-3.5" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  subTab === t.id
                    ? 'bg-cyan-500 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* AI Game Prompt Architect Bar */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleGenerateGameFromPrompt();
            }}
            placeholder="AI Game Prompt (Hindi/English): e.g. 'Neon highway car racing game with turbo' or 'Hard boss mech battle'..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEnhanceGamePrompt}
              disabled={isEnhancingPrompt || !aiPrompt.trim()}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isEnhancingPrompt ? 'animate-spin' : ''}`} />
              <span>Enhance</span>
            </button>
            <button
              type="button"
              onClick={handleGenerateGameFromPrompt}
              disabled={isGeneratingGame}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Wand2 className={`w-3.5 h-3.5 ${isGeneratingGame ? 'animate-spin' : ''}`} />
              <span>{isGeneratingGame ? 'Building Game...' : 'Build & Play AI Game'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUBTAB 1: 8-GENRE ARCADE STAGE + MOBILE TOUCH D-PAD                       */}
      {/* ========================================================================= */}
      {subTab === 'arcade' && (
        <div className="space-y-4">
          {/* 8 Playable Genres Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {GENRE_META.map((g) => {
              const isSelected = activeGenre === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    setActiveGenre(g.id);
                    setConfig((prev) => ({
                      ...prev,
                      genre: g.id,
                      title: `${g.label} 2099`,
                      customColor: g.defaultColor,
                    }));
                    initGame(g.id);
                    setGameState('playing');
                  }}
                  className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer min-h-[64px] flex flex-col justify-between ${
                    isSelected
                      ? 'bg-slate-900 border-cyan-400 text-white shadow-lg shadow-cyan-950/40'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">{g.emoji}</span>
                    {isSelected && <span className="text-[10px] font-mono text-cyan-400 font-bold">ACTIVE</span>}
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight truncate">{g.label}</div>
                    <div className="text-[10px] text-slate-500 truncate">{g.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Main Game Canvas + Mobile Touch Ergonomic Controls (8 Cols) */}
            <div className="lg:col-span-8 space-y-3">
              {/* Top Tidy HUD Header (Never obscures active playfield!) */}
              <div className="px-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 font-mono tabular-nums text-xs">
                  <span className="text-white font-bold">SCORE: <strong className="text-cyan-400">{score}</strong></span>
                  <span className="text-slate-400">BEST: <strong className="text-amber-400">{highScore}</strong></span>
                  <span className="text-slate-400">LVL: <strong className="text-emerald-400">{level}</strong></span>
                  <span className="text-rose-400 font-bold flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 fill-rose-500" />
                    {config.difficulty === 'godmode' ? '∞ GOD' : lives}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => (gameState === 'playing' ? handlePauseGame() : handleStartGame())}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer"
                  >
                    {gameState === 'playing' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-slate-950" />}
                    <span>{gameState === 'playing' ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    onClick={handleResetGame}
                    className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Restart Game"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setConfig((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
                    className={`p-1.5 rounded-xl border text-xs cursor-pointer ${
                      config.soundEnabled ? 'bg-slate-800 border-slate-700 text-cyan-300' : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                    title="Toggle Sound Effects"
                  >
                    {config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setConfig((prev) => ({ ...prev, bgmEnabled: !prev.bgmEnabled }))}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      config.bgmEnabled ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                    title="Toggle 8-Bit Chiptune BGM"
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>BGM</span>
                  </button>
                  <button
                    onClick={handleToggleRecordGameplay}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      isRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 text-rose-400" />
                    <span>{isRecording ? 'Stop Clip' : 'Rec'}</span>
                  </button>
                </div>
              </div>

              {/* Interactive Canvas Stage (Supports Direct Finger Touch-Drag & Tap!) */}
              <div className="relative rounded-3xl bg-slate-950 border border-slate-800 p-2 shadow-2xl overflow-hidden flex flex-col items-center">
                {statusBanner && (
                  <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-xl bg-slate-900/95 border border-amber-400 text-amber-300 font-mono font-bold text-xs shadow-lg pointer-events-none">
                    {statusBanner}
                  </div>
                )}

                <canvas
                  ref={canvasRef}
                  width={640}
                  height={480}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pointerRef.current.active = true;
                    updateCanvasPointer(e, true);
                  }}
                  onPointerMove={(e) => {
                    if (pointerRef.current.active) updateCanvasPointer(e, false);
                  }}
                  onPointerUp={() => {
                    pointerRef.current.active = false;
                  }}
                  onPointerCancel={() => {
                    pointerRef.current.active = false;
                  }}
                  className="w-full max-w-full h-auto aspect-[4/3] rounded-2xl bg-[#070b14] cursor-crosshair touch-none select-none"
                />

                {/* Title Menu / Pause / Game Over Overlay */}
                {gameState !== 'playing' && (
                  <div className="absolute inset-2 rounded-2xl bg-slate-950/85 flex flex-col items-center justify-center text-center p-6 space-y-4 z-10">
                    <div className="text-4xl">
                      {gameState === 'gameover' ? '💀' : GENRE_META.find((g) => g.id === activeGenre)?.emoji}
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-xl sm:text-2xl font-black text-white font-['Syne']">
                        {gameState === 'gameover' ? 'GAME OVER' : gameState === 'paused' ? 'GAME PAUSED' : config.title}
                      </h2>
                      <p className="text-xs text-slate-300 max-w-md">
                        {gameState === 'gameover'
                          ? `Final Score: ${score} · Best Score: ${highScore} · Reached Level ${level}`
                          : 'Use Keyboard (WASD / Arrows + Space), Touch-Drag directly on the screen, or use the Mobile Arcade D-Pad below!'}
                      </p>
                    </div>
                    <button
                      onClick={handleStartGame}
                      className="px-7 py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-sm shadow-xl flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>{gameState === 'gameover' ? 'Play Again' : gameState === 'paused' ? 'Resume Game' : 'Start Game'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Ergonomic Mobile & Tablet Virtual Arcade Controller Deck (>=44x44px Hitboxes) */}
              <div className="p-4 rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-4 select-none">
                {/* 4-Way Thumb D-Pad */}
                <div className="flex items-center gap-3">
                  <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
                    <div />
                    <button
                      type="button"
                      aria-label="Move Up"
                      onPointerDown={(e) => { e.preventDefault(); setVirtualKey('ArrowUp', true); }}
                      onPointerUp={() => setVirtualKey('ArrowUp', false)}
                      onPointerLeave={() => setVirtualKey('ArrowUp', false)}
                      onPointerCancel={() => setVirtualKey('ArrowUp', false)}
                      className="min-w-[48px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
                    >
                      <ArrowUp className="w-5 h-5" />
                    </button>
                    <div />
                    <button
                      type="button"
                      aria-label="Move Left"
                      onPointerDown={(e) => { e.preventDefault(); setVirtualKey('ArrowLeft', true); }}
                      onPointerUp={() => setVirtualKey('ArrowLeft', false)}
                      onPointerLeave={() => setVirtualKey('ArrowLeft', false)}
                      onPointerCancel={() => setVirtualKey('ArrowLeft', false)}
                      className="min-w-[48px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move Down"
                      onPointerDown={(e) => { e.preventDefault(); setVirtualKey('ArrowDown', true); }}
                      onPointerUp={() => setVirtualKey('ArrowDown', false)}
                      onPointerLeave={() => setVirtualKey('ArrowDown', false)}
                      onPointerCancel={() => setVirtualKey('ArrowDown', false)}
                      className="min-w-[48px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
                    >
                      <ArrowDown className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move Right"
                      onPointerDown={(e) => { e.preventDefault(); setVirtualKey('ArrowRight', true); }}
                      onPointerUp={() => setVirtualKey('ArrowRight', false)}
                      onPointerLeave={() => setVirtualKey('ArrowRight', false)}
                      onPointerCancel={() => setVirtualKey('ArrowRight', false)}
                      className="min-w-[48px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-400 max-w-[140px]">
                    <div className="text-slate-200 font-bold flex items-center gap-1">
                      <Smartphone className="w-3.5 h-3.5 text-cyan-400" /> Touch Ready
                    </div>
                    <span>Hold D-Pad or drag finger directly on game screen</span>
                  </div>
                </div>

                {/* Primary & Secondary Arcade Action Pads */}
                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      gameVariables.current.player.shieldTimer = 45;
                      if (activeGenre === 'cyber_racing') gameVariables.current.racing.boosting = true;
                      playSound('powerup');
                    }}
                    onPointerUp={() => {
                      gameVariables.current.racing.boosting = false;
                    }}
                    className="min-h-[52px] px-4 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 border border-amber-400/50 text-amber-300 font-black text-xs flex items-center gap-1.5 touch-none cursor-pointer"
                  >
                    <Shield className="w-4 h-4" />
                    <span>{activeGenre === 'cyber_racing' ? 'NITRO' : 'SHIELD'}</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      triggerPrimaryAction();
                    }}
                    onPointerUp={() => {
                      gameVariables.current.racing.boosting = false;
                    }}
                    className="min-h-[52px] px-6 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 active:scale-95 text-white font-black text-xs sm:text-sm shadow-lg shadow-cyan-950/50 flex items-center gap-2 touch-none cursor-pointer"
                  >
                    <Zap className="w-4 h-4 fill-white" />
                    <span>
                      {activeGenre === 'neon_runner'
                        ? 'JUMP'
                        : activeGenre === 'dungeon_hero'
                        ? 'SLASH'
                        : activeGenre === 'memory_matrix'
                        ? 'SELECT'
                        : activeGenre === 'cyber_racing'
                        ? 'TURBO'
                        : 'FIRE'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Sidebar: Live Mechanics Tuners & Standalone Export (4 Cols) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    <span>Live Gameplay Tuners</span>
                  </h3>
                  <span className="text-xs font-mono text-slate-400 capitalize">{config.difficulty}</span>
                </div>

                {/* Difficulty Selector */}
                <div className="grid grid-cols-4 gap-1.5">
                  {(['casual', 'arcade', 'nightmare', 'godmode'] as const).map((diff) => (
                    <button
                      key={diff}
                      onClick={() => setConfig((prev) => ({ ...prev, difficulty: diff }))}
                      className={`py-2 rounded-xl text-[11px] font-bold capitalize border transition-all cursor-pointer ${
                        config.difficulty === diff
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {diff === 'godmode' ? 'God' : diff}
                    </button>
                  ))}
                </div>

                {/* Player Speed */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Hero Speed</span>
                    <span className="font-mono tabular-nums text-white">{config.playerSpeed}</span>
                  </div>
                  <input
                    type="range"
                    min="4"
                    max="14"
                    value={config.playerSpeed}
                    onChange={(e) => setConfig({ ...config, playerSpeed: parseInt(e.target.value, 10) })}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Enemy Spawn Rate */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Enemy Wave Density</span>
                    <span className="font-mono tabular-nums text-white">{config.enemySpawnRate.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="3.0"
                    step="0.1"
                    value={config.enemySpawnRate}
                    onChange={(e) => setConfig({ ...config, enemySpawnRate: parseFloat(e.target.value) })}
                    className="w-full accent-indigo-400 cursor-pointer"
                  />
                </div>

                {/* Max Lives */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Starting Hearts</span>
                    <span className="font-mono tabular-nums text-white">{config.maxLives}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="9"
                    value={config.maxLives}
                    onChange={(e) => {
                      const v = parseInt(e.target.value, 10);
                      setConfig({ ...config, maxLives: v });
                      livesRef.current = v;
                      setLives(v);
                    }}
                    className="w-full accent-rose-400 cursor-pointer"
                  />
                </div>

                {/* Use Custom Pixel Sprite Toggle */}
                <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-white">Use Custom 16x16 Pixel Sprite</div>
                    <div className="text-[10px] text-slate-400">Render your drawn pixel hero inside game</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.useCustomSprite}
                    onChange={(e) => setConfig({ ...config, useCustomSprite: e.target.checked })}
                    className="w-4 h-4 accent-cyan-500"
                  />
                </label>

                {/* Neon Energy Theme */}
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <label className="text-xs text-slate-400 block">Neon Energy Theme</label>
                  <div className="flex items-center gap-2.5">
                    {['#06b6d4', '#ec4899', '#22c55e', '#eab308', '#8b5cf6', '#f97316', '#f43f5e'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setConfig({ ...config, customColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          config.customColor === c ? 'scale-125 ring-2 ring-white' : 'opacity-75'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Quick Export & Save */}
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-2">
                  <Save className="w-4 h-4 text-cyan-400" />
                  <span>Save & Export Playable Game</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  Exports the active <strong>{activeGenre.replace('_', ' ')}</strong> game with mobile touch D-Pad and sound into one offline `.HTML` file.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={handleExportStandaloneHtmlGame}
                    className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Standalone .HTML</span>
                  </button>
                  <button
                    onClick={handleSaveToProjectsHub}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FolderKanban className="w-4 h-4 text-cyan-400" />
                    <span>Save to Projects Hub</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 2: PHYSICS & MECHANICS ARCHITECT                                   */}
      {/* ========================================================================= */}
      {subTab === 'editor' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Sliders className="w-5 h-5 text-cyan-400" />
                <span>Deep Game Mechanics & Physics Architect</span>
              </h3>
              <p className="text-xs text-slate-400">
                Fine-tune gravity, projectile velocity, score multipliers, visual atmosphere, and difficulty curves.
              </p>
            </div>
            <button
              onClick={() => {
                initGame(activeGenre);
                setSubTab('arcade');
                setGameState('playing');
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>Apply & Test Play</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-cyan-300">01. Game Identity & World</h4>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 block">Game Title</label>
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => setConfig({ ...config, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 block">World Atmosphere</label>
                <select
                  value={config.theme}
                  onChange={(e) => setConfig({ ...config, theme: e.target.value as GameConfig['theme'] })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs"
                >
                  <option value="cyberpunk">Cyberpunk Midnight</option>
                  <option value="synthwave">Synthwave Outrun</option>
                  <option value="matrix">Matrix Cyber Grid</option>
                  <option value="retro8bit">Retro 8-Bit Arcade</option>
                  <option value="darkfantasy">Dark Dungeon Obsidian</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 block">Difficulty Mode</label>
                <select
                  value={config.difficulty}
                  onChange={(e) => setConfig({ ...config, difficulty: e.target.value as GameConfig['difficulty'] })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs"
                >
                  <option value="casual">Casual (Relaxed + Extra Hearts)</option>
                  <option value="arcade">Arcade (Balanced Standard)</option>
                  <option value="nightmare">Nightmare (1.45x Speed + 2x Score)</option>
                  <option value="godmode">God Mode (Invincible Shield)</option>
                </select>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-amber-300">02. Physics & Velocities</h4>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Projectile Velocity</span>
                  <span className="font-mono tabular-nums text-white">{config.bulletSpeed} px/f</span>
                </div>
                <input
                  type="range"
                  min="6"
                  max="24"
                  value={config.bulletSpeed}
                  onChange={(e) => setConfig({ ...config, bulletSpeed: parseInt(e.target.value, 10) })}
                  className="w-full accent-amber-400"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Runner Gravity Pull</span>
                  <span className="font-mono tabular-nums text-white">{config.gravity}</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="1.5"
                  step="0.1"
                  value={config.gravity}
                  onChange={(e) => setConfig({ ...config, gravity: parseFloat(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
              <h4 className="text-xs font-bold text-emerald-300">03. Scoring & Leaderboard</h4>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Score Multiplier</span>
                  <span className="font-mono tabular-nums text-white">{config.scoreMultiplier}x</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={config.scoreMultiplier}
                  onChange={(e) => setConfig({ ...config, scoreMultiplier: parseInt(e.target.value, 10) })}
                  className="w-full accent-emerald-400"
                />
              </div>
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-400" /> High Scores Across Genres
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums">
                  {GENRE_META.map((g) => (
                    <div key={g.id} className="flex justify-between text-slate-400">
                      <span className="truncate">{g.emoji} {g.label.split(' ')[0]}</span>
                      <span className="text-cyan-300 font-bold">{highScores[g.id] || 0}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 3: 16x16 PIXEL SPRITE MAKER (LIVE IN-GAME SYNC)                    */}
      {/* ========================================================================= */}
      {subTab === 'sprites' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Palette className="w-5 h-5 text-pink-400" />
                <span>16x16 Pixel Hero Maker (Live In-Game Sprite)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Paint with finger or mouse—your custom sprite immediately renders as your playable character in Arcade mode!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ship', label: '🚀 Ship' },
                { id: 'racer', label: '🏎️ Racer' },
                { id: 'knight', label: '⚔️ Knight' },
                { id: 'mech', label: '👾 Mech' },
              ].map((pr) => (
                <button
                  key={pr.id}
                  onClick={() => {
                    setSpriteGrid(createPresetSprite(pr.id as 'ship' | 'racer' | 'knight' | 'mech'));
                    setConfig((prev) => ({ ...prev, useCustomSprite: true }));
                    onNotify('Sprite Loaded', `Applied ${pr.label} pixel art into live game!`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 font-bold cursor-pointer"
                >
                  {pr.label}
                </button>
              ))}
              <button
                onClick={() =>
                  setSpriteGrid(
                    Array(16)
                      .fill(null)
                      .map(() => Array(16).fill('#00000000'))
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-rose-300 font-bold cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>

          <div
            className="flex flex-col md:flex-row items-center justify-center gap-8 py-2"
            onPointerUp={() => setIsPaintingSprite(false)}
          >
            {/* Touch-Friendly 16x16 Pixel Canvas */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl touch-none">
              <div className="grid grid-cols-16 gap-[1px] bg-slate-800 p-1 rounded-lg">
                {spriteGrid.map((row, rIdx) =>
                  row.map((color, cIdx) => (
                    <div
                      key={`${rIdx}-${cIdx}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setIsPaintingSprite(true);
                        paintSpriteCell(rIdx, cIdx);
                      }}
                      onPointerEnter={() => {
                        if (isPaintingSprite) paintSpriteCell(rIdx, cIdx);
                      }}
                      style={{ backgroundColor: color === '#00000000' ? '#0f172a' : color }}
                      className="w-4 h-4 sm:w-5 sm:h-5 cursor-pointer hover:opacity-80"
                    />
                  ))
                )}
              </div>
            </div>

            {/* Brush Tools, Palette & Export */}
            <div className="space-y-4 max-w-xs w-full">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setBrushMode('draw')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    brushMode === 'draw' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Brush
                </button>
                <button
                  onClick={() => setBrushMode('erase')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    brushMode === 'erase' ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Eraser
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[
                  '#06b6d4', '#38bdf8', '#8b5cf6', '#ec4899', '#f43f5e',
                  '#f97316', '#f59e0b', '#eab308', '#22c55e', '#10b981',
                  '#ffffff', '#cbd5e1', '#64748b', '#1e293b', '#000000',
                ].map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setSelectedColor(c);
                      setBrushMode('draw');
                    }}
                    style={{ backgroundColor: c }}
                    className={`h-8 rounded-lg transition-transform cursor-pointer ${
                      selectedColor === c ? 'scale-110 ring-2 ring-white' : 'opacity-85'
                    }`}
                  />
                ))}
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={() => {
                    setConfig((prev) => ({ ...prev, useCustomSprite: true }));
                    setSubTab('arcade');
                    handleStartGame();
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-black text-xs cursor-pointer"
                >
                  Use Sprite & Play Now
                </button>
                <button
                  onClick={handleExportSpritePng}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Export Sprite (.PNG)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 4: 8-BIT CHIPTUNE BGM & SFX SYNTHESIZER                            */}
      {/* ========================================================================= */}
      {subTab === 'audio' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Music className="w-5 h-5 text-amber-400" />
                <span>8-Bit Chiptune BGM Sequencer & SFX Pads</span>
              </h3>
              <p className="text-xs text-slate-400">
                Real-time Web Audio oscillator sound effects and looping chiptune arcade soundtrack—zero external MP3s required.
              </p>
            </div>

            <button
              onClick={() => setConfig((prev) => ({ ...prev, bgmEnabled: !prev.bgmEnabled, soundEnabled: true }))}
              className={`px-5 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 cursor-pointer ${
                config.bgmEnabled
                  ? 'bg-amber-500 text-slate-950 shadow-lg'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              <Music className="w-4 h-4" />
              <span>{config.bgmEnabled ? 'Stop 8-Bit BGM Loop' : 'Play 8-Bit BGM Loop'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { type: 'laser', label: 'Laser Blast Zap', emoji: '🔫', desc: 'Sawtooth frequency sweep', bpm: 132 },
              { type: 'jump', label: 'Parkour Jump Chime', emoji: '🦘', desc: 'Square upward ramp', bpm: 128 },
              { type: 'coin', label: 'Coin / Node Pickup', emoji: '🪙', desc: 'Dual harmonic chime', bpm: 140 },
              { type: 'explosion', label: 'Boss Explosion Boom', emoji: '💥', desc: 'Triangle bass rumble', bpm: 110 },
              { type: 'powerup', label: 'Level-Up Fanfare', emoji: '⭐', desc: '4-note major arpeggio', bpm: 136 },
              { type: 'gameover', label: 'Game Over Drop', emoji: '💀', desc: 'Chromatic descend', bpm: 96 },
            ].map((sfx) => (
              <div
                key={sfx.type}
                className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-2xl mb-1">{sfx.emoji}</div>
                    <div className="text-xs font-bold text-white">{sfx.label}</div>
                    <div className="text-[11px] text-slate-400">{sfx.desc}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => playSound(sfx.type as Parameters<typeof playSound>[0])}
                    className="flex-1 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-cyan-300" />
                    <span>Test SFX</span>
                  </button>
                  <button
                    onClick={() => {
                      const wav = generateSyntheticWavBlob(`sfx_${sfx.type}`, 2, sfx.bpm);
                      safeDownloadMedia(wav, `icallog_sfx_${sfx.type}.wav`, { type: 'audio', onNotify });
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>.WAV</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 5: UNIVERSAL STANDALONE EXPORTER & JSON BUNDLE LOADER              */}
      {/* ========================================================================= */}
      {subTab === 'export' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Download className="w-5 h-5 text-emerald-400" />
                <span>Universal Standalone Game Exporter</span>
              </h3>
              <p className="text-xs text-slate-400">
                Export playable offline HTML5 games (with mobile D-Pad & custom sprites), save/load JSON project bundles, or download recorded gameplay clips.
              </p>
            </div>

            <button
              onClick={() => importJsonInputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import .JSON Project</span>
              <input
                ref={importJsonInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const parsed = JSON.parse(String(reader.result));
                      const nextCfg = parsed.config || parsed;
                      if (nextCfg.genre) setActiveGenre(nextCfg.genre);
                      setConfig((prev) => ({ ...prev, ...nextCfg }));
                      if (Array.isArray(parsed.spriteGrid)) setSpriteGrid(parsed.spriteGrid);
                      onNotify('Project Loaded', `Restored "${nextCfg.title || file.name}" into Game Studio!`, 'success');
                    } catch {
                      onNotify('Invalid JSON', 'Selected file is not a valid game project bundle.', 'error');
                    }
                  };
                  reader.readAsText(file);
                }}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-2xl mb-2">🌐</div>
                <h4 className="text-sm font-bold text-white">Standalone HTML5 ({activeGenre.replace('_', ' ')})</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Single-file playable game with your active genre rules, custom 16x16 sprite, Web Audio synth, and mobile touch D-Pad.
                </p>
              </div>
              <button
                onClick={handleExportStandaloneHtmlGame}
                className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Playable .HTML</span>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-2xl mb-2">📦</div>
                <h4 className="text-sm font-bold text-white">Game Project Bundle (.json)</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Saves physics parameters, difficulty settings, and your custom 16x16 sprite matrix for reloading anytime.
                </p>
              </div>
              <button
                onClick={() => {
                  const bundle = JSON.stringify({ config: { ...config, genre: activeGenre }, spriteGrid }, null, 2);
                  safeDownloadMedia(bundle, `${config.id}_bundle.json`, {
                    mimeType: 'application/json',
                    onNotify,
                  });
                }}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Code className="w-4 h-4" />
                <span>Export JSON Bundle</span>
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-2xl mb-2">📹</div>
                <h4 className="text-sm font-bold text-white">Recorded Gameplay Clip (.webm)</h4>
                <p className="text-xs text-slate-400 mt-1">
                  {recordedVideoUrl ? '60 FPS gameplay clip is ready to download!' : 'Record live gameplay from the Arcade stage.'}
                </p>
              </div>
              {recordedVideoUrl ? (
                <button
                  onClick={() => {
                    safeDownloadMedia(recordedVideoUrl, `gameplay_${activeGenre}_${Date.now()}.webm`, {
                      mimeType: 'video/webm',
                      onNotify,
                    });
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Video Clip</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    setSubTab('arcade');
                    handleToggleRecordGameplay();
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4 text-rose-400" />
                  <span>Record In Arcade</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
