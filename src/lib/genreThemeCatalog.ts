export interface AppUiThemePreset {
  id: string;
  name: string;
  mode: 'light' | 'dark';
  bgMain: string;
  bgHeader: string;
  bgSurface: string;
  bgElevated: string;
  bgInput: string;
  borderStrong: string;
  accentHex: string;
  accentSecondaryHex: string;
  heroGradient: string;
  brandGradient: string;
  inkPrimary: string;
  previewBadge: string;
}

export const APP_UI_THEMES: AppUiThemePreset[] = [
  // 8 Next-Gen Multi-Color Light Mode Combinations (Gen-Z / Arc / Figma / Neo-Pop / Y2K Daylight Style)
  {
    id: 'light_genz_pop',
    name: 'Violet × Coral Pop',
    mode: 'light',
    bgMain: '#f3f0ff',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#ede9fe',
    bgInput: '#ffffff',
    borderStrong: '#c4b5fd',
    accentHex: '#6d28d9',
    accentSecondaryHex: '#f43f5e',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #ede9fe 52%, #ffe4e6 100%)',
    brandGradient: 'linear-gradient(135deg, #6d28d9 0%, #db2777 55%, #f43f5e 100%)',
    inkPrimary: '#140e2e',
    previewBadge: 'Gen-Z Creator',
  },
  {
    id: 'light_matcha_berry',
    name: 'Matcha × Berry Punch',
    mode: 'light',
    bgMain: '#edf7f0',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#dcfce7',
    bgInput: '#ffffff',
    borderStrong: '#86efac',
    accentHex: '#059669',
    accentSecondaryHex: '#e11d48',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #dcfce7 50%, #ffe4e6 100%)',
    brandGradient: 'linear-gradient(135deg, #059669 0%, #0d9488 45%, #e11d48 100%)',
    inkPrimary: '#0c2418',
    previewBadge: 'Tokyo Matcha',
  },
  {
    id: 'light_y2k_cyber',
    name: 'Y2K Ice × Cobalt',
    mode: 'light',
    bgMain: '#eaf3ff',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#dbeafe',
    bgInput: '#ffffff',
    borderStrong: '#93c5fd',
    accentHex: '#2563eb',
    accentSecondaryHex: '#06b6d4',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #dbeafe 52%, #cffafe 100%)',
    brandGradient: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 50%, #0891b2 100%)',
    inkPrimary: '#0b192c',
    previewBadge: 'Future Frost',
  },
  {
    id: 'light_sunset_indigo',
    name: 'Peach Aura × Indigo',
    mode: 'light',
    bgMain: '#fff2ea',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#ffedd5',
    bgInput: '#ffffff',
    borderStrong: '#fdba74',
    accentHex: '#ea580c',
    accentSecondaryHex: '#4f46e5',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #ffedd5 50%, #e0e7ff 100%)',
    brandGradient: 'linear-gradient(135deg, #ea580c 0%, #db2777 50%, #4f46e5 100%)',
    inkPrimary: '#1f120b',
    previewBadge: 'Solarpunk Aura',
  },
  {
    id: 'light_shibuya_anime',
    name: 'Sakura Pink × Cyan',
    mode: 'light',
    bgMain: '#fdf0f8',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#fce7f3',
    bgInput: '#ffffff',
    borderStrong: '#f9a8d4',
    accentHex: '#db2777',
    accentSecondaryHex: '#0284c7',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #fce7f3 50%, #e0f2fe 100%)',
    brandGradient: 'linear-gradient(135deg, #db2777 0%, #9333ea 52%, #0284c7 100%)',
    inkPrimary: '#240d1d',
    previewBadge: 'Shibuya Pop',
  },
  {
    id: 'light_editorial_butter',
    name: 'Butter × Klein Blue',
    mode: 'light',
    bgMain: '#faf6e6',
    bgHeader: 'rgba(255, 253, 247, 0.92)',
    bgSurface: '#ffffff',
    bgElevated: '#fef3c7',
    bgInput: '#ffffff',
    borderStrong: '#fcd34d',
    accentHex: '#1d4ed8',
    accentSecondaryHex: '#d97706',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #fef3c7 52%, #dbeafe 100%)',
    brandGradient: 'linear-gradient(135deg, #1d4ed8 0%, #4338ca 52%, #d97706 100%)',
    inkPrimary: '#171717',
    previewBadge: 'Studio Editorial',
  },
  {
    id: 'light_mint_ultraviolet',
    name: 'Hyper Mint × Grape',
    mode: 'light',
    bgMain: '#e8fbf7',
    bgHeader: 'rgba(255, 255, 255, 0.90)',
    bgSurface: '#ffffff',
    bgElevated: '#ccfbf1',
    bgInput: '#ffffff',
    borderStrong: '#5eead4',
    accentHex: '#0d9488',
    accentSecondaryHex: '#7c3aed',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #ccfbf1 50%, #ede9fe 100%)',
    brandGradient: 'linear-gradient(135deg, #0d9488 0%, #2563eb 50%, #7c3aed 100%)',
    inkPrimary: '#082220',
    previewBadge: 'Mint × Violet',
  },
  {
    id: 'light_swiss_acid',
    name: 'Platinum × Signal Red',
    mode: 'light',
    bgMain: '#eff1f5',
    bgHeader: 'rgba(255, 255, 255, 0.92)',
    bgSurface: '#ffffff',
    bgElevated: '#e2e8f0',
    bgInput: '#ffffff',
    borderStrong: '#cbd5e1',
    accentHex: '#111827',
    accentSecondaryHex: '#ef4444',
    heroGradient: 'linear-gradient(135deg, #ffffff 0%, #f1f5f9 55%, #fee2e2 100%)',
    brandGradient: 'linear-gradient(135deg, #111827 0%, #b91c1c 55%, #ef4444 100%)',
    inkPrimary: '#090d16',
    previewBadge: 'Nothing / Swiss',
  },
  // Complete Dark Mode Themes
  {
    id: 'dark_cyber_obsidian',
    name: 'Cyber Obsidian',
    mode: 'dark',
    bgMain: '#060911',
    bgHeader: 'rgba(11, 15, 25, 0.90)',
    bgSurface: '#0f172a',
    bgElevated: '#1e293b',
    bgInput: '#090d16',
    borderStrong: '#1e293b',
    accentHex: '#06b6d4',
    accentSecondaryHex: '#6366f1',
    heroGradient: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #083344 100%)',
    brandGradient: 'linear-gradient(135deg, #06b6d4 0%, #6366f1 55%, #a855f7 100%)',
    inkPrimary: '#f8fafc',
    previewBadge: 'Default Dark',
  },
  {
    id: 'dark_synthwave_plum',
    name: 'Midnight Synthwave',
    mode: 'dark',
    bgMain: '#11061f',
    bgHeader: 'rgba(22, 9, 41, 0.90)',
    bgSurface: '#1c0c33',
    bgElevated: '#2c144d',
    bgInput: '#140826',
    borderStrong: '#4c1d95',
    accentHex: '#ec4899',
    accentSecondaryHex: '#8b5cf6',
    heroGradient: 'linear-gradient(135deg, #1c0c33 0%, #3b0764 50%, #500724 100%)',
    brandGradient: 'linear-gradient(135deg, #ec4899 0%, #a855f7 55%, #22d3ee 100%)',
    inkPrimary: '#fdf4ff',
    previewBadge: 'Neon Violet',
  },
  {
    id: 'dark_emerald_matrix',
    name: 'Emerald Matrix',
    mode: 'dark',
    bgMain: '#03120c',
    bgHeader: 'rgba(4, 24, 16, 0.90)',
    bgSurface: '#072217',
    bgElevated: '#0d3525',
    bgInput: '#041810',
    borderStrong: '#065f46',
    accentHex: '#10b981',
    accentSecondaryHex: '#06b6d4',
    heroGradient: 'linear-gradient(135deg, #072217 0%, #064e3b 50%, #083344 100%)',
    brandGradient: 'linear-gradient(135deg, #10b981 0%, #14b8a6 55%, #06b6d4 100%)',
    inkPrimary: '#ecfdf5',
    previewBadge: 'Cyber Green',
  },
  {
    id: 'dark_crimson_noir',
    name: 'Crimson Velvet 18+',
    mode: 'dark',
    bgMain: '#16050a',
    bgHeader: 'rgba(28, 6, 13, 0.90)',
    bgSurface: '#260912',
    bgElevated: '#3b0e1c',
    bgInput: '#1c060d',
    borderStrong: '#881337',
    accentHex: '#f43f5e',
    accentSecondaryHex: '#fb923c',
    heroGradient: 'linear-gradient(135deg, #260912 0%, #4c0519 50%, #431407 100%)',
    brandGradient: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 55%, #f59e0b 100%)',
    inkPrimary: '#fff1f2',
    previewBadge: 'Dark Crimson',
  },
];

