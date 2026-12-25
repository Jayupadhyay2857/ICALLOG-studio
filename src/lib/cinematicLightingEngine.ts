export type LightingPresetId =
  | 'auto'
  | 'neon_noir'
  | 'chiaroscuro'
  | 'golden_hour'
  | 'moonlit_fog'
  | 'candlelight'
  | 'high_key'
  | 'cold_thriller';

export type ContrastRatio = '2:1' | '4:1' | '8:1' | '16:1';

export type LightingMotionMode = 'static' | 'pulse' | 'flicker';

export interface CinematicLightingCue {
  shotNumber: number;
  setup: string;
  keyLight: string;
  fillAndBack: string;
  colorTempK: number;
  contrastRatio: ContrastRatio;
  accentHex: string;
  secondaryHex: string;
  transitionCue: string;
  moodNote: string;
  gelPair: string;
}

export interface LightingPresetConfig {
  id: LightingPresetId;
  label: string;
  shortDesc: string;
  defaultTempK: number;
  defaultContrast: ContrastRatio;
  accentHex: string;
  secondaryHex: string;
  gelPair: string;
  baseSetup: string;
  keyTemplate: string;
  fillTemplate: string;
  transitionStyle: string;
  moodSummary: string;
}

export const LIGHTING_PRESETS: LightingPresetConfig[] = [
  {
    id: 'auto',
    label: 'Auto (Match Genre)',
    shortDesc: 'AI selects optimal cinematography palette for your genre.',
    defaultTempK: 5200,
    defaultContrast: '4:1',
    accentHex: '#38bdf8',
    secondaryHex: '#f59e0b',
    gelPair: 'CTB + Warm Amber',
    baseSetup: 'Dynamic Adaptive Three-Point',
    keyTemplate: 'Directional soft key aligned to emotional beat',
    fillTemplate: 'Controlled negative fill with subtle rim separation',
    transitionStyle: 'Motivated rack-dimmer shift across cuts',
    moodSummary: 'Balanced narrative depth guided by scene tension.',
  },
  {
    id: 'neon_noir',
    label: 'Cyberpunk Neon Noir',
    shortDesc: 'Electric cyan & magenta rim lights through wet haze.',
    defaultTempK: 6800,
    defaultContrast: '8:1',
    accentHex: '#22d3ee',
    secondaryHex: '#e879f9',
    gelPair: 'Cyan 116 + Magenta 128',
    baseSetup: 'Cross-Color Split Neon',
    keyTemplate: 'Hard electric cyan tube key from 60° camera-left',
    fillTemplate: 'Deep magenta kicker rim slicing through rain haze',
    transitionStyle: 'Micro-flicker neon ballast pulse on reveal beats',
    moodSummary: 'High-tech alienation with vivid reflective highlights.',
  },
  {
    id: 'chiaroscuro',
    label: 'Chiaroscuro (Rembrandt)',
    shortDesc: 'Sculpted deep shadows with tight directional key pools.',
    defaultTempK: 3800,
    defaultContrast: '16:1',
    accentHex: '#f59e0b',
    secondaryHex: '#334155',
    gelPair: 'Half CTO + Negative Fill',
    baseSetup: 'Single-Source Rembrandt Pool',
    keyTemplate: 'Hard Fresnel spotlight through 4×4 flag, 45° elevation',
    fillTemplate: 'Ultra-low ambient bounce with solid black floppy fill',
    transitionStyle: 'Slow iris-down fade isolating protagonist silhouette',
    moodSummary: 'Timeless dramatic gravity and moral ambiguity.',
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour Anamorphic',
    shortDesc: 'Low-angle warm amber backlight with soft lens flares.',
    defaultTempK: 3200,
    defaultContrast: '2:1',
    accentHex: '#fb923c',
    secondaryHex: '#fde047',
    gelPair: 'Full CTO + Soft Gold Bounce',
    baseSetup: 'Low Sun Back-Key + Silk Fill',
    keyTemplate: 'Sweeping low-angle tungsten sun key raking across lens',
    fillTemplate: 'Unbleached muslin warm bounce filling eye sockets',
    transitionStyle: 'Gradual dusk roll from 3400K to 2800K over 4s',
    moodSummary: 'Nostalgic warmth, wonder, and sweeping scale.',
  },
  {
    id: 'moonlit_fog',
    label: 'Moonlit Volumetric Fog',
    shortDesc: 'Cool silver-blue god rays piercing dense night mist.',
    defaultTempK: 7600,
    defaultContrast: '8:1',
    accentHex: '#60a5fa',
    secondaryHex: '#1e3a8a',
    gelPair: 'Steel Blue 117 + Full CTB',
    baseSetup: 'Overhead Moonlight + Haze Beams',
    keyTemplate: 'Elevated HMIs diffused through 12×12 light grid',
    fillTemplate: 'Volumetric ground haze catching crisp blue edge rays',
    transitionStyle: 'Drifting cloud shadow attenuation across wide frame',
    moodSummary: 'Mysterious isolation and surreal nocturnal depth.',
  },
  {
    id: 'candlelight',
    label: 'Candlelight Warm Drama',
    shortDesc: 'Intimate flickering amber practicals with velvety falloff.',
    defaultTempK: 2700,
    defaultContrast: '8:1',
    accentHex: '#f97316',
    secondaryHex: '#7c2d12',
    gelPair: 'Double CTO + Amber Practicals',
    baseSetup: 'Motivated Practical Flame Pool',
    keyTemplate: 'Soft warm LED mat mimicking flickering cluster candles',
    fillTemplate: 'Deep espresso shadows with gentle eye-light catch',
    transitionStyle: 'Organic low-frequency flicker (3–6% intensity wave)',
    moodSummary: 'Fragile intimacy, confession, and secret tension.',
  },
  {
    id: 'high_key',
    label: 'High-Key Commercial Crisp',
    shortDesc: 'Airy clean wrap lighting with vibrant neutral contrast.',
    defaultTempK: 5600,
    defaultContrast: '2:1',
    accentHex: '#e2e8f0',
    secondaryHex: '#38bdf8',
    gelPair: 'Daylight 5600K + Diffusion',
    baseSetup: 'Soft Book-Light Wrap',
    keyTemplate: 'Large 8×8 bounced soft key wrapping subject evenly',
    fillTemplate: 'Symmetrical fill cards keeping shadow troughs lifted',
    transitionStyle: 'Crisp exposure lock with gentle flare lift on peak',
    moodSummary: 'Polished clarity, optimism, and modern precision.',
  },
  {
    id: 'cold_thriller',
    label: 'Desaturated Cold Thriller',
    shortDesc: 'Sterile steel-green overhead fixtures and taut shadows.',
    defaultTempK: 6400,
    defaultContrast: '4:1',
    accentHex: '#67e8f9',
    secondaryHex: '#334155',
    gelPair: 'Quarter Plus Green + CTB',
    baseSetup: 'Top-Down Practical Fluorescent',
    keyTemplate: 'Overhead skirted tube bank sculpting hollowed cheekbones',
    fillTemplate: 'Minimal teal ambient bounce with hard dark eye-lines',
    transitionStyle: 'Subtle ballast hum dip right before sting beat',
    moodSummary: 'Clinical unease, paranoia, and suppressed dread.',
  },
];

