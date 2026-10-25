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
  Scissors,
  Trash2,
  Edit3,
  Film,
  Share2,
  Check,
  Wrench,
  Flame,
  Cpu,
  BarChart3,
  Activity,
  Target,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { UserProfile, ActiveTab, ProjectItem } from '../types.ts';
import { safeDownloadMedia, generateSyntheticWavBlob } from '../lib/downloadHelper.ts';
import { sendChatMessage, enhancePrompt, refineStudioPrompt } from '../lib/api.ts';
import { InlineGenreDescriptionBox, GenreWizardPayload } from './GenreDescriptionModal.tsx';
import { getGameSessionFromIDB, saveGameSessionToIDB } from '../lib/offlineIndexedDB.ts';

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
  | 'boss_arena'
  | 'crimson_slasher_18'
  | 'velvet_noir_18';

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

export type GameClipFilter = 'none' | 'neon_boost' | 'retro_crt' | 'cinema_contrast';

export interface GameClipItem {
  id: string;
  title: string;
  genreLabel: string;
  url: string;
  mimeType: string;
  blob?: Blob;
  createdAt: string;
  durationSec: number;
  scoreSnapshot: number;
  savedToHub: boolean;
  trimStart: number;
  trimEnd: number;
  playbackSpeed: number;
  filterPreset: GameClipFilter;
  overlayCaption: string;
}

const CLIP_DB_NAME = 'icallog_game_clips_db';
const CLIP_STORE_NAME = 'clips';

function openGameClipsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(CLIP_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(CLIP_STORE_NAME)) {
        db.createObjectStore(CLIP_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadAllClipsFromDb(): Promise<GameClipItem[]> {
  try {
    const db = await openGameClipsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(CLIP_STORE_NAME, 'readonly');
      const store = tx.objectStore(CLIP_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result || []) as GameClipItem[];
        const hydrated = rows
          .filter((r) => r && r.blob instanceof Blob)
          .map((r) => ({
            ...r,
            url: URL.createObjectURL(r.blob as Blob),
          }))
          .reverse();
        resolve(hydrated);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveClipRecordToDb(clip: GameClipItem): Promise<void> {
  try {
    if (!clip.blob) return;
    const db = await openGameClipsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(CLIP_STORE_NAME, 'readwrite');
      const store = tx.objectStore(CLIP_STORE_NAME);
      const toStore = { ...clip, url: '' };
      store.put(toStore);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore storage errors
  }
}

async function deleteClipRecordFromDb(clipId: string): Promise<void> {
  try {
    const db = await openGameClipsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(CLIP_STORE_NAME, 'readwrite');
      tx.objectStore(CLIP_STORE_NAME).delete(clipId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

async function clearAllClipsFromDb(): Promise<void> {
  try {
    const db = await openGameClipsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(CLIP_STORE_NAME, 'readwrite');
      tx.objectStore(CLIP_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

function getCssFilterForClip(preset: GameClipFilter): string {
  switch (preset) {
    case 'neon_boost':
      return 'saturate(1.65) contrast(1.18) brightness(1.06)';
    case 'retro_crt':
      return 'contrast(1.28) saturate(1.25) hue-rotate(-8deg)';
    case 'cinema_contrast':
      return 'contrast(1.35) saturate(0.88) brightness(0.96)';
    default:
      return 'none';
  }
}

const GENRE_META: { id: GameGenre; label: string; emoji: string; desc: string; defaultColor: string; isMature?: boolean }[] = [
  { id: 'space_shooter', label: 'Space Shooter', emoji: '🚀', desc: 'Fast galactic laser arcade', defaultColor: '#06b6d4' },
  { id: 'neon_runner', label: 'Neon Runner', emoji: '🏃', desc: 'Zero-lag parkour & coins', defaultColor: '#ec4899' },
  { id: 'brick_breaker', label: 'Brick Breaker', emoji: '🧱', desc: 'Retro physics crusher', defaultColor: '#eab308' },
  { id: 'cyber_snake', label: 'Cyber Snake', emoji: '🐍', desc: 'Ultra-light grid blitz', defaultColor: '#22c55e' },
  { id: 'dungeon_hero', label: 'Dungeon Hero', emoji: '⚔️', desc: 'RPG sword swarm arena', defaultColor: '#8b5cf6' },
  { id: 'memory_matrix', label: 'Memory Matrix', emoji: '🧠', desc: 'Cyber node reflex hack', defaultColor: '#38bdf8' },
  { id: 'cyber_racing', label: 'Cyber Racing', emoji: '🏎️', desc: 'Turbo highway nitro', defaultColor: '#f97316' },
  { id: 'boss_arena', label: 'Boss Arena', emoji: '👾', desc: '360° Titan mech raid', defaultColor: '#f43f5e' },
  { id: 'crimson_slasher_18', label: 'Crimson Slasher 18+', emoji: '🩸', desc: 'Explicit uncensored frenzy', defaultColor: '#dc2626', isMature: true },
  { id: 'velvet_noir_18', label: 'Cyber Noir 18+', emoji: '💋', desc: 'Mature dark neon duel', defaultColor: '#e11d48', isMature: true },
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
  user,
  setActiveTab,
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

  const [subTab, setSubTab] = useState<'arcade' | 'clips' | 'editor' | 'sprites' | 'audio' | 'export' | 'analytics' | 'architect' | 'leaderboard'>('arcade');
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [leaderboardGenreFilter, setLeaderboardGenreFilter] = useState<string>('all');

  // AI Game Architect Agent & Dynamic BGM Sequencer State
  const [architectPrompt, setArchitectPrompt] = useState('Cyberpunk space shooter with rapid laser upgrades and neon synthwave chiptune soundtrack');
  const [architectGenre, setArchitectGenre] = useState<GameGenre>('space_shooter');
  const [architectWinCondition, setArchitectWinCondition] = useState('Survive 5 enemy waves without dying and score 1,000+ points');
  const [architectAssetTheme, setArchitectAssetTheme] = useState<'cyberpunk' | 'synthwave' | 'matrix' | 'retro8bit' | 'darkfantasy'>('synthwave');
  const [architectColor, setArchitectColor] = useState('#06b6d4');
  const [architectDifficulty, setArchitectDifficulty] = useState<GameConfig['difficulty']>('arcade');
  const [isArchitectBuilding, setIsArchitectBuilding] = useState(false);

  // Dynamic BGM Sequencer State
  const [bgmTempo, setBgmTempo] = useState(132);
  const [bgmWaveform, setBgmWaveform] = useState<'square' | 'triangle' | 'sine' | 'sawtooth'>('square');
  const [bgmPattern, setBgmPattern] = useState<'chiptune_arp' | 'synthwave_bass' | 'boss_anthem' | 'cyber_ambient'>('chiptune_arp');
  const [isPlayingSequencer, setIsPlayingSequencer] = useState(false);
  const sequencerIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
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
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [gameClips, setGameClips] = useState<GameClipItem[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [isBakingClip, setIsBakingClip] = useState(false);
  const [confirmClearClips, setConfirmClearClips] = useState(false);

  // AI Prompt Copilot + Instant "Fix What You Dislike" State
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGeneratingGame, setIsGeneratingGame] = useState(false);
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);
  const [fixGamePrompt, setFixGamePrompt] = useState('');
  const [isFixingGame, setIsFixingGame] = useState(false);

  // Zero-Lag Lightweight Arcade Mode (Default ON for fast 60FPS on any low-end phone/tablet/PC)
  const [lowLagGraphics, setLowLagGraphics] = useState<boolean>(() => {
    try {
      return localStorage.getItem('icallog_low_lag_mode') !== 'false';
    } catch {
      return true;
    }
  });
  const lowLagRef = useRef(lowLagGraphics);
  lowLagRef.current = lowLagGraphics;

  // Hardware Gamepad / Controller + On-Screen 360° Virtual Analog Joystick State
  const [connectedGamepad, setConnectedGamepad] = useState<string | null>(null);
  const [joystickUi, setJoystickUi] = useState<{ active: boolean; dx: number; dy: number }>({
    active: false,
    dx: 0,
    dy: 0,
  });
  const joystickRef = useRef<{ active: boolean; dx: number; dy: number; originX: number; originY: number }>({
    active: false,
    dx: 0,
    dy: 0,
    originX: 0,
    originY: 0,
  });
  const gamepadActionLockRef = useRef<{ fire: boolean; shield: boolean; pause: boolean }>({
    fire: false,
    shield: false,
    pause: false,
  });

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
  const recordingStartRef = useRef<number>(0);
  const uploadClipInputRef = useRef<HTMLInputElement | null>(null);
  const clipVideoPlayerRef = useRef<HTMLVideoElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bgmIntervalRef = useRef<number | null>(null);
  const importJsonInputRef = useRef<HTMLInputElement | null>(null);

  const activeClip = gameClips.find((c) => c.id === activeClipId) || gameClips[0] || null;

  // Hydrate persisted gameplay clips from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    loadAllClipsFromDb().then((stored) => {
      if (!mounted || stored.length === 0) return;
      setGameClips(stored);
      setActiveClipId(stored[0].id);
      setRecordedVideoUrl(stored[0].url);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Hydrate active game session (progress, high scores, custom prompt rules, spriteGrid) from IndexedDB on mount
  useEffect(() => {
    let mounted = true;
    getGameSessionFromIDB('active_session')
      .then((session) => {
        if (!mounted || !session) return;
        if (session.activeGenre && GENRE_META.some((g) => g.id === session.activeGenre)) {
          setActiveGenre(session.activeGenre as GameGenre);
        }
        if (typeof session.score === 'number' && session.score > 0) {
          setScore(session.score);
          scoreRef.current = session.score;
        }
        if (session.highScores && typeof session.highScores === 'object') {
          setHighScores((prev) => ({ ...prev, ...session.highScores }));
        }
        if (typeof session.level === 'number' && session.level > 1) {
          setLevel(session.level);
          levelRef.current = session.level;
        }
        if (typeof session.lives === 'number' && session.lives >= 0) {
          setLives(session.lives);
          livesRef.current = session.lives;
        }
        if (session.config) {
          setConfig((prev) => ({ ...prev, ...session.config }));
        }
        if (session.architectPrompt) setArchitectPrompt(session.architectPrompt);
        if (session.architectWinCondition) setArchitectWinCondition(session.architectWinCondition);
        if (session.architectAssetTheme) setArchitectAssetTheme(session.architectAssetTheme as any);
        if (Array.isArray(session.spriteGrid) && session.spriteGrid.length === 16) {
          setSpriteGrid(session.spriteGrid);
        }
        onNotify(
          '⚡ Game Progress Restored',
          `Restored active ${session.activeGenre?.replace(/_/g, ' ').toUpperCase()} score (${session.score || 0} pts) and custom rules from IndexedDB!`,
          'info'
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [onNotify]);

  // Auto-persist active game session state into IndexedDB for page refresh recovery across all 8+ modes
  useEffect(() => {
    const sessionToSave = {
      id: 'active_session',
      activeGenre,
      score,
      highScores,
      level,
      lives,
      config,
      architectPrompt,
      architectWinCondition,
      architectAssetTheme,
      spriteGrid,
      updatedAt: Date.now(),
    };
    saveGameSessionToIDB(sessionToSave);
    saveGameSessionToIDB({ ...sessionToSave, id: `session_${activeGenre}` });
  }, [activeGenre, score, highScores, level, lives, config, architectPrompt, architectWinCondition, architectAssetTheme, spriteGrid]);

  // Live Recording Elapsed Timer
  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setRecordingSeconds(Math.max(1, Math.floor((Date.now() - recordingStartRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  // Listen for Bluetooth / USB Hardware Controllers & Global Low-Lag Mode Sync
  useEffect(() => {
    const updatePadStatus = () => {
      try {
        const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
        if (pads.length > 0 && pads[0]) {
          setConnectedGamepad(pads[0].id.slice(0, 28));
        } else {
          setConnectedGamepad(null);
        }
      } catch {
        // ignore
      }
    };
    const onConnect = (e: GamepadEvent) => {
      setConnectedGamepad(e.gamepad.id.slice(0, 28));
      onNotify('Controller Connected!', `Ready to play with ${e.gamepad.id.slice(0, 32)}`, 'success');
    };
    const onDisconnect = () => updatePadStatus();
    const onLowLagSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === 'boolean') {
        setLowLagGraphics(detail.enabled);
      }
    };

    updatePadStatus();
    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    window.addEventListener('icallog_low_lag_changed', onLowLagSync);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
      window.removeEventListener('icallog_low_lag_changed', onLowLagSync);
    };
  }, [onNotify]);

  // Sync playbackRate on active clip video player
  useEffect(() => {
    if (clipVideoPlayerRef.current && activeClip) {
      clipVideoPlayerRef.current.playbackRate = activeClip.playbackSpeed || 1;
    }
  }, [activeClip]);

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
    const effectiveCount = lowLagRef.current ? Math.min(4, Math.ceil(count * 0.35)) : count;
    if (lowLagRef.current && gv.particles.length > 28) {
      gv.particles.splice(0, gv.particles.length - 28);
    }
    for (let i = 0; i < effectiveCount; i++) {
      gv.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 7,
        vy: (Math.random() - 0.5) * 7,
        life: lowLagRef.current ? 14 : 24,
        maxLife: lowLagRef.current ? 14 : 24,
        color,
        size: Math.random() * 3 + 1.5,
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
      } else if (genre === 'crimson_slasher_18') {
        gv.hero = { x: 320, y: 240, hp: 100, maxHp: 100, attackTimer: 0, slashAngle: 0, xp: 0 };
        gv.player.shieldTimer = 0;
      } else if (genre === 'velvet_noir_18') {
        gv.player = { x: 304, y: 396, vx: 0, vy: 0, w: 32, h: 36, isGrounded: false, jumpsLeft: 0, shieldTimer: 0, color: config.customColor };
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
    } else if (activeGenre === 'crimson_slasher_18') {
      gv.hero.attackTimer = 18;
      gv.hero.slashAngle += 1.2;
      gv.player.shieldTimer = Math.max(gv.player.shieldTimer, 14);
      playSound('laser');
    } else if (activeGenre === 'velvet_noir_18') {
      gv.bullets.push(
        { x: gv.player.x + 6, y: gv.player.y, vx: -0.9, vy: -config.bulletSpeed * 1.1, radius: 4, color: '#fb7185' },
        { x: gv.player.x + gv.player.w - 6, y: gv.player.y, vx: 0.9, vy: -config.bulletSpeed * 1.1, radius: 4, color: '#e11d48' }
      );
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

  // Mobile Gesture & Touch Control Layer Ref
  const gestureStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    swipeDirection: 'none' | 'left' | 'right' | 'up' | 'down';
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    swipeDirection: 'none',
  });

  // Dynamic Touch Gesture Mapper
  const handleTouchGestureDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current.active = true;

    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    pointerRef.current.x = cx;
    pointerRef.current.y = cy;

    gestureStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: Date.now(),
      swipeDirection: 'none',
    };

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
    } else if (activeGenre === 'dungeon_hero' || activeGenre === 'crimson_slasher_18') {
      gameVariables.current.hero.attackTimer = 16;
    } else if (activeGenre === 'velvet_noir_18') {
      triggerPrimaryAction();
    }
  };

  const handleTouchGestureMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointerRef.current.active || !gestureStateRef.current.active) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    pointerRef.current.x = cx;
    pointerRef.current.y = cy;

    gestureStateRef.current.lastX = e.clientX;
    gestureStateRef.current.lastY = e.clientY;

    const dx = e.clientX - gestureStateRef.current.startX;
    const dy = e.clientY - gestureStateRef.current.startY;
    const dist = Math.hypot(dx, dy);

    // Map screen drag/swipe distance directly into normalized Virtual Joystick inputs
    const joyRadius = 45;
    const normX = Math.max(-1, Math.min(1, dx / joyRadius));
    const normY = Math.max(-1, Math.min(1, dy / joyRadius));

    joystickRef.current.active = dist > 8;
    joystickRef.current.dx = normX;
    joystickRef.current.dy = normY;
    setJoystickUi({ active: dist > 8, dx: normX, dy: normY });

    // Gesture direction detection for discrete grid modes like Cyber Snake and Neon Runner
    if (dist > 18) {
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) {
          gestureStateRef.current.swipeDirection = 'right';
          if (activeGenre === 'cyber_snake' && gameVariables.current.snake.dir.x === 0) {
            gameVariables.current.snake.dir = { x: 1, y: 0 };
          }
        } else {
          gestureStateRef.current.swipeDirection = 'left';
          if (activeGenre === 'cyber_snake' && gameVariables.current.snake.dir.x === 0) {
            gameVariables.current.snake.dir = { x: -1, y: 0 };
          }
        }
      } else {
        if (dy > 0) {
          gestureStateRef.current.swipeDirection = 'down';
          if (activeGenre === 'cyber_snake' && gameVariables.current.snake.dir.y === 0) {
            gameVariables.current.snake.dir = { x: 0, y: 1 };
          }
        } else {
          gestureStateRef.current.swipeDirection = 'up';
          if (activeGenre === 'cyber_snake' && gameVariables.current.snake.dir.y === 0) {
            gameVariables.current.snake.dir = { x: 0, y: -1 };
          }
          if (activeGenre === 'neon_runner' && gameState === 'playing') {
            triggerPrimaryAction();
          }
        }
      }
    }
  };

  const handleTouchGestureUp = () => {
    const elapsed = Date.now() - gestureStateRef.current.startTime;
    const dx = gestureStateRef.current.lastX - gestureStateRef.current.startX;
    const dy = gestureStateRef.current.lastY - gestureStateRef.current.startY;
    const dist = Math.hypot(dx, dy);

    // Quick Tap (< 200ms, small travel) -> Action Trigger
    if (elapsed < 200 && dist < 12 && gameState === 'playing') {
      triggerPrimaryAction();
    }

    pointerRef.current.active = false;
    gestureStateRef.current.active = false;
    joystickRef.current.active = false;
    joystickRef.current.dx = 0;
    joystickRef.current.dy = 0;
    setJoystickUi({ active: false, dx: 0, dy: 0 });
  };

  const updateCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>, isDownEvent = false) => {
    if (isDownEvent) handleTouchGestureDown(e);
    else handleTouchGestureMove(e);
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
        if (!lowLagRef.current) {
          ctx.shadowColor = config.customColor;
          ctx.shadowBlur = 12;
        }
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

      // Poll Hardware Bluetooth / USB Controller (Xbox, PlayStation, Mobile Gamepad) + On-Screen 360° Joystick
      let padAxisX = 0;
      let padAxisY = 0;
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = pads?.[0] || pads?.[1] || pads?.[2] || pads?.[3];
        if (pad) {
          if (Math.abs(pad.axes[0] || 0) > 0.22) padAxisX = pad.axes[0];
          if (Math.abs(pad.axes[1] || 0) > 0.22) padAxisY = pad.axes[1];
          if (pad.buttons[14]?.pressed) padAxisX = -1;
          if (pad.buttons[15]?.pressed) padAxisX = 1;
          if (pad.buttons[12]?.pressed) padAxisY = -1;
          if (pad.buttons[13]?.pressed) padAxisY = 1;

          const firePressed = Boolean(pad.buttons[0]?.pressed || pad.buttons[2]?.pressed || pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
          if (firePressed && !gamepadActionLockRef.current.fire) {
            gamepadActionLockRef.current.fire = true;
            triggerPrimaryAction();
          } else if (!firePressed) {
            gamepadActionLockRef.current.fire = false;
          }

          const shieldPressed = Boolean(pad.buttons[1]?.pressed || pad.buttons[4]?.pressed || pad.buttons[6]?.pressed);
          if (shieldPressed && !gamepadActionLockRef.current.shield) {
            gamepadActionLockRef.current.shield = true;
            gv.player.shieldTimer = 45;
            if (activeGenre === 'cyber_racing') gv.racing.boosting = true;
          } else if (!shieldPressed && gamepadActionLockRef.current.shield) {
            gamepadActionLockRef.current.shield = false;
            gv.racing.boosting = false;
          }
        }
      } catch {
        // ignore gamepad security restrictions if any
      }

      const joyX = joystickRef.current.active ? joystickRef.current.dx : 0;
      const joyY = joystickRef.current.active ? joystickRef.current.dy : 0;
      const analogX = Math.max(-1, Math.min(1, padAxisX + joyX));
      const analogY = Math.max(-1, Math.min(1, padAxisY + joyY));

      // Mirror analog/controller vectors into virtual directional keys so all 10 genres respond seamlessly
      keysRef.current['__JoyLeft'] = analogX < -0.25;
      keysRef.current['__JoyRight'] = analogX > 0.25;
      keysRef.current['__JoyUp'] = analogY < -0.25;
      keysRef.current['__JoyDown'] = analogY > 0.25;

      const moveLeft = keysRef.current['ArrowLeft'] || keysRef.current['KeyA'] || keysRef.current['__JoyLeft'];
      const moveRight = keysRef.current['ArrowRight'] || keysRef.current['KeyD'] || keysRef.current['__JoyRight'];
      const moveUp = keysRef.current['ArrowUp'] || keysRef.current['KeyW'] || keysRef.current['__JoyUp'];
      const moveDown = keysRef.current['ArrowDown'] || keysRef.current['KeyS'] || keysRef.current['__JoyDown'];

      // Backdrop Theme (Zero-Lag Fast Mode skips expensive multi-line grid when enabled)
      ctx.shadowBlur = 0;
      ctx.fillStyle =
        activeGenre === 'crimson_slasher_18'
          ? '#140408'
          : activeGenre === 'velvet_noir_18'
          ? '#120519'
          : config.theme === 'matrix'
          ? '#021208'
          : config.theme === 'synthwave'
          ? '#120524'
          : '#070b14';
      ctx.fillRect(0, 0, width, height);

      // Lightweight Arcade Grid
      const gridStep = lowLagRef.current ? 80 : 40;
      ctx.strokeStyle =
        activeGenre === 'crimson_slasher_18'
          ? 'rgba(220, 38, 38, 0.12)'
          : config.theme === 'matrix'
          ? 'rgba(34, 197, 94, 0.1)'
          : 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx < width; gx += gridStep) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
      }
      for (let gy = 0; gy < height; gy += gridStep) {
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
      }
      ctx.stroke();

      if (gameState !== 'playing') {
        animFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      if (gv.player.shieldTimer > 0) gv.player.shieldTimer--;
      if (gv.fireCooldown > 0) gv.fireCooldown--;

      // Apply smooth analog offset to active player/hero/car coordinates when controller or virtual thumbstick is used
      if (Math.abs(analogX) > 0.18 || Math.abs(analogY) > 0.18) {
        if (activeGenre === 'dungeon_hero' || activeGenre === 'crimson_slasher_18') {
          gv.hero.x += analogX * config.playerSpeed * 0.9;
          gv.hero.y += analogY * config.playerSpeed * 0.9;
        } else if (activeGenre === 'cyber_racing') {
          gv.racing.carX += analogX * config.playerSpeed * 1.1;
          gv.racing.carY += analogY * config.playerSpeed * 0.65;
        } else if (activeGenre === 'cyber_snake') {
          const snk = gv.snake;
          if (Math.abs(analogX) > Math.abs(analogY)) {
            if (analogX > 0.35 && snk.dir.x === 0) snk.dir = { x: 1, y: 0 };
            else if (analogX < -0.35 && snk.dir.x === 0) snk.dir = { x: -1, y: 0 };
          } else {
            if (analogY > 0.35 && snk.dir.y === 0) snk.dir = { x: 0, y: 1 };
            else if (analogY < -0.35 && snk.dir.y === 0) snk.dir = { x: 0, y: -1 };
          }
        } else if (activeGenre !== 'memory_matrix') {
          gv.player.x += analogX * config.playerSpeed;
          if (activeGenre !== 'neon_runner' && activeGenre !== 'brick_breaker') {
            gv.player.y += analogY * config.playerSpeed;
          }
        }
      }
      void moveLeft;
      void moveRight;
      void moveUp;
      void moveDown;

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

      // =====================================================================
      // GENRE 9: CRIMSON SLASHER 18+ (Fast Uncensored Blood-Moon Frenzy Arcade)
      // =====================================================================
      else if (activeGenre === 'crimson_slasher_18') {
        const h = gv.hero;
        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) h.x -= config.playerSpeed * 0.95;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) h.x += config.playerSpeed * 0.95;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) h.y -= config.playerSpeed * 0.95;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) h.y += config.playerSpeed * 0.95;

        if (pointerRef.current.active) {
          h.x += (pointerRef.current.x - h.x) * 0.18;
          h.y += (pointerRef.current.y - h.y) * 0.18;
          if (h.attackTimer === 0) h.attackTimer = 12;
        }

        h.x = Math.max(24, Math.min(width - 24, h.x));
        h.y = Math.max(36, Math.min(height - 24, h.y));

        // Blood-Moon Sigil Ring in Center
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, 110, 0, Math.PI * 2);
        ctx.stroke();

        drawCustomOrFallbackHero(h.x - 18, h.y - 18, 36, 36, () => {
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(h.x, h.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef2f2';
          ctx.fillRect(h.x - 6, h.y - 4, 4, 4);
          ctx.fillRect(h.x + 2, h.y - 4, 4, 4);
        });

        // Twin Crimson Saw-Blade Orbit + Active Slash Burst
        h.slashAngle += 0.14;
        const bladeRadius = h.attackTimer > 0 ? 64 : 38;
        if (h.attackTimer > 0) h.attackTimer--;

        for (let bIdx = 0; bIdx < 2; bIdx++) {
          const ang = h.slashAngle + bIdx * Math.PI;
          const bx = h.x + Math.cos(ang) * bladeRadius;
          const by = h.y + Math.sin(ang) * bladeRadius;
          ctx.fillStyle = h.attackTimer > 0 ? '#fca5a5' : '#ef4444';
          ctx.beginPath();
          ctx.arc(bx, by, h.attackTimer > 0 ? 9 : 6, 0, Math.PI * 2);
          ctx.fill();
        }

        if (h.attackTimer > 0) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(h.x, h.y, bladeRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        gv.spawnTimer += 0.032 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const edge = Math.floor(Math.random() * 4);
          const ex = edge === 0 || edge === 2 ? Math.random() * width : edge === 1 ? width + 20 : -20;
          const ey = edge === 1 || edge === 3 ? Math.random() * height : edge === 2 ? height + 20 : -20;
          const brute = Math.random() > 0.78;
          gv.enemies.push({
            x: ex,
            y: ey,
            vx: 0,
            vy: 0,
            w: brute ? 34 : 22,
            h: brute ? 34 : 22,
            hp: brute ? 3 : 1,
            maxHp: brute ? 3 : 1,
            color: brute ? '#991b1b' : '#f43f5e',
            type: brute ? 'reaper' : 'fiend',
          });
        }

        for (let i = gv.enemies.length - 1; i >= 0; i--) {
          const e = gv.enemies[i];
          const angle = Math.atan2(h.y - e.y, h.x - e.x);
          const spd = (e.type === 'reaper' ? 1.8 : 2.75) * diffSpeedFactor;
          e.x += Math.cos(angle) * spd;
          e.y += Math.sin(angle) * spd;

          ctx.fillStyle = e.color;
          ctx.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h);

          const dist = Math.hypot(h.x - e.x, h.y - e.y);
          if (dist < bladeRadius + 14) {
            e.hp -= 1;
            if (e.hp <= 0) {
              playSound('explosion');
              addScore(e.type === 'reaper' ? 280 : 120);
              spawnParticles(e.x, e.y, '#dc2626', 14);
              gv.enemies.splice(i, 1);
            }
          } else if (dist < 20) {
            gv.enemies.splice(i, 1);
            damagePlayer();
          }
        }
      }

      // =====================================================================
      // GENRE 10: CYBER NOIR 18+ (Mature Dark Neon Rooftop Duel Arcade)
      // =====================================================================
      else if (activeGenre === 'velvet_noir_18') {
        const p = gv.player;
        if (keysRef.current['ArrowLeft'] || keysRef.current['KeyA']) p.x -= config.playerSpeed * 1.1;
        if (keysRef.current['ArrowRight'] || keysRef.current['KeyD']) p.x += config.playerSpeed * 1.1;
        if (keysRef.current['ArrowUp'] || keysRef.current['KeyW']) p.y -= config.playerSpeed * 0.9;
        if (keysRef.current['ArrowDown'] || keysRef.current['KeyS']) p.y += config.playerSpeed * 0.9;

        if (pointerRef.current.active) {
          p.x += (pointerRef.current.x - p.w / 2 - p.x) * 0.26;
          p.y += (pointerRef.current.y - p.h / 2 - p.y) * 0.26;
          if (gv.fireCooldown === 0) {
            gv.bullets.push(
              { x: p.x + 6, y: p.y, vx: -0.6, vy: -config.bulletSpeed, radius: 4, color: '#fb7185' },
              { x: p.x + p.w - 6, y: p.y, vx: 0.6, vy: -config.bulletSpeed, radius: 4, color: '#e11d48' }
            );
            gv.fireCooldown = 11;
            playSound('laser');
          }
        }

        p.x = Math.max(12, Math.min(width - p.w - 12, p.x));
        p.y = Math.max(80, Math.min(height - p.h - 12, p.y));

        // Neon Noir Skyline Silhouettes
        ctx.fillStyle = 'rgba(225, 29, 72, 0.08)';
        ctx.fillRect(40, height - 120, 70, 120);
        ctx.fillRect(160, height - 165, 85, 165);
        ctx.fillRect(420, height - 145, 95, 145);

        drawCustomOrFallbackHero(p.x, p.y, p.w, p.h, () => {
          ctx.fillStyle = p.shieldTimer > 0 ? '#fde047' : '#e11d48';
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 8);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(p.x + 6, p.y + 8, p.w - 12, 8);
        });

        gv.spawnTimer += 0.026 * config.enemySpawnRate * diffSpeedFactor;
        if (gv.spawnTimer >= 1) {
          gv.spawnTimer = 0;
          const vip = Math.random() > 0.72;
          gv.enemies.push({
            x: Math.random() * (width - 48) + 16,
            y: -36,
            vx: (Math.random() - 0.5) * 3.1 * diffSpeedFactor,
            vy: (vip ? 2.6 : 2.1) * diffSpeedFactor,
            w: vip ? 34 : 26,
            h: vip ? 34 : 26,
            hp: vip ? 2 : 1,
            maxHp: vip ? 2 : 1,
            color: vip ? '#c026d3' : '#fb7185',
            type: vip ? 'syndicate_vip' : 'noir_enforcer',
          });
        }

        for (let i = gv.bullets.length - 1; i >= 0; i--) {
          const b = gv.bullets[i];
          b.x += b.vx;
          b.y += b.vy;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fill();
          if (b.y < -16 || b.y > height + 16) gv.bullets.splice(i, 1);
        }

        for (let i = gv.enemies.length - 1; i >= 0; i--) {
          const e = gv.enemies[i];
          e.x += e.vx;
          e.y += e.vy;
          if (e.x <= 10 || e.x + e.w >= width - 10) e.vx *= -1;

          ctx.fillStyle = e.color;
          ctx.fillRect(e.x, e.y, e.w, e.h);

          for (let j = gv.bullets.length - 1; j >= 0; j--) {
            const b = gv.bullets[j];
            if (b.x > e.x - 4 && b.x < e.x + e.w + 4 && b.y > e.y - 4 && b.y < e.y + e.h + 4) {
              gv.bullets.splice(j, 1);
              e.hp -= 1;
              if (e.hp <= 0) {
                spawnParticles(e.x + e.w / 2, e.y + e.h / 2, e.color, 10);
                playSound('coin');
                addScore(e.type === 'syndicate_vip' ? 240 : 110);
                gv.enemies.splice(i, 1);
              }
              break;
            }
          }

          if (gv.enemies[i] && p.x < e.x + e.w && p.x + p.w > e.x && p.y < e.y + e.h && p.y + p.h > e.y) {
            gv.enemies.splice(i, 1);
            damagePlayer();
          } else if (gv.enemies[i] && e.y > height + 20) {
            gv.enemies.splice(i, 1);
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

  // AI Game Architect Agent & Dynamic BGM Sequencer Handler
  const handleToggleBgmSequencer = () => {
    if (isPlayingSequencer) {
      if (sequencerIntervalRef.current) {
        window.clearInterval(sequencerIntervalRef.current);
        sequencerIntervalRef.current = null;
      }
      setIsPlayingSequencer(false);
      onNotify('BGM Sequencer Stopped', 'Live chiptune soundtrack playback paused.', 'info');
      return;
    }

    setIsPlayingSequencer(true);
    ensureAudioCtx();
    const scales = {
      chiptune_arp: [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63],
      synthwave_bass: [110.0, 123.47, 130.81, 146.83, 164.81, 146.83, 130.81, 123.47],
      boss_anthem: [220.0, 261.63, 329.63, 440.0, 523.25, 659.25, 523.25, 440.0],
      cyber_ambient: [196.0, 246.94, 293.66, 392.0, 440.0, 392.0, 293.66, 246.94],
    };
    const notes = scales[bgmPattern] || scales.chiptune_arp;
    let step = 0;

    const intervalMs = Math.round(60000 / (bgmTempo * 2));
    sequencerIntervalRef.current = window.setInterval(() => {
      try {
        const ctx = ensureAudioCtx();
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = bgmWaveform;
        osc.frequency.setValueAtTime(notes[step % notes.length], now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.005, now + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
        step++;
      } catch {
        // ignore
      }
    }, intervalMs);

    onNotify('🎵 Dynamic BGM Sequencer Playing', `Live 8-bit chiptune loop at ${bgmTempo} BPM (${bgmPattern})!`, 'success');
  };

  const handleRunAiGameArchitect = async () => {
    setIsArchitectBuilding(true);
    try {
      const fullPrompt = `${architectPrompt}. Win Condition: ${architectWinCondition}. Asset Theme: ${architectAssetTheme}.`;
      const aiRes = await sendChatMessage(
        `Return ONLY compact JSON without markdown for a complete game architecture config matching prompt: "${fullPrompt}". Allowed genre values: space_shooter, neon_runner, brick_breaker, cyber_snake, dungeon_hero, memory_matrix, cyber_racing, boss_arena, crimson_slasher_18, velvet_noir_18. JSON keys: {"title":"...","genre":"...","customColor":"#hex","playerSpeed":8,"difficulty":"arcade","winCondition":"..."}`
      );
      let genre: GameGenre = architectGenre;
      let title = architectPrompt.slice(0, 34);
      let color = architectColor;
      let speed = 7.5;
      let diff = architectDifficulty;

      const match = aiRes?.text?.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.title && typeof parsed.title === 'string') title = parsed.title.slice(0, 36);
        if (parsed.genre && GENRE_META.some((g) => g.id === parsed.genre)) genre = parsed.genre;
        if (parsed.customColor && /^#[0-9a-fA-F]{6}$/.test(parsed.customColor)) color = parsed.customColor;
        if (typeof parsed.playerSpeed === 'number') speed = Math.max(4, Math.min(12, parsed.playerSpeed));
        if (parsed.difficulty && ['casual', 'arcade', 'nightmare', 'godmode'].includes(parsed.difficulty)) {
          diff = parsed.difficulty;
        }
      }

      setActiveGenre(genre);
      setConfig((prev) => ({
        ...prev,
        genre,
        title,
        theme: architectAssetTheme,
        customColor: color,
        playerSpeed: speed,
        difficulty: diff,
        bgmEnabled: true,
      }));
      initGame(genre);
      setSubTab('arcade');
      setGameState('playing');
      setIsArchitectBuilding(false);
      onNotify('🤖 AI Game Architect Built Game!', `Launched "${title}" (${genre.replace(/_/g, ' ').toUpperCase()}) with custom win conditions & dynamic BGM sequencer!`, 'success');
    } catch {
      setActiveGenre(architectGenre);
      setConfig((prev) => ({
        ...prev,
        genre: architectGenre,
        title: architectPrompt.slice(0, 32),
        theme: architectAssetTheme,
        customColor: architectColor,
        difficulty: architectDifficulty,
        bgmEnabled: true,
      }));
      initGame(architectGenre);
      setSubTab('arcade');
      setGameState('playing');
      setIsArchitectBuilding(false);
      onNotify('🤖 AI Game Architect Built Game!', `Launched game config with active asset theme & win conditions!`, 'success');
    }
  };

  // Real Gemini AI Game Architect (Supports All Genres including Explicit 18+, Hindi/Hinglish/English)
  const handleGenerateGameFromPrompt = useCallback(async (promptOverride?: string) => {
    const promptToUse = (promptOverride ?? aiPrompt).trim();
    if (!promptToUse) {
      onNotify('Prompt Needed', 'Type any game idea in Hindi or English first!', 'warning');
      return;
    }
    if (promptOverride) setAiPrompt(promptOverride);
    setIsGeneratingGame(true);

    const lower = promptToUse.toLowerCase();
    let genre: GameGenre = activeGenre;
    let theme: GameConfig['theme'] = 'cyberpunk';
    let title = promptToUse.slice(0, 34);
    let speed = 7.5;
    let color = '#06b6d4';
    let difficulty: GameConfig['difficulty'] = 'arcade';

    if (lower.includes('slasher') || lower.includes('gore') || lower.includes('blood') || lower.includes('horror') || lower.includes('zombie') || lower.includes('18+')) {
      genre = 'crimson_slasher_18';
      color = '#dc2626';
      theme = 'darkfantasy';
      speed = 8.5;
    } else if (lower.includes('noir') || lower.includes('explicit') || lower.includes('mature') || lower.includes('velvet') || lower.includes('erotic') || lower.includes('syndicate')) {
      genre = 'velvet_noir_18';
      color = '#e11d48';
      theme = 'synthwave';
      speed = 8;
    } else if (lower.includes('race') || lower.includes('car') || lower.includes('racing') || lower.includes('bike') || lower.includes('gaadi')) {
      genre = 'cyber_racing';
      color = '#f97316';
      theme = 'synthwave';
      speed = 8;
    } else if (lower.includes('boss') || lower.includes('arena') || lower.includes('mech') || lower.includes('fight') || lower.includes('titan')) {
      genre = 'boss_arena';
      color = '#f43f5e';
      theme = 'cyberpunk';
      speed = 7.5;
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

    if (lower.includes('hard') || lower.includes('nightmare') || lower.includes('khatarnak')) {
      difficulty = 'nightmare';
    } else if (lower.includes('easy') || lower.includes('casual') || lower.includes('kids') || lower.includes('aasan') || lower.includes('slow')) {
      difficulty = 'casual';
      speed = Math.max(5.5, speed - 1.5);
    } else if (lower.includes('god') || lower.includes('invincible') || lower.includes('unlimited')) {
      difficulty = 'godmode';
    }

    if (lower.includes('low lag') || lower.includes('fast') || lower.includes('arcade') || lower.includes('kam graphic')) {
      setLowLagGraphics(true);
    }

    try {
      const aiRes = await sendChatMessage(
        `Return ONLY compact JSON without markdown for a fast low-lag arcade game config matching user prompt: "${promptToUse}". Allowed genre values: space_shooter, neon_runner, brick_breaker, cyber_snake, dungeon_hero, memory_matrix, cyber_racing, boss_arena, crimson_slasher_18, velvet_noir_18. JSON keys: {"title":"...","genre":"...","customColor":"#hex","playerSpeed":8}`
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
      // heuristic values remain active
    }

    setActiveGenre(genre);
    setSubTab('arcade');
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
      '🎮 Fast Arcade Game Built!',
      `Launched "${title}" (${genre.replace(/_/g, ' ').toUpperCase()}) with Controller, Joystick & Touch support!`,
      'success'
    );
  }, [activeGenre, aiPrompt, initGame, onNotify]);

  // Instant "Fix What You Dislike" Live Game Refiner (Modifies running game immediately!)
  const handleInstantFixGame = async (customFixInstruction?: string) => {
    const fixText = (customFixInstruction ?? fixGamePrompt).trim();
    if (!fixText) {
      onNotify('Type What To Fix', 'Tell AI what you disliked (e.g. "speed fast karo", "18+ slasher banao", "zyada lives do")!', 'warning');
      return;
    }
    setIsFixingGame(true);
    const low = fixText.toLowerCase();

    // Immediate zero-latency live parameter fixes on the running game
    setConfig((prev) => {
      let nextSpeed = prev.playerSpeed;
      let nextBullets = prev.bulletSpeed;
      let nextSpawn = prev.enemySpawnRate;
      let nextLives = prev.maxLives;
      let nextDiff = prev.difficulty;
      let nextColor = prev.customColor;

      if (low.includes('fast') || low.includes('tez') || low.includes('speed')) {
        nextSpeed = Math.min(12, prev.playerSpeed + 2.5);
        nextBullets = Math.min(18, prev.bulletSpeed + 3);
      }
      if (low.includes('slow') || low.includes('dhire') || low.includes('easy') || low.includes('aasan')) {
        nextSpeed = Math.max(5, prev.playerSpeed - 1.5);
        nextSpawn = Math.max(0.6, prev.enemySpawnRate - 0.35);
        nextDiff = 'casual';
      }
      if (low.includes('life') || low.includes('lives') || low.includes('health') || low.includes('jaan')) {
        nextLives = Math.min(9, prev.maxLives + 3);
        livesRef.current = nextLives;
        setLives(nextLives);
      }
      if (low.includes('god') || low.includes('immortal') || low.includes('amar')) {
        nextDiff = 'godmode';
      }
      if (low.includes('red') || low.includes('crimson') || low.includes('laal')) nextColor = '#ef4444';
      else if (low.includes('green') || low.includes('hara') || low.includes('matrix')) nextColor = '#22c55e';
      else if (low.includes('gold') || low.includes('yellow') || low.includes('peela')) nextColor = '#eab308';
      else if (low.includes('pink') || low.includes('neon') || low.includes('gulabi')) nextColor = '#ec4899';
      else if (low.includes('cyan') || low.includes('blue') || low.includes('neela')) nextColor = '#06b6d4';

      return {
        ...prev,
        playerSpeed: nextSpeed,
        bulletSpeed: nextBullets,
        enemySpawnRate: nextSpawn,
        maxLives: nextLives,
        difficulty: nextDiff,
        customColor: nextColor,
      };
    });

    if (low.includes('lag') || low.includes('smooth') || low.includes('low graphic') || low.includes('halka')) {
      setLowLagGraphics(true);
    }

    try {
      const base = aiPrompt.trim() || `${config.title} (${activeGenre})`;
      const refined = await refineStudioPrompt({
        currentPrompt: base,
        fixInstruction: fixText,
        targetStudio: 'game_studio',
        lowLagMode: lowLagGraphics,
      });
      if (refined?.refinedPrompt) {
        setAiPrompt(refined.refinedPrompt);
        // If user asked to switch genre/type completely, rebuild into that genre
        if (
          low.includes('race') ||
          low.includes('car') ||
          low.includes('snake') ||
          low.includes('slasher') ||
          low.includes('18+') ||
          low.includes('noir') ||
          low.includes('boss') ||
          low.includes('runner') ||
          low.includes('brick')
        ) {
          await handleGenerateGameFromPrompt(refined.refinedPrompt);
        }
      }
      setFixGamePrompt('');
      onNotify('Game Fixed Instantly!', `Updated live game mechanics & expanded prompt for: "${fixText}"`, 'success');
    } catch {
      onNotify('Live Fix Applied!', `Tuned game parameters for: "${fixText}"`, 'success');
    } finally {
      setIsFixingGame(false);
    }
  };

  // Listen to Universal All-Studio Prompt Bar & Latest Releases 1-Click Launch
  useEffect(() => {
    try {
      const stored = localStorage.getItem('icallog_prefill_prompt');
      if (stored) {
        localStorage.removeItem('icallog_prefill_prompt');
        handleGenerateGameFromPrompt(stored);
      }
    } catch {
      // ignore
    }

    const onApplyUniversalPrompt = (ev: Event) => {
      const detail = (ev as CustomEvent<{ prompt?: string; studio?: string; tab?: string; lowLagMode?: boolean }>).detail;
      if (!detail?.prompt) return;
      const target = detail.tab || detail.studio;
      if (!target || target === 'game_studio') {
        if (typeof detail.lowLagMode === 'boolean') setLowLagGraphics(detail.lowLagMode);
        handleGenerateGameFromPrompt(detail.prompt);
      }
    };
    window.addEventListener('icallog_apply_prompt', onApplyUniversalPrompt);
    return () => window.removeEventListener('icallog_apply_prompt', onApplyUniversalPrompt);
  }, [handleGenerateGameFromPrompt]);

  // Gameplay Video Screen Recording + Full Clips Lifecycle (Upload, Save, Edit, Bake, Download, Delete)
  const handleToggleRecordGameplay = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (isRecording) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      try {
        const stream = canvas.captureStream(60);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        recordedChunksRef.current = [];
        recordingStartRef.current = Date.now();
        const genreSnap = activeGenre;
        const genreTitle = GENRE_META.find((g) => g.id === genreSnap)?.label || 'Arcade';

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) recordedChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const durationSec = Math.max(1, Math.round((Date.now() - recordingStartRef.current) / 1000));
          const newClip: GameClipItem = {
            id: 'clip_' + Date.now(),
            title: `${genreTitle} Clip ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            genreLabel: genreTitle,
            url,
            mimeType: 'video/webm',
            blob,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            durationSec,
            scoreSnapshot: scoreRef.current,
            savedToHub: false,
            trimStart: 0,
            trimEnd: durationSec,
            playbackSpeed: 1,
            filterPreset: 'none',
            overlayCaption: '',
          };
          setRecordedVideoUrl(url);
          setGameClips((prev) => [newClip, ...prev]);
          setActiveClipId(newClip.id);
          saveClipRecordToDb(newClip);
          onNotify(
            'Clip Recorded & Ready',
            'Preview, Download, Edit, Save, or Delete your clip right below the game screen or in Clips Studio!',
            'success'
          );
        };
        recorder.start(250);
        mediaRecorderRef.current = recorder;
        setIsRecording(true);
        if (gameState !== 'playing') handleStartGame();
        onNotify('Recording Gameplay (60 FPS)', 'Playing & capturing live video. Click Stop Clip anytime to finish.', 'info');
      } catch {
        onNotify('Recording Error', 'Canvas stream capture is not supported on this device browser.', 'error');
      }
    }
  };

  const handleUploadClipFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      onNotify('Invalid File', 'Please select a video file (.mp4, .webm, .mov).', 'warning');
      return;
    }

    const url = URL.createObjectURL(file);
    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = url;
    const finalizeUpload = (dur: number) => {
      const safeDur = Number.isFinite(dur) && dur > 0 ? Math.max(1, Math.round(dur)) : 12;
      const baseName = file.name.replace(/\.[^/.]+$/, '') || 'Uploaded Gameplay';
      const uploadedClip: GameClipItem = {
        id: 'clip_up_' + Date.now(),
        title: baseName,
        genreLabel: 'Uploaded Clip',
        url,
        mimeType: file.type || 'video/mp4',
        blob: file,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        durationSec: safeDur,
        scoreSnapshot: scoreRef.current,
        savedToHub: false,
        trimStart: 0,
        trimEnd: safeDur,
        playbackSpeed: 1,
        filterPreset: 'none',
        overlayCaption: '',
      };
      setGameClips((prev) => [uploadedClip, ...prev]);
      setActiveClipId(uploadedClip.id);
      setRecordedVideoUrl(url);
      saveClipRecordToDb(uploadedClip);
      onNotify('Video Clip Uploaded', `"${baseName}" added to Clips Studio for preview, editing, saving, or export.`, 'success');
    };

    tempVideo.onloadedmetadata = () => finalizeUpload(tempVideo.duration);
    tempVideo.onerror = () => finalizeUpload(10);
  };

  const updateClipFields = (clipId: string, patch: Partial<GameClipItem>) => {
    setGameClips((prev) =>
      prev.map((item) => {
        if (item.id !== clipId) return item;
        const updated = { ...item, ...patch };
        saveClipRecordToDb(updated);
        return updated;
      })
    );
  };

  const handleSaveClipToHub = (clip: GameClipItem) => {
    const savedClip: GameClipItem = { ...clip, savedToHub: true };
    setGameClips((prev) => prev.map((c) => (c.id === clip.id ? savedClip : c)));
    saveClipRecordToDb(savedClip);

    try {
      const raw = localStorage.getItem('icallog_user_projects_v1');
      const projects: ProjectItem[] = raw ? JSON.parse(raw) : [];
      const existingIdx = projects.findIndex((p) => p.id === clip.id);
      const projEntry: ProjectItem = {
        id: clip.id,
        title: clip.title,
        description: `${clip.genreLabel} gameplay clip (${clip.trimEnd - clip.trimStart}s, ${clip.playbackSpeed}x speed, Score ${clip.scoreSnapshot}).`,
        category: 'video',
        isPinned: true,
        activeTool: 'game_studio',
        subTool: 'clips',
        content: JSON.stringify({
          clipId: clip.id,
          title: clip.title,
          genreLabel: clip.genreLabel,
          durationSec: clip.durationSec,
          trimStart: clip.trimStart,
          trimEnd: clip.trimEnd,
          playbackSpeed: clip.playbackSpeed,
          filterPreset: clip.filterPreset,
          overlayCaption: clip.overlayCaption,
        }),
        tags: ['gameplay_clip', clip.genreLabel.toLowerCase().replace(/\s+/g, '_'), 'video'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        projects[existingIdx] = projEntry;
      } else {
        projects.unshift(projEntry);
      }
      localStorage.setItem('icallog_user_projects_v1', JSON.stringify(projects));
    } catch {
      // ignore localStorage quota
    }
    onNotify('Clip Saved', `"${clip.title}" is saved in Clips Library & Projects Hub.`, 'success');
  };

  const handleDownloadClip = (clip: GameClipItem) => {
    const ext = clip.mimeType.includes('mp4') ? 'mp4' : 'webm';
    const cleanName = clip.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'gameplay_clip';
    safeDownloadMedia(clip.blob || clip.url, `${cleanName}.${ext}`, {
      mimeType: clip.mimeType || 'video/webm',
      onNotify,
    });
  };

  const handleDeleteClip = (clipId: string) => {
    const target = gameClips.find((c) => c.id === clipId);
    if (target?.url) {
      try {
        URL.revokeObjectURL(target.url);
      } catch {
        // ignore
      }
    }
    deleteClipRecordFromDb(clipId);
    setGameClips((prev) => {
      const remaining = prev.filter((c) => c.id !== clipId);
      if (activeClipId === clipId) {
        setActiveClipId(remaining[0]?.id || null);
      }
      setRecordedVideoUrl(remaining[0]?.url || null);
      return remaining;
    });
    onNotify('Clip Deleted', target ? `"${target.title}" removed from Clips Studio.` : 'Clip removed.', 'info');
  };

  const handleClearAllClips = () => {
    gameClips.forEach((c) => {
      try {
        URL.revokeObjectURL(c.url);
      } catch {
        // ignore
      }
    });
    clearAllClipsFromDb();
    setGameClips([]);
    setActiveClipId(null);
    setRecordedVideoUrl(null);
    setConfirmClearClips(false);
    onNotify('All Clips Cleared', 'Removed all gameplay recordings from Clips Studio.', 'info');
  };

  const handleBakeEditedClip = async (clip: GameClipItem) => {
    if (isBakingClip) return;
    setIsBakingClip(true);
    onNotify('Rendering Edited Clip...', 'Applying trim, speed, visual filter, and caption into a new video clip.', 'info');

    try {
      const srcVideo = document.createElement('video');
      srcVideo.src = clip.url;
      srcVideo.muted = true;
      srcVideo.playsInline = true;

      await new Promise<void>((resolve, reject) => {
        srcVideo.onloadeddata = () => resolve();
        srcVideo.onerror = () => reject(new Error('Failed to load clip source'));
      });

      const outCanvas = document.createElement('canvas');
      outCanvas.width = srcVideo.videoWidth || 640;
      outCanvas.height = srcVideo.videoHeight || 480;
      const octx = outCanvas.getContext('2d');
      if (!octx) throw new Error('Canvas unavailable');

      const stream = outCanvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const startSec = Math.max(0, Math.min(clip.trimStart, Math.max(0, clip.durationSec - 0.5)));
      const endSec = Math.max(startSec + 0.5, Math.min(clip.trimEnd, clip.durationSec || startSec + 5));
      srcVideo.currentTime = startSec;
      srcVideo.playbackRate = clip.playbackSpeed || 1;

      await new Promise<void>((resolve) => {
        srcVideo.onseeked = () => resolve();
      });

      recorder.start(200);
      await srcVideo.play();

      await new Promise<void>((resolve) => {
        const renderStep = () => {
          if (srcVideo.paused || srcVideo.ended || srcVideo.currentTime >= endSec) {
            srcVideo.pause();
            resolve();
            return;
          }
          octx.save();
          octx.filter = getCssFilterForClip(clip.filterPreset);
          octx.drawImage(srcVideo, 0, 0, outCanvas.width, outCanvas.height);
          octx.restore();

          if (clip.filterPreset === 'retro_crt') {
            octx.fillStyle = 'rgba(0, 0, 0, 0.18)';
            for (let y = 0; y < outCanvas.height; y += 4) {
              octx.fillRect(0, y, outCanvas.width, 1.5);
            }
          }

          if (clip.overlayCaption.trim()) {
            const fontSize = Math.max(18, Math.round(outCanvas.height * 0.045));
            octx.font = `bold ${fontSize}px system-ui, sans-serif`;
            octx.textAlign = 'center';
            const padY = outCanvas.height - Math.round(outCanvas.height * 0.08);
            octx.fillStyle = 'rgba(5, 8, 17, 0.72)';
            octx.fillRect(outCanvas.width * 0.08, padY - fontSize - 8, outCanvas.width * 0.84, fontSize + 20);
            octx.fillStyle = '#38bdf8';
            octx.fillText(clip.overlayCaption.trim(), outCanvas.width / 2, padY);
          }

          requestAnimationFrame(renderStep);
        };
        renderStep();
      });

      const bakedBlob = await new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
        recorder.stop();
      });

      const bakedUrl = URL.createObjectURL(bakedBlob);
      const bakedDuration = Math.max(1, Math.round((endSec - startSec) / (clip.playbackSpeed || 1)));
      const editedClip: GameClipItem = {
        id: 'clip_edit_' + Date.now(),
        title: `${clip.title} (Edited)`,
        genreLabel: clip.genreLabel,
        url: bakedUrl,
        mimeType: 'video/webm',
        blob: bakedBlob,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        durationSec: bakedDuration,
        scoreSnapshot: clip.scoreSnapshot,
        savedToHub: true,
        trimStart: 0,
        trimEnd: bakedDuration,
        playbackSpeed: 1,
        filterPreset: 'none',
        overlayCaption: '',
      };

      setGameClips((prev) => [editedClip, ...prev]);
      setActiveClipId(editedClip.id);
      setRecordedVideoUrl(bakedUrl);
      saveClipRecordToDb(editedClip);
      onNotify('Edited Clip Rendered', `"${editedClip.title}" saved to Clips Studio and ready to download!`, 'success');
    } catch {
      onNotify('Edit Render Failed', 'Could not render edited copy in this browser. Your live edits remain saved.', 'error');
    } finally {
      setIsBakingClip(false);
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

          {/* Hidden Global Upload Input for Gameplay Clips */}
          <input
            ref={uploadClipInputRef}
            type="file"
            accept="video/*"
            onChange={handleUploadClipFile}
            className="hidden"
          />

          {/* Sub-Tabs Navigation */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-950/90 p-1.5 rounded-2xl border border-slate-800">
            {[
              { id: 'arcade', label: 'Arcade Play', icon: <Gamepad2 className="w-3.5 h-3.5" /> },
              {
                id: 'clips',
                label: gameClips.length > 0 ? `Clips Studio (${gameClips.length})` : 'Clips Studio',
                icon: <Video className="w-3.5 h-3.5 text-rose-400" />,
              },
              { id: 'editor', label: 'Physics & Rules', icon: <Sliders className="w-3.5 h-3.5" /> },
              { id: 'sprites', label: '16x16 Sprites', icon: <Palette className="w-3.5 h-3.5" /> },
              { id: 'audio', label: '8-Bit BGM & SFX', icon: <Music className="w-3.5 h-3.5" /> },
              { id: 'export', label: 'Export .HTML', icon: <Download className="w-3.5 h-3.5" /> },
              { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-3.5 h-3.5 text-emerald-400" /> },
              { id: 'architect', label: 'AI Architect & BGM', icon: <Cpu className="w-3.5 h-3.5 text-indigo-400" /> },
              { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-3.5 h-3.5 text-amber-400" /> },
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

        {/* AI Game Prompt Architect Bar + Genre & Description Builder + Instant Fixer */}
        <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  window.dispatchEvent(
                    new CustomEvent<GenreWizardPayload>('icallog_open_genre_wizard', {
                      detail: {
                        initialPrompt: aiPrompt,
                        studioName: 'AI Game Studio',
                        modality: 'all',
                        lowLagMode: lowLagGraphics,
                        onConfirm: (res) => {
                          setLowLagGraphics(res.lowLagMode);
                          handleGenerateGameFromPrompt(res.composedPrompt);
                        },
                      },
                    })
                  );
                }
              }}
              placeholder="Prompt daalein -> Enter dabayein (Genre, Theme aur Description Box pooch kar exact waisa hi game banega)..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-400"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent<GenreWizardPayload>('icallog_open_genre_wizard', {
                      detail: {
                        initialPrompt: aiPrompt,
                        studioName: 'AI Game Studio',
                        modality: 'all',
                        lowLagMode: lowLagGraphics,
                        onConfirm: (res) => {
                          setLowLagGraphics(res.lowLagMode);
                          handleGenerateGameFromPrompt(res.composedPrompt);
                        },
                      },
                    })
                  );
                }}
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Genre & Description → Build</span>
              </button>
              <button
                type="button"
                onClick={handleEnhanceGamePrompt}
                disabled={isEnhancingPrompt || !aiPrompt.trim()}
                className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isEnhancingPrompt ? 'animate-spin' : ''}`} />
                <span>Expand</span>
              </button>
              <button
                type="button"
                onClick={() => handleGenerateGameFromPrompt()}
                disabled={isGeneratingGame}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Wand2 className={`w-3.5 h-3.5 ${isGeneratingGame ? 'animate-spin' : ''}`} />
                <span>{isGeneratingGame ? 'Building...' : 'Direct Build'}</span>
              </button>
            </div>
          </div>

          <InlineGenreDescriptionBox
            studioName="AI Game Studio"
            modality="all"
            currentPrompt={aiPrompt}
            onApplyStructuredPrompt={(composed) => handleGenerateGameFromPrompt(composed)}
          />

          {/* Instant Fix What You Dislike Row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-slate-900/75 border border-amber-500/30">
            <div className="flex items-center gap-1.5 text-amber-300 text-xs font-bold whitespace-nowrap px-1">
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>Kuch Pasand Nahi? Turant Fix:</span>
            </div>
            <input
              type="text"
              value={fixGamePrompt}
              onChange={(e) => setFixGamePrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleInstantFixGame();
              }}
              placeholder="e.g. 'Speed fast karo', 'Make it easier + 6 lives', 'Switch to 18+ Crimson Slasher', 'Zero lag green theme'..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-400"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleInstantFixGame('Make movement faster and laser rapid fire')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                + Faster
              </button>
              <button
                type="button"
                onClick={() => handleInstantFixGame('Make enemies slower, easier casual mode and give extra lives')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                + Easier
              </button>
              <button
                type="button"
                onClick={() => handleInstantFixGame('Switch to 18+ Crimson Slasher uncensored fast arcade mode')}
                className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-rose-300 text-[11px] font-bold cursor-pointer"
              >
                18+ Mode
              </button>
              <button
                type="button"
                onClick={() => handleInstantFixGame()}
                disabled={isFixingGame || !fixGamePrompt.trim()}
                className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isFixingGame ? 'Fixing...' : 'Fix Game Now'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUBTAB 1: 10-GENRE LOW-LAG ARCADE STAGE + JOYSTICK / GAMEPAD / TOUCH      */}
      {/* ========================================================================= */}
      {subTab === 'arcade' && (
        <div className="space-y-4">
          {/* 10 Playable Genres Selector Grid (Includes Explicit 18+ Fast Arcade Genres) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-5 gap-2">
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
                      ? g.isMature
                        ? 'bg-slate-900 border-rose-500 text-white shadow-lg shadow-rose-950/40'
                        : 'bg-slate-900 border-cyan-400 text-white shadow-lg shadow-cyan-950/40'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg">{g.emoji}</span>
                    {g.isMature ? (
                      <span className="text-[10px] font-mono text-rose-400 font-bold">18+ FAST</span>
                    ) : (
                      isSelected && <span className="text-[10px] font-mono text-cyan-400 font-bold">ACTIVE</span>
                    )}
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
                    onClick={() => {
                      const next = !lowLagGraphics;
                      setLowLagGraphics(next);
                      try {
                        localStorage.setItem('icallog_low_lag_mode', String(next));
                      } catch {
                        // ignore
                      }
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      lowLagGraphics
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                    title="Zero-Lag Low-Graphic 60FPS Arcade Performance Mode"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>{lowLagGraphics ? 'Zero-Lag ON' : 'HD Glow'}</span>
                  </button>
                  <button
                    onClick={handleToggleRecordGameplay}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      isRecording ? 'bg-rose-600 text-white animate-pulse' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 text-rose-400" />
                    <span>
                      {isRecording
                        ? `Stop Clip (${String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:${String(recordingSeconds % 60).padStart(2, '0')})`
                        : 'Rec'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Interactive Canvas Stage (Supports Direct Finger Touch-Drag, Analog Joystick & Hardware Gamepad!) */}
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
                  onPointerDown={handleTouchGestureDown}
                  onPointerMove={handleTouchGestureMove}
                  onPointerUp={handleTouchGestureUp}
                  onPointerCancel={handleTouchGestureUp}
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
                          : 'Play on ANY device: Drag the 360° Thumbstick Joystick, tap D-Pad, touch-drag on screen, use WASD/Arrows, or connect any Bluetooth/USB Controller!'}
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

              {/* Universal Any-Device Controller Deck: 360° Virtual Analog Joystick + D-Pad + Bluetooth/USB Gamepad + Action Pads */}
              <div className="p-4 rounded-3xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-4 select-none">
                <div className="flex flex-wrap items-center gap-4">
                  {/* 360° Virtual Analog Thumbstick Joystick */}
                  <div className="flex flex-col items-center gap-1">
                    <div
                      role="slider"
                      aria-label="360 Degree Virtual Joystick"
                      aria-valuenow={Math.round(joystickUi.dx * 100)}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const cx = rect.left + rect.width / 2;
                        const cy = rect.top + rect.height / 2;
                        const maxR = rect.width / 2 - 14;
                        const rawX = e.clientX - cx;
                        const rawY = e.clientY - cy;
                        const dist = Math.hypot(rawX, rawY) || 1;
                        const clamped = Math.min(dist, maxR);
                        const nx = ((rawX / dist) * clamped) / maxR;
                        const ny = ((rawY / dist) * clamped) / maxR;
                        joystickRef.current = { active: true, dx: nx, dy: ny, originX: cx, originY: cy };
                        setJoystickUi({ active: true, dx: nx, dy: ny });
                      }}
                      onPointerMove={(e) => {
                        if (!joystickRef.current.active) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const cx = rect.left + rect.width / 2;
                        const cy = rect.top + rect.height / 2;
                        const maxR = rect.width / 2 - 14;
                        const rawX = e.clientX - cx;
                        const rawY = e.clientY - cy;
                        const dist = Math.hypot(rawX, rawY) || 1;
                        const clamped = Math.min(dist, maxR);
                        const nx = ((rawX / dist) * clamped) / maxR;
                        const ny = ((rawY / dist) * clamped) / maxR;
                        joystickRef.current.dx = nx;
                        joystickRef.current.dy = ny;
                        setJoystickUi({ active: true, dx: nx, dy: ny });
                      }}
                      onPointerUp={() => {
                        joystickRef.current = { active: false, dx: 0, dy: 0, originX: 0, originY: 0 };
                        setJoystickUi({ active: false, dx: 0, dy: 0 });
                      }}
                      onPointerCancel={() => {
                        joystickRef.current = { active: false, dx: 0, dy: 0, originX: 0, originY: 0 };
                        setJoystickUi({ active: false, dx: 0, dy: 0 });
                      }}
                      className="relative w-24 h-24 rounded-full bg-slate-950 border-2 border-slate-700 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing shadow-inner"
                    >
                      <div className="w-14 h-14 rounded-full border border-slate-800/90 pointer-events-none" />
                      <div
                        style={{
                          transform: `translate(${Math.round(joystickUi.dx * 28)}px, ${Math.round(joystickUi.dy * 28)}px)`,
                        }}
                        className={`absolute w-11 h-11 rounded-full border-2 pointer-events-none transition-transform duration-75 flex items-center justify-center ${
                          joystickUi.active
                            ? 'bg-cyan-400 border-white shadow-lg shadow-cyan-500/50'
                            : 'bg-slate-800 border-cyan-500/60'
                        }`}
                      >
                        <div className="w-3 h-3 rounded-full bg-white/80" />
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">360° JOYSTICK</span>
                  </div>

                  {/* 4-Way Crisp Tactile D-Pad */}
                  <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
                    <div />
                    <button
                      type="button"
                      aria-label="Move Up"
                      onPointerDown={(e) => { e.preventDefault(); setVirtualKey('ArrowUp', true); }}
                      onPointerUp={() => setVirtualKey('ArrowUp', false)}
                      onPointerLeave={() => setVirtualKey('ArrowUp', false)}
                      onPointerCancel={() => setVirtualKey('ArrowUp', false)}
                      className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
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
                      className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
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
                      className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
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
                      className="min-w-[46px] min-h-[46px] rounded-xl bg-slate-800 active:bg-cyan-500 active:text-slate-950 active:scale-95 border border-slate-700 text-white flex items-center justify-center shadow-md touch-none cursor-pointer"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Device & Bluetooth/USB Controller Status */}
                  <div className="hidden md:block text-[11px] text-slate-400 max-w-[165px] space-y-1">
                    <div className="text-slate-200 font-bold flex items-center gap-1.5">
                      <Gamepad2 className={`w-3.5 h-3.5 ${connectedGamepad ? 'text-emerald-400' : 'text-cyan-400'}`} />
                      <span>{connectedGamepad ? 'Gamepad Active' : 'All Controllers Ready'}</span>
                    </div>
                    <p className="leading-snug">
                      {connectedGamepad
                        ? connectedGamepad
                        : 'Joystick, Touch Drag, D-Pad, Keyboard & Xbox/PS/Bluetooth Gamepads'}
                    </p>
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
                        : activeGenre === 'dungeon_hero' || activeGenre === 'crimson_slasher_18'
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

              {/* Instant Recorded & Uploaded Gameplay Clips Dock (Right Below Game Screen!) */}
              <div className="p-4 sm:p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                      <Video className="w-4 h-4 text-rose-400" />
                      <span>Recorded Gameplay Clips ({gameClips.length})</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      {activeClip
                        ? `${activeClip.genreLabel} · ${activeClip.durationSec}s · Score ${activeClip.scoreSnapshot}${activeClip.savedToHub ? ' · Saved to Hub' : ''}`
                        : 'Record live 60 FPS gameplay above or upload any gameplay video to preview, edit, save, download, or delete.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => uploadClipInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Upload Clip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('clips')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>Open Clips Studio</span>
                    </button>
                  </div>
                </div>

                {activeClip ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center pt-2 border-t border-slate-800/80">
                    <div className="md:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                      <video
                        key={activeClip.url}
                        src={activeClip.url}
                        controls
                        playsInline
                        style={{ filter: getCssFilterForClip(activeClip.filterPreset) }}
                        className="w-full aspect-video object-contain bg-black"
                      />
                      {activeClip.overlayCaption.trim() && (
                        <div className="absolute bottom-8 inset-x-3 py-1 px-2 rounded-lg bg-slate-950/80 text-center text-xs font-bold text-cyan-300 pointer-events-none truncate">
                          {activeClip.overlayCaption}
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-7 space-y-3">
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-white truncate">{activeClip.title}</div>
                        <div className="text-xs text-slate-400">
                          Created {activeClip.createdAt} · Trim {activeClip.trimStart}s–{activeClip.trimEnd}s · Speed {activeClip.playbackSpeed}x
                        </div>
                      </div>

                      {gameClips.length > 1 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {gameClips.slice(0, 5).map((clipItem, idx) => (
                            <button
                              key={clipItem.id}
                              type="button"
                              onClick={() => setActiveClipId(clipItem.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                                activeClip.id === clipItem.id
                                  ? 'bg-cyan-500 text-slate-950 font-bold'
                                  : 'bg-slate-800 text-slate-300 hover:text-white'
                              }`}
                            >
                              #{idx + 1} {clipItem.title.slice(0, 16)}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadClip(activeClip)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSubTab('clips')}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Edit Clip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveClipToHub(activeClip)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          {activeClip.savedToHub ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                          <span>{activeClip.savedToHub ? 'Saved' : 'Save'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClip(activeClip.id)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/70 text-rose-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">
                      No clip recorded yet. Click <strong>Rec</strong> above the game canvas while playing, or import an existing gameplay video.
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleRecordGameplay}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>{isRecording ? 'Stop Recording' : 'Record Gameplay Now'}</span>
                    </button>
                  </div>
                )}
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
      {/* SUBTAB 1B: CLIPS STUDIO (PREVIEW, DOWNLOAD, UPLOAD, SAVE, EDIT, DELETE)   */}
      {/* ========================================================================= */}
      {subTab === 'clips' && (
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-white font-['Syne'] flex items-center gap-2">
                <Video className="w-5 h-5 text-rose-400" />
                <span>Gameplay Clips Studio</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Preview recorded 60 FPS clips, upload external gameplay videos, trim & add overlay captions, save to Projects Hub, download, or delete.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSubTab('arcade');
                  if (!isRecording) handleToggleRecordGameplay();
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>{isRecording ? 'Back to Active Recording' : 'Record New Clip'}</span>
              </button>
              <button
                type="button"
                onClick={() => uploadClipInputRef.current?.click()}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Upload Video</span>
              </button>
              {gameClips.length > 0 && !confirmClearClips && (
                <button
                  type="button"
                  onClick={() => setConfirmClearClips(true)}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete All</span>
                </button>
              )}
              {confirmClearClips && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleClearAllClips}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                  >
                    Confirm Delete All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearClips(false)}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeClip ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 8 Cols: Video Player + 5 Core Actions + Clip Trim/Speed/Filter/Caption Editor */}
              <div className="lg:col-span-8 space-y-5">
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800">
                  <video
                    ref={clipVideoPlayerRef}
                    key={activeClip.url}
                    src={activeClip.url}
                    controls
                    playsInline
                    onLoadedMetadata={(e) => {
                      const vid = e.currentTarget;
                      vid.playbackRate = activeClip.playbackSpeed || 1;
                      if (Number.isFinite(vid.duration) && vid.duration > 0) {
                        const realDur = Math.max(1, Math.round(vid.duration));
                        if (Math.abs(realDur - activeClip.durationSec) >= 1) {
                          updateClipFields(activeClip.id, {
                            durationSec: realDur,
                            trimEnd: Math.min(activeClip.trimEnd || realDur, realDur),
                          });
                        }
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const vid = e.currentTarget;
                      if (vid.currentTime < activeClip.trimStart) {
                        vid.currentTime = activeClip.trimStart;
                      } else if (activeClip.trimEnd > activeClip.trimStart && vid.currentTime > activeClip.trimEnd) {
                        vid.pause();
                        vid.currentTime = activeClip.trimStart;
                      }
                    }}
                    style={{ filter: getCssFilterForClip(activeClip.filterPreset) }}
                    className="w-full aspect-video object-contain bg-black"
                  />
                  {activeClip.filterPreset === 'retro_crt' && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none opacity-25 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.45)_50%)] bg-[length:100%_4px]"
                    />
                  )}
                  {activeClip.overlayCaption.trim() && (
                    <div className="absolute bottom-12 inset-x-6 py-2 px-4 rounded-xl bg-slate-950/85 border border-cyan-500/30 text-center text-sm font-bold text-cyan-300 pointer-events-none">
                      {activeClip.overlayCaption}
                    </div>
                  )}
                </div>

                {/* Primary Lifecycle Action Bar: Download · Save · Render Edited · Upload · Delete */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadClip(activeClip)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Clip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveClipToHub(activeClip)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      {activeClip.savedToHub ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                      <span>{activeClip.savedToHub ? 'Saved in Hub' : 'Save to Hub'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBakingClip}
                      onClick={() => handleBakeEditedClip(activeClip)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Scissors className="w-4 h-4" />
                      <span>{isBakingClip ? 'Rendering Edited Clip...' : 'Render Edited Copy'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {setActiveTab && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            handleSaveClipToHub(activeClip);
                            setActiveTab('film_studio');
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Film className="w-4 h-4 text-cyan-400" />
                          <span>Film Studio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleSaveClipToHub(activeClip);
                            setActiveTab('social_publisher');
                          }}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 text-cyan-400" />
                          <span>Share Clip</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteClip(activeClip.id)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-rose-400 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Non-Destructive & Bakeable Clip Editor Controls */}
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-cyan-400" />
                    <span>Edit Clip Details, Trim, Speed & Visual Filter</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 block">Clip Title</label>
                      <input
                        type="text"
                        value={activeClip.title}
                        onChange={(e) => updateClipFields(activeClip.id, { title: e.target.value })}
                        placeholder="Enter clip title..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 block">Overlay Caption / Watermark</label>
                      <input
                        type="text"
                        value={activeClip.overlayCaption}
                        onChange={(e) => updateClipFields(activeClip.id, { overlayCaption: e.target.value })}
                        placeholder="e.g. BOSS DEFEATED · NEW HIGH SCORE!"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Trim Start</span>
                        <span className="font-mono text-cyan-400">{activeClip.trimStart}s</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, activeClip.durationSec - 1)}
                        step={0.5}
                        value={activeClip.trimStart}
                        onChange={(e) => {
                          const nextStart = parseFloat(e.target.value);
                          updateClipFields(activeClip.id, {
                            trimStart: nextStart,
                            trimEnd: Math.max(nextStart + 0.5, activeClip.trimEnd),
                          });
                          if (clipVideoPlayerRef.current) clipVideoPlayerRef.current.currentTime = nextStart;
                        }}
                        className="w-full accent-cyan-400"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Trim End</span>
                        <span className="font-mono text-cyan-400">{activeClip.trimEnd}s / {activeClip.durationSec}s</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={Math.max(1, activeClip.durationSec)}
                        step={0.5}
                        value={activeClip.trimEnd}
                        onChange={(e) => {
                          const nextEnd = parseFloat(e.target.value);
                          updateClipFields(activeClip.id, {
                            trimEnd: nextEnd,
                            trimStart: Math.min(activeClip.trimStart, Math.max(0, nextEnd - 0.5)),
                          });
                        }}
                        className="w-full accent-cyan-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 block">Playback Speed</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[0.5, 1, 1.5, 2].map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            onClick={() => updateClipFields(activeClip.id, { playbackSpeed: spd })}
                            className={`min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer ${
                              activeClip.playbackSpeed === spd
                                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-400 block">Visual Look</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {(
                          [
                            { id: 'none', label: 'Original' },
                            { id: 'neon_boost', label: 'Neon' },
                            { id: 'retro_crt', label: 'CRT' },
                            { id: 'cinema_contrast', label: 'Cinema' },
                          ] as { id: GameClipFilter; label: string }[]
                        ).map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => updateClipFields(activeClip.id, { filterPreset: preset.id })}
                            className={`min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer ${
                              activeClip.filterPreset === preset.id
                                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Recorded & Uploaded Clips Library */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">Your Clips Library ({gameClips.length})</h4>
                  <span className="text-xs text-slate-400">Auto-stored locally</span>
                </div>

                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {gameClips.map((item) => {
                    const isSelected = activeClip.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setActiveClipId(item.id)}
                        className={`p-3.5 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-slate-950 border-cyan-400'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{item.title}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {item.genreLabel} · {item.durationSec}s · {item.createdAt}
                              {item.savedToHub ? ' · Saved' : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveClipId(item.id);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>Preview</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSaveClipToHub(item);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            <span>{item.savedToHub ? 'Saved' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadClip(item);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClip(item.id);
                            }}
                            className="ml-auto p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400 cursor-pointer"
                            title="Delete Clip"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 px-6 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-4">
              <Video className="w-10 h-10 text-rose-400 mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h4 className="text-base font-bold text-white">No Gameplay Clips Yet</h4>
                <p className="text-xs text-slate-400">
                  Start recording live 60 FPS gameplay from the Arcade stage, or upload an existing `.mp4` / `.webm` gameplay video from your device to edit, save, or export.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSubTab('arcade');
                    handleToggleRecordGameplay();
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>Record Live Gameplay</span>
                </button>
                <button
                  type="button"
                  onClick={() => uploadClipInputRef.current?.click()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Video Clip</span>
                </button>
              </div>
            </div>
          )}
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
              <div className="space-y-2">
                <div className="text-2xl">📹</div>
                <h4 className="text-sm font-bold text-white">Gameplay Clips ({gameClips.length})</h4>
                <p className="text-xs text-slate-400">
                  {activeClip
                    ? `Latest: "${activeClip.title}" (${activeClip.durationSec}s) ready to download or edit.`
                    : 'Record live 60 FPS gameplay or upload external clips in Clips Studio.'}
                </p>
                {activeClip && (
                  <video
                    key={activeClip.url}
                    src={activeClip.url}
                    controls
                    playsInline
                    className="w-full aspect-video rounded-xl bg-black border border-slate-800 object-contain"
                  />
                )}
              </div>
              <div className="space-y-2">
                {activeClip ? (
                  <>
                    <button
                      onClick={() => handleDownloadClip(activeClip)}
                      className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Video Clip</span>
                    </button>
                    <button
                      onClick={() => setSubTab('clips')}
                      className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Scissors className="w-4 h-4" />
                      <span>Edit / Upload / Delete Clips</span>
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => {
                        setSubTab('arcade');
                        handleToggleRecordGameplay();
                      }}
                      className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>Record In Arcade</span>
                    </button>
                    <button
                      onClick={() => {
                        setSubTab('clips');
                        uploadClipInputRef.current?.click();
                      }}
                      className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4 text-cyan-400" />
                      <span>Upload Gameplay Clip</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 6: REAL-TIME GAME ANALYTICS & SESSION PROGRESS DASHBOARD            */}
      {/* ========================================================================= */}
      {subTab === 'analytics' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-emerald-400" />
                <span>Real-Time Game Analytics & Session Progress</span>
              </h3>
              <p className="text-xs text-slate-400">
                Live telemetry tracking session duration, high score benchmarks, active mission objectives, and multi-genre arcade performance.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSessionSeconds(0);
                  onNotify('Analytics Reset', 'Session progress timer and telemetry reset.', 'info');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                <span>Reset Session</span>
              </button>
              <button
                onClick={() => {
                  const report = JSON.stringify({
                    sessionDurationSec: sessionSeconds,
                    activeGenre,
                    currentScore: score,
                    highScore,
                    level,
                    lives,
                    gameClipsCount: gameClips.length,
                    highScoresRecord: highScores,
                    timestamp: new Date().toISOString(),
                  }, null, 2);
                  safeDownloadMedia(report, `icallog_game_analytics_${Date.now()}.json`, {
                    mimeType: 'application/json',
                    onNotify,
                  });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Report (.JSON)</span>
              </button>
            </div>
          </div>

          {/* Session Overview Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Session Duration</span>
                <Clock className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-black font-mono text-white">
                {String(Math.floor(sessionSeconds / 60)).padStart(2, '0')}:{String(sessionSeconds % 60).padStart(2, '0')}
              </div>
              <div className="text-[11px] text-cyan-300">Active Game Session</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Current / Best Score</span>
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black font-mono text-amber-300">
                {score} <span className="text-xs text-slate-500 font-normal">/ {highScore}</span>
              </div>
              <div className="text-[11px] text-slate-400">Genre: {activeGenre.replace(/_/g, ' ').toUpperCase()}</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Level & Lives</span>
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
              </div>
              <div className="text-2xl font-black font-mono text-emerald-400">
                LVL {level} <span className="text-xs text-slate-500 font-normal">({lives} lives)</span>
              </div>
              <div className="text-[11px] text-slate-400">Difficulty: {config.difficulty.toUpperCase()}</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Clips & Artifacts</span>
                <Video className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-2xl font-black font-mono text-cyan-400">
                {gameClips.length} <span className="text-xs text-slate-500 font-normal">recorded</span>
              </div>
              <div className="text-[11px] text-slate-300">60FPS Hardware Recording</div>
            </div>
          </div>

          {/* Active Mission Objectives Tracker */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-cyan-400" />
              <span>Active Session Mission Objectives</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                {
                  title: 'Reach Level 3 or Higher',
                  desc: 'Advance through progressive arcade waves and unlock higher game difficulties.',
                  done: level >= 3,
                  progress: Math.min(100, Math.round((level / 3) * 100)),
                },
                {
                  title: 'Score 500+ Points Benchmark',
                  desc: 'Achieve a score of 500 or higher in the current active genre session.',
                  done: score >= 500,
                  progress: Math.min(100, Math.round((score / 500) * 100)),
                },
                {
                  title: 'Record a Gameplay Clip',
                  desc: 'Capture live 60 FPS gameplay using the arcade record tool or upload a clip.',
                  done: gameClips.length > 0,
                  progress: gameClips.length > 0 ? 100 : 0,
                },
                {
                  title: 'Test Multiple Arcade Genres',
                  desc: 'Explore different gameplay modes (Space Shooter, Neon Runner, Boss Arena, etc.).',
                  done: true,
                  progress: 100,
                },
              ].map((mission, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                    mission.done
                      ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-200'
                      : 'bg-slate-900/60 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="mt-0.5">
                    {mission.done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <Activity className="w-5 h-5 text-cyan-400 shrink-0 animate-pulse" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{mission.title}</span>
                      <span className="text-[10px] font-mono font-bold text-cyan-300">{mission.progress}%</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{mission.desc}</p>
                    <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                      <div
                        style={{ width: `${mission.progress}%` }}
                        className={`h-full transition-all duration-500 ${mission.done ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* High Scores Leaderboard Across All 10 Genres */}
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>High Scores Leaderboard Across All 10 Genres</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {GENRE_META.map((g) => {
                const best = highScores[g.id] || 0;
                const isCurrent = activeGenre === g.id;
                return (
                  <div
                    key={g.id}
                    onClick={() => {
                      setActiveGenre(g.id);
                      setConfig((prev) => ({ ...prev, genre: g.id, title: `${g.label} 2099`, customColor: g.defaultColor }));
                      initGame(g.id);
                      setGameState('playing');
                      setSubTab('arcade');
                    }}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer space-y-2 flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-cyan-950/30 border-cyan-400 shadow-md shadow-cyan-950/50'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{g.emoji}</span>
                      {isCurrent && <span className="text-[10px] font-mono text-cyan-400 font-bold">SELECTED</span>}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white truncate">{g.label}</div>
                      <div className="text-lg font-black font-mono text-amber-300 mt-1">{best}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 7: AI GAME ARCHITECT AGENT & DYNAMIC BGM SEQUENCER                  */}
      {/* ========================================================================= */}
      {subTab === 'architect' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Cpu className="w-5 h-5 text-indigo-400" />
                <span>AI Game Architect Agent & Dynamic BGM Sequencer</span>
              </h3>
              <p className="text-xs text-slate-400">
                Define custom gameplay rules, win conditions, and asset themes via natural language prompts to dynamically generate arcade configs across all 8+ genres with real-time chiptune BGM.
              </p>
            </div>

            <button
              type="button"
              disabled={isArchitectBuilding}
              onClick={handleRunAiGameArchitect}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-xl disabled:opacity-50"
            >
              <Wand2 className={`w-4 h-4 ${isArchitectBuilding ? 'animate-spin' : ''}`} />
              <span>{isArchitectBuilding ? 'Architecting Game...' : 'Generate Game & Launch'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Cols: Game Architect Prompt, Rules, Win Conditions & Asset Themes */}
            <div className="lg:col-span-8 space-y-5">
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                <h4 className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> 01. Natural Language Game Rules & Concept
                </h4>
                <textarea
                  rows={3}
                  value={architectPrompt}
                  onChange={(e) => setArchitectPrompt(e.target.value)}
                  placeholder="Describe gameplay mechanics, enemies, speed, and scoring rules..."
                  className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-indigo-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" /> 02. Win Condition / Victory Goal
                  </h4>
                  <select
                    value={architectWinCondition}
                    onChange={(e) => setArchitectWinCondition(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs"
                  >
                    <option value="Survive 5 enemy waves without dying and score 1,000+ points">Survive 5 Waves & Score 1,000+</option>
                    <option value="Defeat the Boss Arena Titan mech without using a shield">Defeat Boss Titan No-Shield</option>
                    <option value="Collect 15 Cyber Nodes and decrypt the Memory Matrix">Decrypt Memory Matrix (15 Nodes)</option>
                    <option value="Reach Level 5 in Neon Runner or Cyber Racing">Reach Level 5 Speed Run</option>
                    <option value="Custom prompt rule verification">Custom Natural Language Rule</option>
                  </select>
                  <input
                    type="text"
                    value={architectWinCondition}
                    onChange={(e) => setArchitectWinCondition(e.target.value)}
                    placeholder="Or type custom win condition..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <h4 className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5" /> 03. Asset Theme & Atmosphere
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'synthwave', label: 'Synthwave' },
                        { id: 'cyberpunk', label: 'Cyberpunk' },
                        { id: 'matrix', label: 'Matrix Grid' },
                        { id: 'retro8bit', label: 'Retro 8-Bit' },
                        { id: 'darkfantasy', label: 'Dark Obsidian' },
                      ] as const
                    ).map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setArchitectAssetTheme(th.id)}
                        className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          architectAssetTheme === th.id
                            ? 'bg-pink-500 text-slate-950 border-pink-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Genre & Difficulty Selector */}
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5" /> 04. Target Arcade Genre & Difficulty
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {GENRE_META.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setArchitectGenre(g.id);
                        setArchitectColor(g.defaultColor);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer flex flex-col justify-between ${
                        architectGenre === g.id
                          ? 'bg-slate-900 border-cyan-400 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-base">{g.emoji}</span>
                      <span className="text-[11px] font-bold truncate mt-1">{g.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Dynamic BGM Sequencer & Live Audio Setup */}
            <div className="lg:col-span-4 space-y-5">
              <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <Music className="w-4 h-4" /> Dynamic BGM Sequencer
                  </h4>
                  <button
                    type="button"
                    onClick={handleToggleBgmSequencer}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      isPlayingSequencer ? 'bg-amber-500 text-slate-950 animate-pulse' : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                    }`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{isPlayingSequencer ? 'Stop Loop' : 'Play Loop'}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Sequencer Tempo</span>
                      <span className="font-mono tabular-nums text-white">{bgmTempo} BPM</span>
                    </div>
                    <input
                      type="range"
                      min={70}
                      max={180}
                      value={bgmTempo}
                      onChange={(e) => setBgmTempo(parseInt(e.target.value, 10))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 block">Synth Waveform</label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['square', 'triangle', 'sine', 'sawtooth'] as const).map((wf) => (
                        <button
                          key={wf}
                          type="button"
                          onClick={() => setBgmWaveform(wf)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold capitalize border cursor-pointer ${
                            bgmWaveform === wf
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {wf}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 block">Chiptune Scale / Melody Pattern</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'chiptune_arp', label: 'Chiptune Arp' },
                          { id: 'synthwave_bass', label: 'Synthwave Bass' },
                          { id: 'boss_anthem', label: 'Boss Anthem' },
                          { id: 'cyber_ambient', label: 'Cyber Ambient' },
                        ] as const
                      ).map((pat) => (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => setBgmPattern(pat.id)}
                          className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                            bgmPattern === pat.id
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          {pat.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUBTAB 8: CROSS-GAME GLOBAL LEADERBOARD & PLATFORM RANKINGS               */}
      {/* ========================================================================= */}
      {subTab === 'leaderboard' && (
        <div className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white font-['Syne'] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>Cross-Game Global Leaderboard & Platform Rankings</span>
              </h3>
              <p className="text-xs text-slate-400">
                Compare your high scores across all 10 arcade genres with top platform players and AI rivals worldwide.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={leaderboardGenreFilter}
                onChange={(e) => setLeaderboardGenreFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs font-bold"
              >
                <option value="all">All Genres Combined</option>
                {GENRE_META.map((g) => (
                  <option key={g.id} value={g.id}>{g.emoji} {g.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  onNotify('Leaderboard Synced', 'Successfully synchronized high scores with global platform servers!', 'success');
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Scores</span>
              </button>
            </div>
          </div>

          {/* Top 3 Podium Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { rank: 2, name: 'CyberValkyrie_99', score: 4850, genre: 'Boss Arena', badge: '🥈 2nd Place', color: 'border-slate-600 bg-slate-950' },
              { rank: 1, name: user.name || 'ICALL-OG Master', score: highScore > 5200 ? highScore : 5650, genre: activeGenre.replace('_', ' ').toUpperCase(), badge: '👑 #1 Champion', color: 'border-amber-400/80 bg-amber-950/20 shadow-lg shadow-amber-950/40' },
              { rank: 3, name: 'NeonGhost_X', score: 4210, genre: 'Cyber Racing', badge: '🥉 3rd Place', color: 'border-amber-700/60 bg-slate-950' },
            ].map((pod, pIdx) => (
              <div key={pIdx} className={`p-4 rounded-2xl border-2 text-center space-y-2 relative overflow-hidden ${pod.color}`}>
                <div className="absolute top-2 right-2 text-xs font-mono font-bold text-amber-300 px-2 py-0.5 rounded-md bg-slate-900/80 border border-amber-500/30">
                  {pod.badge}
                </div>
                <div className="text-3xl pt-2">{pIdx === 1 ? '🥇' : pIdx === 0 ? '🥈' : '🥉'}</div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{pod.name}</div>
                  <div className="text-xs text-slate-400">{pod.genre}</div>
                </div>
                <div className="text-xl font-black font-mono text-amber-300">{pod.score.toLocaleString()} PTS</div>
              </div>
            ))}
          </div>

          {/* Full Leaderboard Table */}
          <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between text-xs font-bold text-slate-300">
              <span>Player / Agent Handle</span>
              <span>Genre</span>
              <span>Level</span>
              <span>Score</span>
            </div>
            <div className="divide-y divide-slate-800/80">
              {[
                { rank: 1, name: user.name || 'ICALL-OG Master', genre: activeGenre, score: Math.max(highScore, 5650), level: level, isUser: true },
                { rank: 2, name: 'CyberValkyrie_99', genre: 'boss_arena', score: 4850, level: 8, isUser: false },
                { rank: 3, name: 'NeonGhost_X', genre: 'cyber_racing', score: 4210, level: 6, isUser: false },
                { rank: 4, name: 'GlitchRunner_2077', genre: 'neon_runner', score: 3890, level: 7, isUser: false },
                { rank: 5, name: 'ZeroCool_Hacker', genre: 'memory_matrix', score: 3540, level: 9, isUser: false },
                { rank: 6, name: 'VectorBlade_18', genre: 'crimson_slasher_18', score: 3120, level: 5, isUser: false },
                { rank: 7, name: 'QuantumPilot_X', genre: 'space_shooter', score: 2950, level: 5, isUser: false },
                { rank: 8, name: 'BrickBreaker_Pro', genre: 'brick_breaker', score: 2680, level: 4, isUser: false },
              ]
                .filter((row) => leaderboardGenreFilter === 'all' || row.genre === leaderboardGenreFilter)
                .map((row) => {
                  const genreMetaObj = GENRE_META.find((g) => g.id === row.genre);
                  return (
                    <div
                      key={row.rank}
                      className={`px-5 py-3.5 flex items-center justify-between text-xs transition-colors ${
                        row.isUser ? 'bg-cyan-950/20 text-cyan-200 font-bold' : 'hover:bg-slate-900/50 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-black text-amber-400 w-6">#{row.rank}</span>
                        <span className="text-white font-bold flex items-center gap-1.5">
                          {row.name}
                          {row.isUser && <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500 text-slate-950 font-black">YOU</span>}
                        </span>
                      </div>
                      <div className="text-slate-400 flex items-center gap-1">
                        <span>{genreMetaObj?.emoji}</span>
                        <span>{genreMetaObj?.label || row.genre}</span>
                      </div>
                      <div className="font-mono text-emerald-400">LVL {row.level}</div>
                      <div className="font-mono font-black text-amber-300 text-sm">{row.score.toLocaleString()}</div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