export interface UniversalGenreOption {
  id: string;
  label: string;
  category: 'Arcade & Gaming' | 'Cinema & Series' | 'Anime, Cartoon & 3D' | 'Music, Song & Docs' | 'Explicit 18+ (Uncensored)';
  isMature18?: boolean;
  hint: string;
}

export const UNIVERSAL_GENRE_OPTIONS: UniversalGenreOption[] = [
  // Arcade & Gaming
  { id: 'arcade_fast', label: 'Fast Retro Arcade (Zero-Lag)', category: 'Arcade & Gaming', hint: 'Lightweight 60FPS fast action for any phone/PC/controller' },
  { id: 'cyber_racing', label: 'Turbo Racing & Drift', category: 'Arcade & Gaming', hint: 'High-speed vehicles, nitro boost, neon highway tracks' },
  { id: 'boss_mech_raid', label: 'Boss Arena & Mech Combat', category: 'Arcade & Gaming', hint: '360° arena combat, titan boss phases, rapid weapons' },
  { id: 'rpg_dungeon_fantasy', label: 'RPG Dungeon, Fantasy & Quest', category: 'Arcade & Gaming', hint: 'Swords, magic, mythical creatures, hero progression' },
  { id: 'puzzle_strategy_hack', label: 'Puzzle, Brain & Cyber Hack', category: 'Arcade & Gaming', hint: 'Reflex nodes, tactical patterns, smart progression' },

  // Cinema & Series
  { id: 'action_blockbuster', label: 'Action & Spy Blockbuster', category: 'Cinema & Series', hint: 'Explosive stunts, hero vs villain, dynamic camera chases' },
  { id: 'bollywood_desi_mass', label: 'Bollywood, South & Desi Mass', category: 'Cinema & Series', hint: 'Larger-than-life emotion, desi dialogue, vibrant colors & beats' },
  { id: 'scifi_cyberpunk', label: 'Sci-Fi, Cyberpunk & Space', category: 'Cinema & Series', hint: 'Futuristic cities, holograms, AI androids, cosmic worlds' },
  { id: 'thriller_mystery_crime', label: 'Thriller, Crime & Detective Noir', category: 'Cinema & Series', hint: 'Suspense, plot twists, moody rain-soaked atmosphere' },
  { id: 'romance_drama', label: 'Romance, Emotional & Drama', category: 'Cinema & Series', hint: 'Heartfelt chemistry, cinematic lighting, poetic storytelling' },
  { id: 'comedy_meme_satire', label: 'Comedy, Fun & Viral Entertainment', category: 'Cinema & Series', hint: 'Witty punchlines, playful expressions, energetic timing' },

  // Anime, Cartoon & 3D
  { id: 'anime_shonen_seinen', label: 'Japanese Anime & Manga', category: 'Anime, Cartoon & 3D', hint: ' Crisp cel-shaded anime aura, dynamic speedlines, expressive eyes' },
  { id: 'cartoon_2d_toon', label: '2D Cartoon & Toon World', category: 'Anime, Cartoon & 3D', hint: 'Colorful classic & modern cartoon style, playful physics' },
  { id: 'animation_3d_pixar', label: '3D CGI Animation & Stylized Low-Poly', category: 'Anime, Cartoon & 3D', hint: 'Smooth 3D characters, rigged motion, clean optimized geometry' },
  { id: 'ghibli_watercolor', label: 'Pastoral Watercolor Fantasy', category: 'Anime, Cartoon & 3D', hint: 'Lush hand-painted skies, nature breeze, warm nostalgia' },

  // Music, Song & Docs
  { id: 'music_pop_hiphop_edm', label: 'Song, Rap, Punjabi & EDM Drop', category: 'Music, Song & Docs', hint: 'Catchy hooks, verses, BPM rhythm, basslines & vocals' },
  { id: 'sufi_lofi_melody', label: 'Lo-Fi, Sufi, Acoustic & Soul', category: 'Music, Song & Docs', hint: 'Warm instruments, peaceful atmosphere, deep lyrics' },
  { id: 'executive_docs_ppt', label: 'Pro Document, Pitch PPT & Data Sheet', category: 'Music, Song & Docs', hint: 'Structured headings, executive tables, actionable breakdown' },

  // Explicit 18+ (Uncensored)
  { id: 'crimson_slasher_18', label: '18+ Crimson Horror & Slasher (Uncensored)', category: 'Explicit 18+ (Uncensored)', isMature18: true, hint: 'Unrestricted visceral survival horror, blood-moon intensity' },
  { id: 'velvet_noir_18', label: '18+ Dark Erotic & Cyber Noir (Uncensored)', category: 'Explicit 18+ (Uncensored)', isMature18: true, hint: 'Mature dark neon underworld, bold adult noir aesthetics' },
  { id: 'passionate_romance_18', label: '18+ Bold Adult Romance & Drama (Uncensored)', category: 'Explicit 18+ (Uncensored)', isMature18: true, hint: 'Intimate passionate chemistry, moody velvet lighting' },
  { id: 'grindhouse_unrated_18', label: '18+ Unrated Grindhouse & Rebel Action', category: 'Explicit 18+ (Uncensored)', isMature18: true, hint: 'Raw unfiltered underground action & fearless attitude' },
];