export const CONTRAST_OPTIONS: Array<{ id: ContrastRatio; label: string }> = [
  { id: '2:1', label: '2:1 Soft Wrap' },
  { id: '4:1', label: '4:1 Dramatic' },
  { id: '8:1', label: '8:1 Noir Depth' },
  { id: '16:1', label: '16:1 Silhouette' },
];

export const MOTION_OPTIONS: Array<{ id: LightingMotionMode; label: string }> = [
  { id: 'static', label: 'Static Lock' },
  { id: 'pulse', label: 'Pulse / Shift' },
  { id: 'flicker', label: 'Neon / Flame Flicker' },
];

const HEX_REGEX = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(input: unknown, fallback: string): string {
  if (typeof input === 'string' && HEX_REGEX.test(input.trim())) {
    return input.trim().toLowerCase();
  }
  return fallback;
}

export function resolveEffectivePresetId(
  selectedPreset: LightingPresetId,
  genre: string,
  style: string
): Exclude<LightingPresetId, 'auto'> {
  if (selectedPreset !== 'auto') return selectedPreset;
  const text = `${genre} ${style}`.toLowerCase();
  if (text.includes('cyberpunk') || text.includes('sci-fi') || text.includes('anime')) return 'neon_noir';
  if (text.includes('noir') || text.includes('shadow')) return 'chiaroscuro';
  if (text.includes('thriller') || text.includes('horror') || text.includes('mystery')) return 'cold_thriller';
  if (text.includes('fantasy') || text.includes('cosmic') || text.includes('night')) return 'moonlit_fog';
  if (text.includes('bollywood') || text.includes('drama') || text.includes('romance')) return 'golden_hour';
  return 'high_key';
}

export function getPresetConfig(id: LightingPresetId): LightingPresetConfig {
  return LIGHTING_PRESETS.find((p) => p.id === id) || LIGHTING_PRESETS[0];
}

export function kelvinToTintHex(kelvin: number): string {
  const k = Math.max(2400, Math.min(9000, kelvin));
  if (k <= 3200) return '#fb923c';
  if (k <= 4200) return '#fcd34d';
  if (k <= 5400) return '#f8fafc';
  if (k <= 6600) return '#bae6fd';
  return '#60a5fa';
}

export function buildDynamicLightingCues(params: {
  presetId: LightingPresetId;
  genre: string;
  style: string;
  colorTempK: number;
  contrastRatio: ContrastRatio;
  motionMode: LightingMotionMode;
  shotCount?: number;
  aiCues?: Array<Partial<CinematicLightingCue>>;
}): CinematicLightingCue[] {
  const effectiveId = resolveEffectivePresetId(params.presetId, params.genre, params.style);
  const preset = getPresetConfig(effectiveId);
  const count = params.shotCount || 3;

  const shotArcs = [
    {
      label: 'Act I — Establishing',
      tempDelta: 200,
      keyPrefix: 'Wide frame:',
      transition:
        params.motionMode === 'flicker'
          ? 'Intermittent distant practical flicker opening the world'
          : params.motionMode === 'pulse'
          ? 'Slow 3s dimmer swell revealing environment silhouette'
          : 'Locked atmospheric exposure anchoring scene geography',
      mood: 'Sets scale, spatial depth, and visual signature.',
    },
    {
      label: 'Act II — Emotional Close-Up',
      tempDelta: -250,
      keyPrefix: 'Tight portrait:',
      transition:
        params.motionMode === 'flicker'
          ? 'Subtle reactive edge-light shimmer echoing rising tension'
          : params.motionMode === 'pulse'
          ? 'Warm-to-cool key temperature rack across dialogue beat'
          : 'Steady sculptural eye-light keeping micro-expressions crisp',
      mood: 'Heightens intimacy and draws focus straight to the eyes.',
    },
    {
      label: 'Act III — Climax Beat',
      tempDelta: -100,
      keyPrefix: 'Hero peak:',
      transition:
        params.motionMode === 'flicker'
          ? 'High-energy strobe accent bursting into sharp rim silhouette'
          : params.motionMode === 'pulse'
          ? 'Dramatic backlight surge blooming anamorphic lens flare'
          : 'Peak contrast lock carving unmistakable hero contour',
      mood: 'Delivers maximum kinetic punch and memorable finale frame.',
    },
  ];

  const cues: CinematicLightingCue[] = [];
  for (let i = 0; i < count; i++) {
    const arc = shotArcs[i % shotArcs.length];
    const ai = params.aiCues?.[i];
    const safeTemp = Math.max(
      2400,
      Math.min(
        9000,
        typeof ai?.colorTempK === 'number' && Number.isFinite(ai.colorTempK)
          ? Math.round(ai.colorTempK)
          : Math.round(params.colorTempK + arc.tempDelta)
      )
    );
    const validRatio: ContrastRatio =
      ai?.contrastRatio === '2:1' ||
      ai?.contrastRatio === '4:1' ||
      ai?.contrastRatio === '8:1' ||
      ai?.contrastRatio === '16:1'
        ? ai.contrastRatio
        : params.contrastRatio;

    cues.push({
      shotNumber: i + 1,
      setup: typeof ai?.setup === 'string' && ai.setup.trim()
        ? ai.setup.trim()
        : `${preset.baseSetup} (${arc.label})`,
      keyLight: typeof ai?.keyLight === 'string' && ai.keyLight.trim()
        ? ai.keyLight.trim()
        : `${arc.keyPrefix} ${preset.keyTemplate}`,
      fillAndBack: typeof ai?.fillAndBack === 'string' && ai.fillAndBack.trim()
        ? ai.fillAndBack.trim()
        : preset.fillTemplate,
      colorTempK: safeTemp,
      contrastRatio: validRatio,
      accentHex: sanitizeHexColor(ai?.accentHex, preset.accentHex),
      secondaryHex: sanitizeHexColor(ai?.secondaryHex, preset.secondaryHex),
      transitionCue: typeof ai?.transitionCue === 'string' && ai.transitionCue.trim()
        ? ai.transitionCue.trim()
        : arc.transition,
      moodNote: typeof ai?.moodNote === 'string' && ai.moodNote.trim()
        ? ai.moodNote.trim()
        : `${preset.moodSummary} ${arc.mood}`,
      gelPair: typeof ai?.gelPair === 'string' && ai.gelPair.trim()
        ? ai.gelPair.trim()
        : preset.gelPair,
    });
  }

  return cues;
}

export function formatLightingSheetMarkdown(cues: CinematicLightingCue[]): string {
  return cues
    .map(
      (c) =>
        `### Shot #${c.shotNumber} — ${c.setup}\n- **Key Light:** ${c.keyLight}\n- **Fill & Back/Rim:** ${c.fillAndBack}\n- **Color Temp:** ${c.colorTempK}K | **Contrast Ratio:** ${c.contrastRatio} | **Gels:** ${c.gelPair}\n- **Palette:** ${c.accentHex} / ${c.secondaryHex}\n- **Transition Cue:** ${c.transitionCue}\n- **Mood Note:** ${c.moodNote}`
    )
    .join('\n\n');
}