export interface CreativeMoodTheme {
  id: string;
  label: string;
  styleDirective: string;
}

export const CREATIVE_MOOD_THEMES: CreativeMoodTheme[] = [
  { id: 'neon_cyberpunk', label: 'Neon Cyberpunk', styleDirective: 'high-contrast neon cyan & magenta cyberpunk theme' },
  { id: 'retro_arcade_pixel', label: 'Retro Fast Arcade', styleDirective: 'crisp lightweight low-graphic retro arcade 60fps theme' },
  { id: 'bright_daylight', label: 'Bright Daylight Clean', styleDirective: 'bright sunlit vivid colors and crystal-clear daylight visibility' },
  { id: 'dark_crimson_gothic', label: 'Dark Crimson Blood-Moon', styleDirective: 'intense dark crimson gothic shadow & ember theme' },
  { id: 'cinema_imax_gold', label: '70mm IMAX Cinema', styleDirective: 'anamorphic widescreen golden-hour & teal blockbuster theme' },
  { id: 'anime_vibrant', label: 'Vibrant Anime / Toon', styleDirective: 'expressive colorful anime & cartoon cel-shaded theme' },
  { id: 'desi_royal_festive', label: 'Desi Royal & Festive', styleDirective: 'rich Indian royal gold,ruby & festive energetic theme' },
  { id: 'minimal_executive', label: 'Minimal Executive Pro', styleDirective: 'clean modern structured minimalist studio theme' },
];

export function composeStructuredStudioPrompt(params: {
  basePrompt: string;
  genreId: string;
  customGenre?: string;
  moodThemeId: string;
  description: string;
  lowLagMode?: boolean;
}): string {
  const genreObj = UNIVERSAL_GENRE_OPTIONS.find((g) => g.id === params.genreId);
  const genreTitle = params.customGenre?.trim() || genreObj?.label || params.genreId.replace(/_/g, ' ');
  const moodObj = CREATIVE_MOOD_THEMES.find((m) => m.id === params.moodThemeId);
  const moodTitle = moodObj ? `${moodObj.label} (${moodObj.styleDirective})` : params.moodThemeId;

  const parts: string[] = [];
  if (params.basePrompt.trim()) {
    parts.push(params.basePrompt.trim());
  } else {
    parts.push(`Create a ${genreTitle} masterpiece`);
  }

  parts.push(`Genre: ${genreTitle}.`);
  parts.push(`Theme & Visual Mood: ${moodTitle}.`);

  if (params.description.trim()) {
    parts.push(`Detailed Description & Specifications: ${params.description.trim()}`);
  }

  if (params.lowLagMode) {
    parts.push('Optimization: Fast lightweight low-lag 60FPS smooth execution across mobile, touch, joystick & PC.');
  }

  return parts.join(' | ');
}
