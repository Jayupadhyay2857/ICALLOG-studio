import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Music,
  Box,
  FolderKanban,
  ArrowRight,
  Award,
  Layers,
  LogIn,
  Gamepad2,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Compass,
  Camera,
  Wand2,
  RefreshCw,
  Copy,
  Check,
  Film,
  Image as ImageIcon,
  Video,
  Search,
  ArrowUpDown,
  Download,
  Maximize2,
  X,
} from 'lucide-react';
import { ActiveTab, UserProfile, GenerationAsset } from '../types.ts';
import {
  DynamicBlogShowcaseItem,
  TutorialShowcaseCategory,
  fetchDynamicBlogShowcases,
  generateDynamicBlogShowcase,
  triggerImageGen,
} from '../lib/api.ts';

import cinemaAnimeImg from '../assets/images/cinema_anime_showcase_1792941414310.jpg';
import arcadeGamingImg from '../assets/images/arcade_gaming_showcase_1792941415065.jpg';
import musicMixtureImg from '../assets/images/music_mixture_showcase_1792941417615.jpg';
import webgl3dImg from '../assets/images/webgl_3d_metaverse_1792941418019.jpg';
import officeDesignImg from '../assets/images/office_design_suite_1792941418521.jpg';

interface WelcomeBlogProps {
  onSelectTab: (tab: ActiveTab) => void;
  user: UserProfile;
  onOpenVipModal: () => void;
  onOpenProfileModal?: (tab?: 'auth' | 'profile' | 'personas' | 'vip' | 'cookies') => void;
}

interface ResilientShowcaseImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

const ResilientShowcaseImage: React.FC<ResilientShowcaseImageProps> = ({
  src,
  fallbackSrc,
  alt,
  fallbackTitle,
  className = 'w-full h-full object-cover',
}) => {
  const [currentSrc, setCurrentSrc] = useState(src || fallbackSrc || '');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setCurrentSrc(src || fallbackSrc || '');
    setHasError(false);
  }, [src, fallbackSrc]);

  if (!currentSrc || hasError) {
    return (
      <div className="w-full h-full min-h-[220px] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex flex-col items-center justify-center p-6 text-center keep-dark-stage">
        <Sparkles className="w-8 h-8 text-cyan-400 mb-2" />
        <span className="text-sm font-bold text-white">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (fallbackSrc && currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        } else {
          setHasError(true);
        }
      }}
      className={className}
    />
  );
};

type TutorialSortOption = 'featured' | 'newest' | 'title_asc' | 'steps_desc';

const TUTORIAL_CATEGORY_TABS: {
  id: TutorialShowcaseCategory;
  label: string;
  defaultFeature: ActiveTab;
}[] = [
  { id: 'all', label: 'All Categories', defaultFeature: 'game_studio' },
  { id: 'creative_ai', label: 'Creative AI', defaultFeature: 'game_studio' },
  { id: '3d_modeling', label: '3D Modeling', defaultFeature: '3d_engine' },
  { id: 'video_editing', label: 'Video Editing', defaultFeature: 'media_mixer' },
  { id: 'prompt_engineering', label: 'Prompt Engineering', defaultFeature: 'quantum_director' },
];

const CATEGORY_DISPLAY_LABELS: Record<Exclude<TutorialShowcaseCategory, 'all'>, string> = {
  creative_ai: 'Creative AI',
  '3d_modeling': '3D Modeling',
  video_editing: 'Video Editing',
  prompt_engineering: 'Prompt Engineering',
};

function resolveShowcaseCategory(
  item: DynamicBlogShowcaseItem
): Exclude<TutorialShowcaseCategory, 'all'> {
  if (item.category) return item.category;
  const hay = `${item.tutorialTitle} ${item.badgeLabel} ${item.summary} ${item.samplePrompt}`.toLowerCase();
  if (
    item.featureId === 'quantum_director' ||
    hay.includes('prompt engineering') ||
    hay.includes('prompt expansion') ||
    hay.includes('master prompt') ||
    hay.includes('description box') && hay.includes('blueprint')
  ) {
    return 'prompt_engineering';
  }
  if (
    ['3d_engine', 'holo_sculpt_3d', 'metaverse_world', 'exoplanet_world', 'digital_twin'].includes(
      item.featureId
    ) ||
    hay.includes('3d ') ||
    hay.includes('rigging') ||
    hay.includes('webgl') ||
    hay.includes('gltf')
  ) {
    return '3d_modeling';
  }
  if (
    [
      'film_studio',
      'video_audio',
      'media_mixer',
      'auto_dubbing',
      'neural_cinema',
      'manga_storyboard',
      'pro_camera',
    ].includes(item.featureId) ||
    hay.includes('video editing') ||
    hay.includes('lip-sync') ||
    hay.includes('cinema') ||
    hay.includes('mixture')
  ) {
    return 'video_editing';
  }
  return 'creative_ai';
}

function resolveVaultAssetCategory(
  asset: GenerationAsset
): Exclude<TutorialShowcaseCategory, 'all'> {
  const promptLower = `${asset.title} ${asset.prompt}`.toLowerCase();
  if (
    promptLower.includes('prompt engineering') ||
    promptLower.includes('master prompt') ||
    promptLower.includes('style chain')
  ) {
    return 'prompt_engineering';
  }
  if (asset.assetType === '3d_model' || promptLower.includes('3d') || promptLower.includes('mesh')) {
    return '3d_modeling';
  }
  if (
    asset.assetType === 'video_8k' ||
    asset.assetType === 'screenplay' ||
    asset.assetType === 'shotlist'
  ) {
    return 'video_editing';
  }
  return 'creative_ai';
}

const CORE_DYNAMIC_SEED_SHOWCASES: (DynamicBlogShowcaseItem & {
  localFallbackImg: string;
  accentColor: string;
  secondaryColor: string;
})[] = [
  {
    id: 'seed_arcade_60fps',
    featureId: 'game_studio',
    targetTab: 'game_studio',
    category: 'creative_ai',
    tutorialTitle: 'Zero-Lag 60FPS Arcade Games, Joystick & Rec Clip Vault',
    badgeLabel: 'Game Studio · 60 FPS',
    summary:
      'Build & play lightweight 60FPS Space, Cyber Racing, Boss Arena, RPG, Puzzle & 18+ Slasher games using Touch Drag, On-Screen D-Pad, or Bluetooth Gamepad—and record/trim/download WebM gameplay clips.',
    narrationScript:
      'Game Studio me aap prompt aur description box se kam graphic wale fast 60 FPS arcade games bana sakte hain, touch ya controller se khel sakte hain, aur gameplay clips record karke download kar sakte hain.',
    samplePrompt:
      'Neon highway turbo drift racing arcade game with nitro pickups, boss helicopter chase, and smooth 60fps touch controls',
    steps: [
      {
        stepNumber: 1,
        heading: 'Choose Genre & Prompt Your Game',
        instruction: 'Select Space, Racing, Boss Arena, RPG or 18+ Slasher and describe your rules in the Description Box.',
        visualCue: 'Prompt → Genre + Description',
      },
      {
        stepNumber: 2,
        heading: 'Play with Touch Drag, D-Pad or Gamepad',
        instruction: 'Test instantly at 60 FPS on any phone, tablet or PC with zero lag and instant physics sliders.',
        visualCue: 'Multi-Controller Stage',
      },
      {
        stepNumber: 3,
        heading: 'Record, Trim, Upload & Export Clip',
        instruction: 'Capture live WebM gameplay clips, trim/rename in the Clip Vault, or export standalone HTML5.',
        visualCue: 'Gameplay Clip Vault',
      },
    ],
    showcaseImageUrl: arcadeGamingImg,
    localFallbackImg: arcadeGamingImg,
    showcaseImagePrompt: 'Sleek wireless controller and tablet running a 60fps retro-neon galaxy racing arcade game',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
    accentColor: '#06b6d4',
    secondaryColor: '#3b82f6',
    createdAt: '2026-10-25T08:08:00.000Z',
  },
  {
    id: 'seed_3d_metaverse',
    featureId: '3d_engine',
    targetTab: '3d_engine',
    category: '3d_modeling',
    tutorialTitle: '3D WebGL 17-Bone Character Rigging, PBR Shaders & GLTF Export',
    badgeLabel: '3D WebGL & Rigging',
    summary:
      'Synthesize 3D meshes from text or 2D concepts, bind 17-bone inverse kinematics rigs, fine-tune metallic PBR shaders, and export production GLTF/OBJ files.',
    narrationScript:
      '3D WebGL Studio me text ya photo se rigged 3D character aur low-poly dunia banayein, Metaverse me touch joystick se ghoomein aur GLTF ya OBJ format me download karein.',
    samplePrompt:
      'Stylized cybernetic guardian character with clean game-ready quad topology and 17-bone humanoid rig on isometric terrain',
    steps: [
      {
        stepNumber: 1,
        heading: 'Text / Image to 3D Mesh Synthesis',
        instruction: 'Generate clean PBR 3D geometry with metallic/roughness shader controls in WebGL.',
        visualCue: '3D Viewport Mesh',
      },
      {
        stepNumber: 2,
        heading: '17-Bone Auto-Rigging & Emotes',
        instruction: 'Attach skeletal joints and preview dance/combat animations in real time.',
        visualCue: 'IK Skeleton Rig',
      },
      {
        stepNumber: 3,
        heading: 'Explore Metaverse & Export GLTF/OBJ',
        instruction: 'Walk inside spatial 3D worlds using mobile touch D-Pad or export for Unity/Unreal/Blender.',
        visualCue: 'GLTF / Metaverse',
      },
    ],
    showcaseImageUrl: webgl3dImg,
    localFallbackImg: webgl3dImg,
    showcaseImagePrompt: 'Isometric studio monitor showing a 17-bone rigged 3D character and low-poly terrain viewport',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    accentColor: '#0ea5e9',
    secondaryColor: '#6366f1',
    createdAt: '2026-10-25T08:07:00.000Z',
  },
  {
    id: 'seed_cinema_anime',
    featureId: 'film_studio',
    targetTab: 'film_studio',
    category: 'video_editing',
    tutorialTitle: 'AI Cinema, Web Series, Japanese Anime & Multi-Shot Direction',
    badgeLabel: 'Film & Video Direction',
    summary:
      'Write formatted screenplays across Hollywood, Bollywood, South Mass & World Cinema, block multi-camera trajectories, and cut Anime or 2D Cartoon storyboards.',
    narrationScript:
      'Film aur Anime Studio me aap kisi bhi movie, web series, cartoon ya anime ka screenplay, dialogues aur camera angles tayyar kar sakte hain aur pasand na aane par turant refine kar sakte hain.',
    samplePrompt:
      'Rain-soaked Mumbai cyberpunk detective thriller meets expressive cel-shaded anime rooftop chase at golden hour',
    steps: [
      {
        stepNumber: 1,
        heading: 'Pick Cinema, Series, Cartoon or Anime Genre',
        instruction: 'Choose Bollywood, Sci-Fi, Thriller, 2D Cartoon, Shonen Anime, or Mature 18+ Noir.',
        visualCue: 'Cinema & Anime Genre',
      },
      {
        stepNumber: 2,
        heading: 'Generate Screenplay & Camera Blocking',
        instruction: 'Auto-format sluglines, character dialogues, and lens trajectories from your Description Box.',
        visualCue: 'Director Script Engine',
      },
      {
        stepNumber: 3,
        heading: 'Cut Storyboards & Export to Video Suite',
        instruction: 'Send blocked scenes directly to Manga Storyboard or Cinema Video & Motion Suite in one click.',
        visualCue: 'Multi-Panel Timeline',
      },
    ],
    showcaseImageUrl: cinemaAnimeImg,
    localFallbackImg: cinemaAnimeImg,
    showcaseImagePrompt: 'Dual studio monitors displaying expressive anime sky art alongside live-action movie storyboards',
    videoPreviewUrl: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    accentColor: '#f59e0b',
    secondaryColor: '#ec4899',
    createdAt: '2026-10-25T08:06:00.000Z',
  },
  {
    id: 'seed_prompt_engineering',
    featureId: 'quantum_director',
    targetTab: 'quantum_director',
    category: 'prompt_engineering',
    tutorialTitle: 'Master Prompt Engineering: Genre Matrix, Description Box & Instant Fix',
    badgeLabel: 'Prompt Engineering',
    summary:
      'Turn short 5-word ideas into rich production blueprints using Universal Genre Selection, structured Description Box auto-fill, and live "Not Happy? Instant Fix" prompt chaining.',
    narrationScript:
      'Prompt Engineering workflow me aap chhote se idea ko Genre Matrix aur Description Box ki madad se poori detail me expand kar sakte hain aur live Instant Fix se output turant sudhar sakte hain.',
    samplePrompt:
      'Master Blueprint: Neo-Tokyo midnight ramen stall mystery — 35mm anamorphic lens, volumetric steam lighting, tactile foley soundscape, zero visual clutter',
    steps: [
      {
        stepNumber: 1,
        heading: 'Seed Idea → Genre & Theme Matrix',
        instruction: 'Start with a concise concept and lock your exact genre, mood, and daylight/obsidian visual palette.',
        visualCue: 'Genre & Mood Matrix',
      },
      {
        stepNumber: 2,
        heading: '1-Click AI Auto-Fill Description Box',
        instruction: 'Expand camera optics, pacing, physics, or document structure inside the studio Description Box.',
        visualCue: 'Blueprint Expansion',
      },
      {
        stepNumber: 3,
        heading: 'Iterative Instant Fix & Delta Refining',
        instruction: 'Apply targeted corrective prompts ("make faster", "warmer lighting", "add Hindi hook") without starting over.',
        visualCue: 'Live Delta Refine',
      },
      {
        stepNumber: 4,
        heading: 'Cross-Studio Prompt Reuse',
        instruction: 'Carry your engineered prompt across Game Studio, Film, 3D Engine, Song Studio, and Smart Docs.',
        visualCue: 'Multi-Studio Sync',
      },
    ],
    showcaseImageUrl: cinemaAnimeImg,
    localFallbackImg: cinemaAnimeImg,
    showcaseImagePrompt: 'Clean editorial creative director workstation showing structured AI prompt blueprints and visual moodboards',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
    accentColor: '#8b5cf6',
    secondaryColor: '#06b6d4',
    createdAt: '2026-10-25T08:05:30.000Z',
  },
  {
    id: 'seed_video_editing_fusion',
    featureId: 'media_mixer',
    targetTab: 'media_mixer',
    category: 'video_editing',
    tutorialTitle: 'Multi-Track Video Editing, Image+Video Mixtures & 18-Lang Dubbing',
    badgeLabel: 'Video Fusion & Dubbing',
    summary:
      'Fuse 2+ images and video clips with custom transition prompts, grade LUT lighting, and lip-sync dub dialogue into Hindi, English, Japanese & 18+ languages with .SRT subtitles.',
    narrationScript:
      'Media Mixture aur Video Dubbing Suite me do ya zyada photos aur videos ko smooth AI transitions ke saath jodein aur atharah bhashaon me lip-sync dubbing aur SRT subtitles export karein.',
    samplePrompt:
      'Seamless match-cut fusion from golden-hour drone coastal cliff shot into neon night street racer sequence with synced Hindi-English dubbing',
    steps: [
      {
        stepNumber: 1,
        heading: 'Load Image+Video or Multi-Clip Sources',
        instruction: 'Drop 2+ visual clips or still frames into Media Mixture Studio and choose blend pacing.',
        visualCue: 'Multi-Clip Timeline',
      },
      {
        stepNumber: 2,
        heading: 'Direct AI Motion Transitions & LUTs',
        instruction: 'Specify morph, whip-pan, or match-cut transitions plus HDR cinema color grading.',
        visualCue: 'Motion & LUT Grade',
      },
      {
        stepNumber: 3,
        heading: '18-Language Voice Dubbing & .SRT Export',
        instruction: 'Localize narration into 18+ global languages and download synced .SRT caption tracks.',
        visualCue: '18-Lang Dub + SRT',
      },
    ],
    showcaseImageUrl: musicMixtureImg,
    localFallbackImg: musicMixtureImg,
    showcaseImagePrompt: 'Modern non-linear video editing timeline with dual color-graded preview monitors and audio stems',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    accentColor: '#ec4899',
    secondaryColor: '#f97316',
    createdAt: '2026-10-25T08:05:00.000Z',
  },
  {
    id: 'seed_holo_sculpt_3d',
    featureId: 'holo_sculpt_3d',
    targetTab: 'holo_sculpt_3d',
    category: '3d_modeling',
    tutorialTitle: '3D Holo-Sculpt Low-Poly Meshes & Spatial Metaverse World Building',
    badgeLabel: 'Holo-Sculpt & Metaverse',
    summary:
      'Sculpt lightweight game-ready 3D props and architectural environments, optimize polygon budgets for mobile WebGL, and test walkability inside the 3D Metaverse.',
    narrationScript:
      'Holo-Sculpt 3D Studio me aap low-poly 3D props aur worlds sculpt kar sakte hain, unhe mobile performance ke liye optimize kar sakte hain aur seedha OBJ ya GLTF me save kar sakte hain.',
    samplePrompt:
      'Floating ancient sandstone sky-temple island with glowing crystal bridges, clean low-poly game topology, PBR stone textures',
    steps: [
      {
        stepNumber: 1,
        heading: 'Block Volumetric Base Primitives',
        instruction: 'Shape organic or hard-surface 3D forms with symmetry brushes and voxel smoothing.',
        visualCue: 'Volumetric Sculpt',
      },
      {
        stepNumber: 2,
        heading: 'Optimize Low-Poly Game Topology',
        instruction: 'Keep triangle counts lightweight so models run at 60 FPS on mobile and desktop browsers.',
        visualCue: 'Quad / Tri Optimizer',
      },
      {
        stepNumber: 3,
        heading: 'Stage in Metaverse or Download OBJ',
        instruction: 'Drop your sculpted asset into Spatial Metaverse World or download clean OBJ/GLTF geometry.',
        visualCue: 'Spatial Scene Export',
      },
    ],
    showcaseImageUrl: webgl3dImg,
    localFallbackImg: webgl3dImg,
    showcaseImagePrompt: '3D sculpting viewport displaying a floating low-poly temple island mesh with wireframe overlay',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
    accentColor: '#14b8a6',
    secondaryColor: '#3b82f6',
    createdAt: '2026-10-25T08:04:30.000Z',
  },
  {
    id: 'seed_song_mixtures',
    featureId: 'song_studio',
    targetTab: 'song_studio',
    category: 'creative_ai',
    tutorialTitle: 'A–Z 26-Genre Song, Lyrics, Multi-Voice Vocals & Stem Mastering',
    badgeLabel: 'Song & Audio Studio',
    summary:
      'Compose full songs and structured lyrics across 26 genres (Acoustic, Bollywood, Punjabi, Lo-Fi, Hip-Hop, EDM) with BPM tempo lock, vocal harmonies, and WAV downloads.',
    narrationScript:
      'Song Studio me aap chhabbis genres me gaane aur lyrics bana sakte hain, BPM aur vocal style set kar sakte hain, aur high quality audio download kar sakte hain.',
    samplePrompt:
      '126 BPM high-energy Hindi-Punjabi midnight highway anthem with acoustic guitar intro and punchy 808 synth drop',
    steps: [
      {
        stepNumber: 1,
        heading: 'Select from 26 A–Z Musical Genres',
        instruction: 'Pick Acoustic, Desi Folk, Trap, Synthwave, or Orchestral and lock BPM tempo.',
        visualCue: '26-Genre Audio Console',
      },
      {
        stepNumber: 2,
        heading: 'Write Verses, Chorus & Bridge Lyrics',
        instruction: 'Generate bilingual or single-language hooks and refine rhyme schemes on the fly.',
        visualCue: 'Lyric & Stem Engine',
      },
      {
        stepNumber: 3,
        heading: 'Synthesize Vocals & Export WAV',
        instruction: 'Preview multi-stem playback and download studio-ready WAV audio tracks.',
        visualCue: 'Master WAV Export',
      },
    ],
    showcaseImageUrl: musicMixtureImg,
    localFallbackImg: musicMixtureImg,
    showcaseImagePrompt: 'Music production workstation with studio condenser mic, MIDI pads, and multi-track waveforms',
    videoPreviewUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    accentColor: '#10b981',
    secondaryColor: '#8b5cf6',
    createdAt: '2026-10-25T08:04:00.000Z',
  },
  {
    id: 'seed_prompt_expansion_suite',
    featureId: 'image_studio',
    targetTab: 'image_studio',
    category: 'prompt_engineering',
    tutorialTitle: 'Visual Prompt Engineering: Lighting, Lens Optics & Style Chaining',
    badgeLabel: 'Visual Prompt Craft',
    summary:
      'Structure high-precision visual prompts using focal-length cues, surface material descriptors, color-contrast ratios, and clean negative constraints for 8K renders.',
    narrationScript:
      'Is visual prompt tutorial me dekhein kaise camera focal length, natural lighting aur material details likh kar aap crisp 8K artworks aur product renders bana sakte hain.',
    samplePrompt:
      'Editorial product photograph of artisanal terracotta espresso set on brushed travertine stone, soft morning window sidelight, 85mm f/1.8 lens, crisp natural grain',
    steps: [
      {
        stepNumber: 1,
        heading: 'Anchor Subject & Tactile Materials',
        instruction: 'Lead with concrete nouns and physical textures (brushed aluminum, matte ceramic, linen).',
        visualCue: 'Subject + Material',
      },
      {
        stepNumber: 2,
        heading: 'Specify Camera Lens & Lighting',
        instruction: 'Add optical framing (35mm wide, 85mm portrait, isometric) and directional light.',
        visualCue: 'Optics & Lighting',
      },
      {
        stepNumber: 3,
        heading: 'Eliminate Artifacts & Upscale to 8K',
        instruction: 'Use Instant Fix to refine composition balance and render crisp widescreen or portrait outputs.',
        visualCue: '8K Clean Render',
      },
    ],
    showcaseImageUrl: officeDesignImg,
    localFallbackImg: officeDesignImg,
    showcaseImagePrompt: 'High-contrast studio photography setup showing camera lens optics, color swatches, and crisp 8K editorial print',
    videoPreviewUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
    accentColor: '#6366f1',
    secondaryColor: '#ec4899',
    createdAt: '2026-10-25T08:03:30.000Z',
  },
  {
    id: 'seed_office_identity',
    featureId: 'office_suite',
    targetTab: 'office_suite',
    category: 'creative_ai',
    tutorialTitle: 'Expandable Docs, Pitch PPT, Formula Sheets & Brand Identity',
    badgeLabel: 'Office & Brand Suite',
    summary:
      'Draft expandable Word documents, live presentation PPT decks, formula spreadsheets (=SUM, =AVERAGE), plus Favicons, VIP Badges, Business Cards, ATS Resumes & Handwriting .TTF Fonts.',
    narrationScript:
      'Office aur Design Suite me aap expandable documents, pitch PPT slides, formula Excel sheets, ATS resumes, business cards aur apni handwriting se custom font tayyar kar sakte hain.',
    samplePrompt:
      '2026 Product Launch Executive Pitch Deck & Q4 Financial Forecast Grid with minimalist brand identity kit',
    steps: [
      {
        stepNumber: 1,
        heading: 'Prompt + Description to Full Draft',
        instruction: 'Generate structured contracts, pitch decks, or financial budgets and expand any section on demand.',
        visualCue: 'Docs · PPT · Excel',
      },
      {
        stepNumber: 2,
        heading: 'Brand Cards, Badges, Emotes & Resume',
        instruction: 'Create print-ready double-sided cards, holographic ID badges, Twitch emotes, and ATS CVs.',
        visualCue: 'Brand Identity Kit',
      },
      {
        stepNumber: 3,
        heading: 'Handwriting-to-Font (.TTF) & ZIP Export',
        instruction: 'Convert handwriting into installable fonts supporting Hindi, English & 150+ scripts.',
        visualCue: 'Custom Font Foundry',
      },
    ],
    showcaseImageUrl: officeDesignImg,
    localFallbackImg: officeDesignImg,
    showcaseImagePrompt: 'Flat-lay of printed executive pitch slides, financial grid sheets, typography cards, and badges',
    videoPreviewUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
    accentColor: '#ea580c',
    secondaryColor: '#2563eb',
    createdAt: '2026-10-25T08:03:00.000Z',
  },
];

const GENERATOR_FEATURE_OPTIONS: { id: ActiveTab; label: string; defaultImg: string; category: Exclude<TutorialShowcaseCategory, 'all'> }[] = [
  { id: 'game_studio', label: 'AI Game Maker & 60FPS Arcade (Creative AI)', defaultImg: arcadeGamingImg, category: 'creative_ai' },
  { id: '3d_engine', label: '3D WebGL & Character Rigging (3D Modeling)', defaultImg: webgl3dImg, category: '3d_modeling' },
  { id: 'holo_sculpt_3d', label: '3D Holo-Sculpt & Low-Poly Mesh (3D Modeling)', defaultImg: webgl3dImg, category: '3d_modeling' },
  { id: 'media_mixer', label: 'Image + Video Mixture Studio (Video Editing)', defaultImg: musicMixtureImg, category: 'video_editing' },
  { id: 'film_studio', label: 'Film, Web Series & Anime Direction (Video Editing)', defaultImg: cinemaAnimeImg, category: 'video_editing' },
  { id: 'auto_dubbing', label: '18-Lang AI Video Dubbing & .SRT (Video Editing)', defaultImg: cinemaAnimeImg, category: 'video_editing' },
  { id: 'quantum_director', label: 'Master Prompt Blueprint & Auto-Director (Prompt Engineering)', defaultImg: cinemaAnimeImg, category: 'prompt_engineering' },
  { id: 'image_studio', label: '8K Visual Prompt & Image Studio (Prompt Engineering)', defaultImg: cinemaAnimeImg, category: 'prompt_engineering' },
  { id: 'song_studio', label: 'A–Z Song, Music & Lyrics Studio (Creative AI)', defaultImg: musicMixtureImg, category: 'creative_ai' },
  { id: 'office_suite', label: 'Expandable Docs, PPT & Excel (Creative AI)', defaultImg: officeDesignImg, category: 'creative_ai' },
  { id: 'design_studio', label: 'Brand Cards, Badges, Resume & Fonts (Creative AI)', defaultImg: officeDesignImg, category: 'creative_ai' },
  { id: 'latest_releases', label: 'Latest Releases Radar (Creative AI)', defaultImg: arcadeGamingImg, category: 'creative_ai' },
];

type DirectoryCategory = 'all' | 'games_3d' | 'cinema_media' | 'music_voice' | 'docs_design';

const FULL_ECOSYSTEM_DIRECTORY: {
  tab: ActiveTab;
  title: string;
  hindiHint: string;
  desc: string;
  category: DirectoryCategory;
}[] = [
  {
    tab: 'latest_releases',
    title: 'Latest Releases Radar',
    hindiHint: 'नयी मूवी, सीरीज़, एनीमे, गेम्स',
    desc: 'Discover trending movies, web series, cartoons, anime, arcade games & music drops, and remix them instantly.',
    category: 'cinema_media',
  },
  {
    tab: 'game_studio',
    title: 'AI Game Maker & Zero-Lag Arcade',
    hindiHint: '60FPS गेम मेकर + क्लिप रिकॉर्डर',
    desc: 'Build & play fast low-graphic 60FPS games (Space, Racing, Boss, RPG, 18+ Slasher) with Touch, D-Pad & Gamepad + Clip Vault.',
    category: 'games_3d',
  },
  {
    tab: 'film_studio',
    title: 'Film & Web Series Directing Suite',
    hindiHint: 'स्क्रिप्ट, डायलॉग और डायरेक्शन',
    desc: 'Industry sluglines, character dialogues & camera blocking across Hollywood, Bollywood, South & World Cinema.',
    category: 'cinema_media',
  },
  {
    tab: 'manga_storyboard',
    title: 'Anime, Cartoon & Manga Strip Studio',
    hindiHint: 'कार्टून, एनीमे और कॉमिक पैनल्स',
    desc: 'Turn stories into multi-panel manga strips, colorful 2D cartoons, webtoons, and widescreen storyboards.',
    category: 'cinema_media',
  },
  {
    tab: 'media_mixer',
    title: 'Multi-Media Mixture & Fusion Studio',
    hindiHint: 'इमेज + वीडियो मिक्सचर',
    desc: 'Fuse 2+ images and videos (Image+Video, Video+Video, Image+Image) with custom transitions and AI prompts.',
    category: 'cinema_media',
  },
  {
    tab: 'image_studio',
    title: '8K AI Image & Portrait Studio',
    hindiHint: 'प्रॉम्प्ट से हाई-रेज़ इमेज',
    desc: 'Generate photorealistic art, anime illustrations, concept renders, and neural upscales across all aspect ratios.',
    category: 'cinema_media',
  },
  {
    tab: 'video_audio',
    title: 'Cinema Video & Motion Suite',
    hindiHint: 'टेक्स्ट-टू-वीडियो और मोशन',
    desc: 'Create animated video clips, smooth motion grading, and synchronized audio visualizers.',
    category: 'cinema_media',
  },
  {
    tab: 'neural_cinema',
    title: 'Neural Mind-to-Film Cinema',
    hindiHint: 'न्यूरल सीन और ट्रेलर इंजन',
    desc: 'Transform abstract story moods into multi-scene cinematic sequences and atmospheric trailers.',
    category: 'cinema_media',
  },
  {
    tab: 'quantum_director',
    title: 'Quantum 1-Click Auto Director',
    hindiHint: '1-क्लिक फुल प्रोडक्शन',
    desc: 'Generate script, shot list, visual concept, and audio direction together from one master prompt.',
    category: 'cinema_media',
  },
  {
    tab: 'meme_gif_studio',
    title: 'Viral Meme & Animated GIF Studio',
    hindiHint: 'मीम और एनिमेटेड GIF मेकर',
    desc: 'Create reaction memes, selfie memes, talking templates, and fast shareable GIF loops.',
    category: 'cinema_media',
  },
  {
    tab: 'pro_camera',
    title: 'Pro 8K HDR Camera & Mic Recorder',
    hindiHint: 'कैमरा, टेलीप्रॉम्प्टर और माइक',
    desc: 'Capture high-res photos, 4K video with live teleprompter HUD, LUT filters, and studio mic recordings.',
    category: 'cinema_media',
  },
  {
    tab: 'song_studio',
    title: 'A–Z Song, Music & Lyrics Studio',
    hindiHint: '26 जॉनर गाने और लिरिक्स',
    desc: 'Compose full songs, rap verses, Punjabi dhol drops, Lo-Fi beats, lyrics, BPM stems & vocals.',
    category: 'music_voice',
  },
  {
    tab: 'auto_dubbing',
    title: '18-Language AI Video Dubbing & .SRT',
    hindiHint: 'हिंदी व 18+ भाषाओं में डबिंग',
    desc: 'Translate and voice-dub videos into Hindi, English, Japanese, Spanish & 18+ languages with subtitle export.',
    category: 'music_voice',
  },
  {
    tab: 'voice_clone',
    title: 'Neural AI Voice Clone Studio',
    hindiHint: 'आवाज़ क्लोनिंग और नरेशन',
    desc: 'Build custom expressive vocal profiles for audiobooks, game characters, and trailers.',
    category: 'music_voice',
  },
  {
    tab: 'voice_converter',
    title: 'Human-to-AI Voice Morph Converter',
    hindiHint: 'वॉइस पिच और पर्सोना कन्वर्टर',
    desc: 'Record live mic input or upload stems and transform pitch, timbre, and vocal persona.',
    category: 'music_voice',
  },
  {
    tab: 'podcast_studio',
    title: 'AI Dual-Host Podcast Studio',
    hindiHint: 'दो होस्ट वाला AI पॉडकास्ट',
    desc: 'Script and synthesize natural two-host conversational podcasts on any topic in minutes.',
    category: 'music_voice',
  },
  {
    tab: '3d_engine',
    title: '3D WebGL & 17-Bone Rigging Engine',
    hindiHint: '3D मॉडल और कैरेक्टर रिगिंग',
    desc: 'Text/Image to 3D meshes, skeletal inverse kinematics, PBR shaders, and GLTF/OBJ downloads.',
    category: 'games_3d',
  },
  {
    tab: 'holo_sculpt_3d',
    title: '3D Holo-Sculpt Mesh Studio',
    hindiHint: '3D स्कल्प्टिंग और OBJ एक्सपोर्ट',
    desc: 'Interactive volumetric sculpting and clean low-poly asset export for games and AR/VR.',
    category: 'games_3d',
  },
  {
    tab: 'metaverse_world',
    title: '3D Spatial Metaverse World',
    hindiHint: 'इंटरएक्टिव 3D मेटावर्स वर्ल्ड',
    desc: 'Explore custom 3D worlds with mobile touch D-Pad, drag-look camera, and multiplayer portals.',
    category: 'games_3d',
  },
  {
    tab: 'exoplanet_world',
    title: 'Cosmic Exoplanet World Generator',
    hindiHint: 'नये ग्रह और साइंस-फाई वर्ल्ड',
    desc: 'Procedural alien planet atmospheres, biomes, rings, and orbital visualization.',
    category: 'games_3d',
  },
  {
    tab: 'digital_twin',
    title: 'Digital Twin AI Hologram',
    hindiHint: 'डिजिटल अवतार और होलोग्राम',
    desc: 'Create an interactive digital persona avatar with custom knowledge and vocal presence.',
    category: 'games_3d',
  },
  {
    tab: 'office_suite',
    title: 'Expandable Docs, PPT Slides & Excel',
    hindiHint: 'वर्ड डॉक्स, PPT और एक्सेल शीट्स',
    desc: 'Full document editor, live presentation decks, and formula spreadsheets (=SUM, =AVERAGE, CSV).',
    category: 'docs_design',
  },
  {
    tab: 'design_studio',
    title: 'Brand Identity, Cards, Resume & Fonts',
    hindiHint: 'रिज्यूमे, कार्ड्स, बैज और फॉन्ट्स',
    desc: 'Generate favicons, VIP ID badges, double-sided business cards, ATS resumes, emotes & handwriting .TTF fonts.',
    category: 'docs_design',
  },
  {
    tab: 'collab_timeline',
    title: 'Whiteboard, Kanban & Gantt Timelines',
    hindiHint: 'व्हाइटबोर्ड और प्रोजेक्ट प्लानर',
    desc: 'Visual production boards, milestone Gantt charts, and sprint task management.',
    category: 'docs_design',
  },
  {
    tab: 'live_collab',
    title: 'Live Multi-User Collab Canvas',
    hindiHint: 'मल्टीप्लेयर टीम कैनवस',
    desc: 'Shared real-time team canvas with pins, storyboard notes, and live production chat.',
    category: 'docs_design',
  },
  {
    tab: 'social_publisher',
    title: '1-Click Social Shorts/Reels Publisher',
    hindiHint: 'यूट्यूब शॉर्ट्स व रील्स शेड्यूलर',
    desc: 'Format captions, hashtags, and broadcast schedules for YouTube Shorts, Reels, TikTok & X.',
    category: 'docs_design',
  },
  {
    tab: 'creator_marketplace',
    title: 'Creator Store & Monetization Hub',
    hindiHint: 'अपने 3D मॉडल, गाने और एसेट्स बेचें',
    desc: 'Publish and monetize 3D rigs, song stems, arcade templates, and prompt bundles.',
    category: 'docs_design',
  },
  {
    tab: 'time_capsule',
    title: '200-Year Encrypted Time Capsule',
    hindiHint: 'डिजिटल मेमोरी वॉल्ट',
    desc: 'Preserve family films, voice notes, documents, and 3D keepsakes in long-term encrypted archives.',
    category: 'docs_design',
  },
];

export const WelcomeBlog: React.FC<WelcomeBlogProps> = ({
  onSelectTab,
  user,
  onOpenVipModal,
  onOpenProfileModal,
}) => {
  // Dynamic AI-generated tutorials & showcases state
  const [dynamicShowcases, setDynamicShowcases] = useState<DynamicBlogShowcaseItem[]>(() => {
    try {
      const saved = localStorage.getItem('icallog_blog_dynamic_showcases_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return [...parsed, ...CORE_DYNAMIC_SEED_SHOWCASES];
        }
      }
    } catch {
      // ignore
    }
    return CORE_DYNAMIC_SEED_SHOWCASES;
  });

  const [vaultAssets, setVaultAssets] = useState<GenerationAsset[]>([]);
  const [selectedShowcaseId, setSelectedShowcaseId] = useState<string>(CORE_DYNAMIC_SEED_SHOWCASES[0].id);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [playerMode, setPlayerMode] = useState<'canvas_sim' | 'video_stream'>('canvas_sim');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [voiceNarrationOn, setVoiceNarrationOn] = useState<boolean>(false);

  // Live On-Demand AI Tutorial + Image Generator controls & Category Filter Nav state
  const [selectedGenFeature, setSelectedGenFeature] = useState<ActiveTab>('game_studio');
  const [customTutorialTopic, setCustomTutorialTopic] = useState<string>('');
  const [isGeneratingTutorial, setIsGeneratingTutorial] = useState<boolean>(false);
  const [isRefreshingLiveFeed, setIsRefreshingLiveFeed] = useState<boolean>(false);
  const [isRecordingTutorialVideo, setIsRecordingTutorialVideo] = useState<boolean>(false);
  const [regeneratingCardId, setRegeneratingCardId] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [inspectedShowcase, setInspectedShowcase] = useState<DynamicBlogShowcaseItem | null>(null);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<TutorialShowcaseCategory>('all');
  const [sortBy, setSortBy] = useState<TutorialSortOption>('featured');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showcaseFilter, setShowcaseFilter] = useState<'all' | 'ai_live' | 'vault'>('all');
  const [directoryFilter, setDirectoryFilter] = useState<DirectoryCategory>('all');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dynamicSectionRef = useRef<HTMLDivElement | null>(null);

  const activeShowcase =
    dynamicShowcases.find((item) => item.id === selectedShowcaseId) || dynamicShowcases[0] || CORE_DYNAMIC_SEED_SHOWCASES[0];

  const durationSec = 18;
  const stepsCount = Math.max(1, activeShowcase.steps.length);

  // Fetch live dynamic showcases & user vault creations from backend on mount
  useEffect(() => {
    let mounted = true;
    fetchDynamicBlogShowcases(user?.id || 'demo_user').then(({ items, vaultAssets: vAssets }) => {
      if (!mounted) return;
      if (vAssets.length > 0) {
        setVaultAssets(vAssets);
      }
      if (items.length > 0) {
        const hydrated = items.map((it) => ({
          ...it,
          showcaseImageUrl:
            it.showcaseImageUrl ||
            GENERATOR_FEATURE_OPTIONS.find((f) => f.id === it.featureId)?.defaultImg ||
            cinemaAnimeImg,
        }));
        setDynamicShowcases((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = hydrated.filter((it) => !existingIds.has(it.id));
          return fresh.length > 0 ? [...fresh, ...prev] : prev;
        });
      }
    });
    return () => {
      mounted = false;
    };
  }, [user?.id]);

  // Sync active step with elapsed timer
  useEffect(() => {
    if (!isPlaying) return;
    const interval = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.15;
        if (next >= durationSec) {
          return 0;
        }
        const computedStep = Math.min(stepsCount - 1, Math.floor((next / durationSec) * stepsCount));
        setActiveStepIndex(computedStep);
        return next;
      });
    }, 150);
    return () => window.clearInterval(interval);
  }, [isPlaying, stepsCount]);

  // Play synthesized AI audio narration or Web Speech fallback when voice guide is enabled
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (voiceNarrationOn && isPlaying) {
      if (activeShowcase.audioNarrationUrl && audioRef.current) {
        audioRef.current.src = activeShowcase.audioNarrationUrl;
        audioRef.current.play().catch(() => {
          if ('speechSynthesis' in window) {
            const utter = new SpeechSynthesisUtterance(activeShowcase.narrationScript);
            utter.lang = 'hi-IN';
            window.speechSynthesis.speak(utter);
          }
        });
      } else if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(activeShowcase.narrationScript);
        utter.lang = 'hi-IN';
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      }
    }

    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [selectedShowcaseId, voiceNarrationOn, isPlaying, activeShowcase.audioNarrationUrl, activeShowcase.narrationScript]);

  // Sync HTML5 video play/pause when in video_stream mode
  useEffect(() => {
    if (playerMode !== 'video_stream' || !videoRef.current) return;
    if (isPlaying) {
      videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  }, [playerMode, isPlaying, selectedShowcaseId]);

  // 60FPS Dynamic AI Video Tutorial Canvas Engine
  useEffect(() => {
    if (playerMode !== 'canvas_sim') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;
    const currentStep = activeShowcase.steps[activeStepIndex] || activeShowcase.steps[0];
    const seedMatch = CORE_DYNAMIC_SEED_SHOWCASES.find((s) => s.featureId === activeShowcase.featureId);
    const accent = seedMatch?.accentColor || '#7c3aed';
    const secondary = seedMatch?.secondaryColor || '#06b6d4';

    const draw = () => {
      tick += isPlaying ? 1 : 0.15;
      const w = canvas.width;
      const h = canvas.height;

      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#070b14');
      bgGrad.addColorStop(0.55, '#11182c');
      bgGrad.addColorStop(1, '#090d18');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle motion grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const offset = (tick * 0.8) % 40;
      for (let x = -40 + offset; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = -40 + offset; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Radial studio spotlight
      const glow = ctx.createRadialGradient(w * 0.74, h * 0.44, 20, w * 0.74, h * 0.44, 240);
      glow.addColorStop(0, `${accent}44`);
      glow.addColorStop(0.55, `${secondary}22`);
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Left Storyboard Instruction Frame
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(36, 38, w * 0.52, h - 108, 18);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText(
        `${activeShowcase.badgeLabel.toUpperCase()} · STEP 0${currentStep?.stepNumber || activeStepIndex + 1}`,
        56,
        70
      );

      // Tutorial Title Header
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(activeShowcase.tutorialTitle.slice(0, 58), 56, 94);

      // Step Heading
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      const headWords = (currentStep?.heading || 'Create with Prompt & Genre').split(' ');
      let line = '';
      let yCursor = 128;
      for (const word of headWords) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > w * 0.46) {
          ctx.fillText(line, 56, yCursor);
          line = word;
          yCursor += 28;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, 56, yCursor);
        yCursor += 30;
      }

      // Step Instruction
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      const instWords = (currentStep?.instruction || activeShowcase.summary).split(' ');
      let instLine = '';
      for (const word of instWords) {
        const test = instLine ? `${instLine} ${word}` : word;
        if (ctx.measureText(test).width > w * 0.46) {
          ctx.fillText(instLine, 56, yCursor);
          instLine = word;
          yCursor += 22;
        } else {
          instLine = test;
        }
      }
      if (instLine) {
        ctx.fillText(instLine, 56, yCursor);
      }

      // Step indicator bars
      activeShowcase.steps.forEach((_, idx) => {
        const pillX = 56 + idx * 112;
        const pillY = h - 98;
        ctx.fillStyle = idx === activeStepIndex ? accent : 'rgba(51, 65, 85, 0.75)';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, 100, 8, 4);
        ctx.fill();
      });

      // Right Side Feature-Aware Procedural Visual Animation
      const cx = w * 0.77;
      const cy = h * 0.44;
      const fid = activeShowcase.featureId;

      if (fid === 'game_studio') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#06b6d4';
        ctx.beginPath();
        ctx.roundRect(cx - 140, cy - 95, 280, 195, 16);
        ctx.fill();
        ctx.stroke();

        const shipX = cx + Math.sin(tick * 0.06) * 72;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.moveTo(shipX, cy + 32);
        ctx.lineTo(shipX - 18, cy + 66);
        ctx.lineTo(shipX + 18, cy + 66);
        ctx.closePath();
        ctx.fill();

        const boltY = (tick * 5) % 125;
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(shipX - 2, cy + 28 - boltY, 4, 16);

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx - 115, cy - 68, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.fillText('60FPS · TOUCH + GAMEPAD', cx - 102, cy - 64);
      } else if (fid === 'song_studio' || fid === 'media_mixer') {
        for (let b = 0; b < 16; b++) {
          const barH = 26 + Math.abs(Math.sin(tick * 0.12 + b * 0.45)) * 115;
          const bx = cx - 126 + b * 16;
          ctx.fillStyle = b % 2 === 0 ? accent : secondary;
          ctx.beginPath();
          ctx.roundRect(bx, cy + 75 - barH, 10, barH, 5);
          ctx.fill();
        }
      } else if (fid === '3d_engine' || fid === 'holo_sculpt_3d') {
        const angle = tick * 0.03;
        const r = 76;
        const pts = [
          [0, -r, 0],
          [r, 0, 0],
          [0, 0, r],
          [-r, 0, 0],
          [0, 0, -r],
          [0, r, 0],
        ].map(([x, y, z]) => {
          const rx = x * Math.cos(angle) - z * Math.sin(angle);
          const rz = x * Math.sin(angle) + z * Math.cos(angle);
          return [cx + rx, cy + y + rz * 0.25];
        });
        const edges = [
          [0, 1], [0, 2], [0, 3], [0, 4],
          [5, 1], [5, 2], [5, 3], [5, 4],
          [1, 2], [2, 3], [3, 4], [4, 1],
        ];
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        edges.forEach(([a, b]) => {
          ctx.beginPath();
          ctx.moveTo(pts[a][0], pts[a][1]);
          ctx.lineTo(pts[b][0], pts[b][1]);
          ctx.stroke();
        });
      } else {
        // Multi-panel Storyboard / Docs / Cue Cards
        for (let i = 0; i < 3; i++) {
          const pulse = Math.sin(tick * 0.07 - i) * 4;
          const cardY = cy - 82 + i * 58 + pulse;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = i === activeStepIndex ? accent : secondary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - 138, cardY, 276, 44, 11);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
          const cueLabel = activeShowcase.steps[i]?.visualCue || `Scene 0${i + 1}`;
          ctx.fillText(`0${i + 1}. ${cueLabel.slice(0, 28)}`, cx - 120, cardY + 27);
        }
      }

      // Bottom Progress Bar
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.fillRect(36, h - 38, w - 72, 7);
      const ratio = Math.min(1, elapsedSec / durationSec);
      const barGrad = ctx.createLinearGradient(36, 0, w - 36, 0);
      barGrad.addColorStop(0, accent);
      barGrad.addColorStop(1, secondary);
      ctx.fillStyle = barGrad;
      ctx.fillRect(36, h - 38, (w - 72) * ratio, 7);

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(animId);
  }, [playerMode, activeShowcase, activeStepIndex, elapsedSec, isPlaying]);

  // Handler: Generate fresh AI Video Tutorial + AI Image Showcase via Gemini server route
  const handleGenerateCustomTutorial = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isGeneratingTutorial) return;

    setIsGeneratingTutorial(true);
    try {
      const selectedOption = GENERATOR_FEATURE_OPTIONS.find((f) => f.id === selectedGenFeature);
      const inferredCategory =
        activeCategoryFilter !== 'all'
          ? activeCategoryFilter
          : selectedOption?.category || 'creative_ai';

      const generated = await generateDynamicBlogShowcase({
        featureId: selectedGenFeature,
        category: inferredCategory,
        customTopic: customTutorialTopic.trim() || undefined,
        userId: user?.id || 'demo_user',
      });

      const fallbackMatch = selectedOption?.defaultImg || cinemaAnimeImg;
      const enriched: DynamicBlogShowcaseItem = {
        ...generated,
        category: generated.category || inferredCategory,
        showcaseImageUrl: generated.showcaseImageUrl || fallbackMatch,
      };

      setDynamicShowcases((prev) => {
        const nextList = [enriched, ...prev.filter((p) => p.id !== enriched.id)];
        try {
          const customOnly = nextList.filter((item) => !item.id.startsWith('seed_')).slice(0, 10);
          localStorage.setItem('icallog_blog_dynamic_showcases_v1', JSON.stringify(customOnly));
        } catch {
          // ignore storage quota
        }
        return nextList;
      });

      setSelectedShowcaseId(enriched.id);
      setActiveStepIndex(0);
      setElapsedSec(0);
      setIsPlaying(true);
      setCustomTutorialTopic('');
    } finally {
      setIsGeneratingTutorial(false);
    }
  };

  // Handler: Regenerate a specific showcase card's AI image dynamically
  const handleRegenerateCardImage = async (item: DynamicBlogShowcaseItem) => {
    if (regeneratingCardId) return;
    setRegeneratingCardId(item.id);
    try {
      const res = await triggerImageGen({
        prompt: item.showcaseImagePrompt || item.samplePrompt || item.tutorialTitle,
        style: 'Editorial Studio Photography & Crisp 8K Digital Showcase',
        resolution: '4K',
        aspectRatio: '16:9',
      });
      if (res.assetUrl) {
        setDynamicShowcases((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, showcaseImageUrl: res.assetUrl } : entry))
        );
      }
    } finally {
      setRegeneratingCardId(null);
    }
  };

  // Handler: Launch target studio pre-loaded with the tutorial's sample prompt
  const handleTrySamplePromptInStudio = (item: DynamicBlogShowcaseItem) => {
    const tab = (item.targetTab as ActiveTab) || 'game_studio';
    try {
      localStorage.setItem('icallog_prefill_prompt', item.samplePrompt);
      window.dispatchEvent(
        new CustomEvent('icallog_apply_prompt', {
          detail: { prompt: item.samplePrompt, tab },
        })
      );
    } catch {
      // ignore
    }
    onSelectTab(tab);
  };

  const handleCopyPrompt = (id: string, prompt: string) => {
    navigator.clipboard?.writeText(prompt).catch(() => {});
    setCopiedPromptId(id);
    setTimeout(() => setCopiedPromptId(null), 1800);
  };

  // Handler: Pull a fresh live AI-generated tutorial & image showcase from the Gemini server feed
  const handleRefreshLiveFeed = async () => {
    if (isRefreshingLiveFeed) return;
    setIsRefreshingLiveFeed(true);
    try {
      const { items, vaultAssets: vAssets } = await fetchDynamicBlogShowcases(user?.id || 'demo_user', true);
      if (vAssets.length > 0) {
        setVaultAssets(vAssets);
      }
      if (items.length > 0) {
        const newest = items[0];
        const fallbackImg = getFallbackImageForFeature(newest.featureId);
        const hydratedItems = items.map((it) => ({
          ...it,
          showcaseImageUrl: it.showcaseImageUrl || getFallbackImageForFeature(it.featureId),
        }));
        setDynamicShowcases((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const fresh = hydratedItems.filter((it) => !existingIds.has(it.id));
          return fresh.length > 0 ? [...fresh, ...prev] : prev;
        });
        setSelectedShowcaseId(newest.id);
        setActiveStepIndex(0);
        setElapsedSec(0);
        setIsPlaying(true);
        if (!newest.showcaseImageUrl) {
          newest.showcaseImageUrl = fallbackImg;
        }
      }
    } finally {
      setIsRefreshingLiveFeed(false);
    }
  };

  // Handler: Record & download a 5-second WebM AI Video Tutorial clip directly from the 60FPS Tutorial Canvas
  const handleDownloadTutorialWebm = () => {
    if (isRecordingTutorialVideo) return;
    if (playerMode !== 'canvas_sim') {
      setPlayerMode('canvas_sim');
    }
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
        return;
      }
      try {
        setIsRecordingTutorialVideo(true);
        setIsPlaying(true);
        setElapsedSec(0);
        setActiveStepIndex(0);
        const stream = canvas.captureStream(30);
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const safeSlug = activeShowcase.tutorialTitle
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .slice(0, 42);
          link.href = url;
          link.download = `icall-og-tutorial-${safeSlug || 'showcase'}.webm`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 4000);
          setIsRecordingTutorialVideo(false);
        };
        recorder.start();
        setTimeout(() => {
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 5000);
      } catch {
        setIsRecordingTutorialVideo(false);
      }
    }, 80);
  };

  // Category selection handler: updates category filter, syncs generator default studio, and switches active tutorial if needed
  const handleSelectCategory = (category: TutorialShowcaseCategory) => {
    setActiveCategoryFilter(category);
    const tabMeta = TUTORIAL_CATEGORY_TABS.find((t) => t.id === category);
    if (tabMeta && category !== 'all') {
      setSelectedGenFeature(tabMeta.defaultFeature);
    }
    if (category !== 'all') {
      const currentCat = resolveShowcaseCategory(activeShowcase);
      if (currentCat !== category) {
        const firstMatch = dynamicShowcases.find((item) => resolveShowcaseCategory(item) === category);
        if (firstMatch) {
          setSelectedShowcaseId(firstMatch.id);
          setActiveStepIndex(0);
          setElapsedSec(0);
          setIsPlaying(true);
        }
      }
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  // Compute live counts per category across current source mode
  const sourceBaseShowcases =
    showcaseFilter === 'ai_live'
      ? dynamicShowcases.filter((d) => !d.id.startsWith('seed_'))
      : dynamicShowcases;

  const getCategoryCount = (cat: TutorialShowcaseCategory): number => {
    if (showcaseFilter === 'vault') {
      if (cat === 'all') return vaultAssets.length;
      return vaultAssets.filter((a) => resolveVaultAssetCategory(a) === cat).length;
    }
    if (cat === 'all') return sourceBaseShowcases.length;
    return sourceBaseShowcases.filter((item) => resolveShowcaseCategory(item) === cat).length;
  };

  // Filter & Sort Showcases
  const visibleShowcaseCards = [...sourceBaseShowcases]
    .filter((item) => {
      if (activeCategoryFilter !== 'all' && resolveShowcaseCategory(item) !== activeCategoryFilter) {
        return false;
      }
      if (normalizedQuery) {
        const hay = `${item.tutorialTitle} ${item.badgeLabel} ${item.summary} ${item.samplePrompt}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'title_asc') {
        return a.tutorialTitle.localeCompare(b.tutorialTitle);
      }
      if (sortBy === 'steps_desc') {
        return b.steps.length - a.steps.length;
      }
      // 'featured': custom user-generated items first, then seed order
      const aCustom = !a.id.startsWith('seed_') ? 1 : 0;
      const bCustom = !b.id.startsWith('seed_') ? 1 : 0;
      if (aCustom !== bCustom) return bCustom - aCustom;
      return 0;
    });

  // Filter & Sort Vault Assets when 'vault' source is active
  const visibleVaultAssets = [...vaultAssets]
    .filter((asset) => {
      if (activeCategoryFilter !== 'all' && resolveVaultAssetCategory(asset) !== activeCategoryFilter) {
        return false;
      }
      if (normalizedQuery) {
        const hay = `${asset.title} ${asset.prompt} ${asset.assetType}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'title_asc') {
        return (a.title || '').localeCompare(b.title || '');
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Tutorials matching active category for quick switching above the video player
  const categoryTutorialsForPlayer = [...dynamicShowcases]
    .filter((item) => activeCategoryFilter === 'all' || resolveShowcaseCategory(item) === activeCategoryFilter)
    .sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'title_asc') return a.tutorialTitle.localeCompare(b.tutorialTitle);
      if (sortBy === 'steps_desc') return b.steps.length - a.steps.length;
      return 0;
    });

  const filteredDirectory =
    directoryFilter === 'all'
      ? FULL_ECOSYSTEM_DIRECTORY
      : FULL_ECOSYSTEM_DIRECTORY.filter((item) => item.category === directoryFilter);

  const getFallbackImageForFeature = (featureId: string) => {
    return GENERATOR_FEATURE_OPTIONS.find((f) => f.id === featureId)?.defaultImg || cinemaAnimeImg;
  };

  return (
    <div className="max-w-7xl mx-auto space-y-12 pb-20">
      {/* Hidden Audio Element for Server-Synthesized AI Voiceover Narration */}
      <audio ref={audioRef} className="hidden" />

      {/* 1. EXPANSIVE SPLIT HERO SECTION */}
      <section className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950/90 to-slate-900 border border-slate-800 p-6 sm:p-10 lg:p-12 shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-cyan-400">
                <span>ICALL-OG Creative Ecosystem</span>
                <span aria-hidden="true">·</span>
                <span>32+ AI Studios</span>
                <span aria-hidden="true">·</span>
                <span>All Genres + 18+ Uncensored</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.12] text-balance"
              >
                Create Games, Films, Anime, Songs, 3D Worlds &{' '}
                <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-400 bg-clip-text text-transparent">
                  Smart Docs from One Prompt
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Namaste, <strong className="text-white">{user?.name || user?.username || 'Creator'}</strong>! Har studio me prompt daalte hi apna{' '}
                <strong className="text-white">Genre, Visual Theme aur Description Box</strong> chunein. Neeche live{' '}
                <strong className="text-white">AI-Generated Video Tutorials aur Image Showcases</strong> dekhein—ya kisi bhi feature ke liye naya AI tutorial turant generate karein.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => dynamicSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold text-xs sm:text-sm shadow-md hover:opacity-95 transition-opacity flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Explore AI Tutorials & Showcases</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('game_studio')}
                className="px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold text-xs sm:text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4 text-cyan-400" />
                <span>Play & Build 60FPS Games</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('latest_releases')}
                className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 font-bold text-xs sm:text-sm transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4 text-pink-400" />
                <span>Latest Releases Radar</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-700/80 min-h-[260px] group keep-dark-stage">
            <ResilientShowcaseImage
              src={activeShowcase.showcaseImageUrl}
              fallbackSrc={getFallbackImageForFeature(activeShowcase.featureId)}
              alt={activeShowcase.tutorialTitle}
              fallbackTitle={activeShowcase.tutorialTitle}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
                <span>
                  {CATEGORY_DISPLAY_LABELS[resolveShowcaseCategory(activeShowcase)]} · {activeShowcase.badgeLabel}
                </span>
                <span>Active AI Showcase</span>
              </div>
              <div>
                <div className="text-base font-bold text-white leading-snug line-clamp-2">
                  {activeShowcase.tutorialTitle}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => dynamicSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Watch Tutorial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTrySamplePromptInStudio(activeShowcase)}
                    className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Open Studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80 tabular-nums">
          <div className="space-y-1">
            <div className="text-2xl font-extrabold text-white tabular-nums">32+ Studios</div>
            <div className="text-xs text-slate-400">Games, Film, Anime, Music, Mixtures, 3D & Office</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-extrabold text-white tabular-nums">60 FPS Zero-Lag</div>
            <div className="text-xs text-slate-400">Touch Drag, On-Screen D-Pad, Keyboard & Gamepad</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-extrabold text-white tabular-nums">All Genres + 18+</div>
            <div className="text-xs text-slate-400">Arcade, Cartoon, Sci-Fi, Desi Mass & Uncensored Noir</div>
          </div>
          <div className="space-y-1">
            <div className="text-2xl font-extrabold text-white tabular-nums">18+ Languages</div>
            <div className="text-xs text-slate-400">Hindi, English, Japanese AI Dubbing, Lyrics & Docs</div>
          </div>
        </div>
      </section>

      {/* 2. DYNAMIC AI-GENERATED VIDEO TUTORIALS & FEATURE IMAGE SHOWCASES HUB */}
      <section
        ref={dynamicSectionRef}
        id="dynamic-ai-tutorials-showcases"
        className="rounded-3xl bg-slate-950 border border-slate-800 p-6 sm:p-8 lg:p-10 space-y-8 shadow-xl"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-indigo-400">
              Live Dynamic AI Engine · On-Demand Video Walkthroughs & Visual Showcases
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              01. Dynamic AI Video Tutorials & Feature Image Showcases
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-3xl">
              Kisi bhi core creative feature ko chunein ya apna custom topic likh kar live AI Video Tutorial, Hinglish Voiceover aur AI Showcase Image generate karein.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshLiveFeed}
              disabled={isRefreshingLiveFeed}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-400 ${isRefreshingLiveFeed ? 'animate-spin' : ''}`} />
              <span>{isRefreshingLiveFeed ? 'Syncing AI Feed...' : 'Refresh Live AI Feed'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPlayerMode((m) => (m === 'canvas_sim' ? 'video_stream' : 'canvas_sim'))}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5 text-cyan-400" />
              <span>{playerMode === 'canvas_sim' ? 'Switch to MP4 Cinema Feed' : 'Switch to Interactive Step Sim'}</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceNarrationOn((v) => !v)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                voiceNarrationOn
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              {voiceNarrationOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{voiceNarrationOn ? 'AI Voiceover: ON' : 'Play AI Voiceover'}</span>
            </button>
          </div>
        </div>

        {/* CATEGORY FILTER & SORT NAVIGATION BAR */}
        <nav
          aria-label="Filter and sort AI tutorials and image showcases"
          className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/95 border border-slate-800 space-y-3.5"
        >
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Primary Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="AI Tutorial and Showcase Categories"
              className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800"
            >
              {TUTORIAL_CATEGORY_TABS.map((cat) => {
                const isActive = activeCategoryFilter === cat.id;
                const count = getCategoryCount(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-slate-900'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search + Sort + Source Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:flex-initial sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="welcome-tutorial-search"
                  name="tutorialSearch"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter tutorials or prompts..."
                  aria-label="Search AI tutorials and image showcases"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400 absolute left-3 pointer-events-none" />
                <select
                  id="welcome-tutorial-sort"
                  name="tutorialSort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as TutorialSortOption)}
                  aria-label="Sort tutorials and showcases"
                  className="pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="newest">Sort: Newest First</option>
                  <option value="title_asc">Sort: Title (A–Z)</option>
                  <option value="steps_desc">Sort: Most Detailed Steps</option>
                </select>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowcaseFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    showcaseFilter === 'all'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({dynamicShowcases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowcaseFilter('ai_live')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    showcaseFilter === 'ai_live'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Custom ({dynamicShowcases.filter((d) => !d.id.startsWith('seed_')).length})
                </button>
                {vaultAssets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowcaseFilter('vault')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      showcaseFilter === 'vault'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Vault ({vaultAssets.length})
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Tutorial Selector Strip for Active Category */}
          {categoryTutorialsForPlayer.length > 0 && (
            <div className="pt-2.5 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="text-[11px] font-mono text-slate-400 shrink-0">
                {activeCategoryFilter === 'all'
                  ? 'Tutorials:'
                  : `${CATEGORY_DISPLAY_LABELS[activeCategoryFilter]} Tutorials:`}
              </span>
              {categoryTutorialsForPlayer.map((tut) => {
                const isCurrent = tut.id === activeShowcase.id;
                return (
                  <button
                    key={`quick_tut_${tut.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedShowcaseId(tut.id);
                      setActiveStepIndex(0);
                      setElapsedSec(0);
                      setIsPlaying(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-indigo-600/25 border border-indigo-500/70 text-cyan-300'
                        : 'bg-slate-950/80 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    <Play className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-[220px]">{tut.tutorialTitle}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        {/* Live AI Tutorial & Feature Showcase Generator Form */}
        <form
          onSubmit={handleGenerateCustomTutorial}
          className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center gap-3"
        >
          <select
            id="welcome-custom-tutorial-feature"
            name="customTutorialFeature"
            value={selectedGenFeature}
            onChange={(e) => setSelectedGenFeature(e.target.value as ActiveTab)}
            aria-label="Select Core Creative Feature"
            className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm font-semibold text-white focus:outline-none lg:w-72 shrink-0"
          >
            {GENERATOR_FEATURE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            id="welcome-custom-tutorial-topic"
            name="customTutorialTopic"
            type="text"
            aria-label="Custom tutorial or showcase topic"
            value={customTutorialTopic}
            onChange={(e) => setCustomTutorialTopic(e.target.value)}
            placeholder="Custom tutorial ya showcase topic likhein (e.g., 'Low-poly 3D mech rigging', 'Cinematic match-cut video edit', 'Master prompt chain')..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />

          <button
            type="submit"
            disabled={isGeneratingTutorial}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGeneratingTutorial ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Generating AI Tutorial & Image...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generate AI Tutorial & Showcase</span>
              </>
            )}
          </button>
        </form>

        {/* Active Dynamic AI Video Tutorial Player + Interactive Step Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Video / Canvas Player Column */}
          <div className="lg:col-span-8 flex flex-col justify-between rounded-2xl overflow-hidden bg-[#070b14] border border-slate-800 keep-dark-stage">
            <div className="relative w-full aspect-video bg-[#070b14]">
              {playerMode === 'canvas_sim' ? (
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  onClick={() => setIsPlaying((p) => !p)}
                  className="w-full h-full object-contain cursor-pointer"
                />
              ) : (
                <div className="relative w-full h-full">
                  <video
                    ref={videoRef}
                    src={activeShowcase.videoPreviewUrl}
                    poster={activeShowcase.showcaseImageUrl || getFallbackImageForFeature(activeShowcase.featureId)}
                    autoPlay={isPlaying}
                    muted
                    loop
                    playsInline
                    onClick={() => setIsPlaying((p) => !p)}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                  {/* Dynamic AI Tutorial Step Scrim Overlay on Live Video */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-5 space-y-1.5 pointer-events-none">
                    <div className="text-[11px] font-mono text-cyan-300">
                      {activeShowcase.badgeLabel} · Step 0{activeStepIndex + 1} of 0{stepsCount}
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-white">
                      {activeShowcase.steps[activeStepIndex]?.heading}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
                      {activeShowcase.steps[activeStepIndex]?.instruction}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Scrubber & Controls */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 space-y-3">
              <input
                id="welcome-tutorial-scrubber"
                name="tutorialScrubber"
                type="range"
                min={0}
                max={durationSec}
                step={0.1}
                value={elapsedSec}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setElapsedSec(val);
                  setActiveStepIndex(Math.min(stepsCount - 1, Math.floor((val / durationSec) * stepsCount)));
                }}
                aria-label="Dynamic tutorial timeline scrubber"
                className="w-full accent-indigo-500 cursor-pointer h-1.5"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setElapsedSec(0);
                      setActiveStepIndex(0);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadTutorialWebm}
                    disabled={isRecordingTutorialVideo}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isRecordingTutorialVideo ? 'Recording WebM...' : 'Download Video (.webm)'}</span>
                  </button>

                  <span className="font-mono text-slate-400 tabular-nums pl-1">
                    00:{Math.floor(elapsedSec).toString().padStart(2, '0')} / 00:{durationSec}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleTrySamplePromptInStudio(activeShowcase)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Load Sample Prompt in Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Dynamic Steps + Sample Studio Prompt Inspector */}
          <div className="lg:col-span-4 flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="text-xs font-mono text-cyan-400">
                {activeShowcase.badgeLabel} · Interactive Steps
              </div>
              <h3 className="text-lg font-extrabold text-white leading-snug">
                {activeShowcase.tutorialTitle}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {activeShowcase.summary}
              </p>

              <div className="space-y-2 pt-1">
                {activeShowcase.steps.map((st, idx) => {
                  const isStepActive = idx === activeStepIndex;
                  return (
                    <button
                      key={`${activeShowcase.id}_step_${st.stepNumber}`}
                      type="button"
                      onClick={() => {
                        setActiveStepIndex(idx);
                        setElapsedSec((idx / stepsCount) * durationSec);
                      }}
                      className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isStepActive
                          ? 'bg-gradient-to-r from-indigo-600 to-cyan-600 text-white border-transparent shadow-sm'
                          : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono opacity-85">
                        <span>0{st.stepNumber}. {st.visualCue}</span>
                      </div>
                      <div className="text-xs font-bold mt-0.5">{st.heading}</div>
                      <div className="text-[11px] opacity-90 mt-0.5 leading-snug">{st.instruction}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ready-to-Run AI Prompt Card */}
            <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>Ready-to-Use Studio Prompt</span>
                <button
                  type="button"
                  onClick={() => handleCopyPrompt(activeShowcase.id, activeShowcase.samplePrompt)}
                  className="text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedPromptId === activeShowcase.id ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed line-clamp-2">
                &ldquo;{activeShowcase.samplePrompt}&rdquo;
              </p>
            </div>
          </div>
        </div>

        {/* Dynamic AI-Generated Image Showcases Grid (Core + Live Generated + Vault Creations) */}
        <div className="pt-4 border-t border-slate-800/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                02. AI-Generated Feature Image Showcases{' '}
                {activeCategoryFilter !== 'all' ? `· ${CATEGORY_DISPLAY_LABELS[activeCategoryFilter]}` : ''}
              </h3>
              <p className="text-xs text-slate-400">
                Showing{' '}
                <span className="font-mono text-cyan-400 tabular-nums">
                  {showcaseFilter === 'vault' ? visibleVaultAssets.length : visibleShowcaseCards.length}
                </span>{' '}
                {activeCategoryFilter === 'all'
                  ? 'showcases across Creative AI, 3D Modeling, Video Editing & Prompt Engineering'
                  : `${CATEGORY_DISPLAY_LABELS[activeCategoryFilter]} showcases`}
                —click any card to watch its tutorial or regenerate its AI artwork.
              </p>
            </div>

            {(activeCategoryFilter !== 'all' || searchQuery.trim() !== '' || showcaseFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategoryFilter('all');
                  setSearchQuery('');
                  setShowcaseFilter('all');
                  setSortBy('featured');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap self-start"
              >
                Reset Filters
              </button>
            )}
          </div>

          {showcaseFilter === 'vault' ? (
            visibleVaultAssets.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-3">
                <ImageIcon className="w-8 h-8 text-cyan-400 mx-auto" />
                <div className="text-sm font-bold text-white">No Matching Vault Creations</div>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  No saved Cloud Vault assets match the current category or search filter. Try resetting filters or generating a new creation!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {visibleVaultAssets.map((asset) => {
                  const assetCat = CATEGORY_DISPLAY_LABELS[resolveVaultAssetCategory(asset)];
                  return (
                    <div
                      key={asset.id}
                      className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden flex flex-col justify-between"
                    >
                      <div className="relative h-44 overflow-hidden keep-dark-stage">
                        <ResilientShowcaseImage
                          src={asset.outputUrl}
                          fallbackSrc={cinemaAnimeImg}
                          alt={asset.title || asset.prompt}
                          fallbackTitle={asset.title || 'Studio Vault Creation'}
                        />
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-400">
                          <span>{assetCat}</span>
                          <span aria-hidden="true">·</span>
                          <span>{asset.assetType}</span>
                        </div>
                        <h4 className="text-sm font-bold text-white truncate">{asset.title || 'Studio Asset'}</h4>
                        <p className="text-xs text-slate-400 line-clamp-2">{asset.prompt}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : visibleShowcaseCards.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-3">
              <ImageIcon className="w-8 h-8 text-cyan-400 mx-auto" />
              <div className="text-sm font-bold text-white">
                No Matching {activeCategoryFilter !== 'all' ? CATEGORY_DISPLAY_LABELS[activeCategoryFilter] : 'AI'} Showcases Found
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Use the generator bar above to dynamically create a new{' '}
                {activeCategoryFilter !== 'all' ? CATEGORY_DISPLAY_LABELS[activeCategoryFilter] : 'AI'} tutorial and showcase image, or clear your current filters.
              </p>
              <div className="pt-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerateCustomTutorial()}
                  disabled={isGeneratingTutorial}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white text-xs font-bold cursor-pointer"
                >
                  Generate {activeCategoryFilter !== 'all' ? CATEGORY_DISPLAY_LABELS[activeCategoryFilter] : 'New'} Showcase Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategoryFilter('all');
                    setSearchQuery('');
                    setShowcaseFilter('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Show All Categories
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleShowcaseCards.map((item) => {
                const isSelected = item.id === activeShowcase.id;
                const isRegen = regeneratingCardId === item.id;
                const fallbackImg = getFallbackImageForFeature(item.featureId);
                const categoryName = CATEGORY_DISPLAY_LABELS[resolveShowcaseCategory(item)];

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl bg-slate-900/90 border overflow-hidden flex flex-col justify-between transition-all ${
                      isSelected ? 'border-indigo-500 shadow-lg' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div
                      onClick={() => {
                        setSelectedShowcaseId(item.id);
                        setActiveStepIndex(0);
                        setElapsedSec(0);
                        setIsPlaying(true);
                        setInspectedShowcase(item);
                      }}
                      className="relative h-48 overflow-hidden cursor-pointer group keep-dark-stage"
                    >
                      <ResilientShowcaseImage
                        src={item.showcaseImageUrl}
                        fallbackSrc={fallbackImg}
                        alt={item.tutorialTitle}
                        fallbackTitle={item.tutorialTitle}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-4 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300">
                          <span>
                            {categoryName} · {item.badgeLabel}
                          </span>
                          <span>{isSelected ? 'Playing' : 'Watch'}</span>
                        </div>
                        <div className="text-sm font-bold text-white leading-snug line-clamp-2">
                          {item.tutorialTitle}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400 tabular-nums">
                          <span>{categoryName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.steps.length} Tutorial Steps</span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                          {item.summary}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRegenerateCardImage(item)}
                            disabled={isRegen}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className={`w-3 h-3 ${isRegen ? 'animate-spin' : ''}`} />
                            <span>{isRegen ? 'Rendering...' : 'New AI Image'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setInspectedShowcase(item)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Maximize2 className="w-3 h-3 text-cyan-400" />
                            <span>Inspect</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleTrySamplePromptInStudio(item)}
                          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-cyan-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <span>Open Studio</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. COMPLETE 28-MODULE INTERACTIVE FEATURE DIRECTORY */}
      <section className="rounded-3xl bg-slate-950 border border-slate-800 p-6 sm:p-8 lg:p-10 space-y-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-pink-400">
              Complete Capabilities Index · Direct 1-Click Launch
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              03. Saare 28+ Creative Studios & Special Tools Ek Nazar Me
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
              Category filter chunein aur kisi bhi studio par click karke seedha usme apna project shuru karein:
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-slate-900 border border-slate-800">
            {[
              { id: 'all', label: 'All Studios' },
              { id: 'games_3d', label: 'Games & 3D' },
              { id: 'cinema_media', label: 'Cinema, Anime & Media' },
              { id: 'music_voice', label: 'Song & Voice' },
              { id: 'docs_design', label: 'Docs, Design & Social' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDirectoryFilter(f.id as DirectoryCategory)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  directoryFilter === f.id
                    ? 'bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredDirectory.map((item) => (
            <button
              key={item.tab}
              type="button"
              onClick={() => onSelectTab(item.tab)}
              className="p-4 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-indigo-500/50 text-left transition-all flex flex-col justify-between space-y-3 group cursor-pointer"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-cyan-400">{item.hindiHint}</div>
                <h3 className="text-sm font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-semibold text-indigo-400">
                <span>Launch Studio</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. UNIVERSAL WORKFLOW & GUEST / ACCOUNT ACCESS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-slate-950 border border-slate-800 space-y-5 flex flex-col justify-between shadow-xl">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-emerald-400">
              Universal Workflow Across Every Feature
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              04. Har Feature Me Aapke Hisab Se Kaise Banta Hai?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white text-sm">01. Prompt + Genre Selection</div>
              <p className="text-slate-400 leading-relaxed">
                Koi bhi prompt daalte hi aapse pucha jata hai ki konsa Genre chahiye—Arcade, Action, Desi Mass, Anime, Cartoon, Song, Docs ya Explicit 18+ Uncensored.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white text-sm">02. Dedicated Description Box</div>
              <p className="text-slate-400 leading-relaxed">
                Har studio ke andar Description Box diya gaya hai (1-click AI Auto-Fill ke saath) taaki aapki barik se barik detail ke hisab se output tayyar ho.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white text-sm">03. Instant Fix & Expand</div>
              <p className="text-slate-400 leading-relaxed">
                Agar output me koi cheez pasand na aaye, toh turant &ldquo;Not Happy? Fix / Change&rdquo; me likh kar usi samay expand ya modify kar sakte hain.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white text-sm">04. Save, Export & Share</div>
              <p className="text-slate-400 leading-relaxed">
                Projects Hub aur Cloud Vault me apne games, WebM clips, images, songs, 3D GLTF models aur ZIP backups surakshit save ya download karein.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/30 border border-slate-800 shadow-xl space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-amber-400 tabular-nums">
                Guest Sandbox · 50 Free Starter Tokens
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Bina Login Seedha Shuru Karein (Guest Mode)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Bina password ya form bhare turant games khelein, film scripts likhein, songs banayein aur saare 32+ studios test karein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('projects_hub')}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <FolderKanban className="w-4 h-4" />
              <span>Open Projects Hub & Blank Workspace</span>
            </button>
          </div>

          <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="text-xs font-mono text-cyan-400">
                Cloud Sync · Custom Role Personas · VIP Pass
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white">
                Sign In, Role Workspace & VIP Diamond Pass
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Unlimited cloud projects save karein, Student / Creator / Pro role workspace chunein, ya VIP Diamond Pass unlock karein.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => (onOpenProfileModal ? onOpenProfileModal('auth') : onOpenVipModal())}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Account</span>
              </button>
              <button
                type="button"
                onClick={onOpenVipModal}
                className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span>VIP Pass</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FULL-RESOLUTION AI SHOWCASE & TUTORIAL INSPECTOR MODAL */}
      {inspectedShowcase && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={inspectedShowcase.tutorialTitle}
          onClick={() => setInspectedShowcase(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="relative h-64 sm:h-80 bg-black shrink-0 keep-dark-stage">
              <ResilientShowcaseImage
                src={inspectedShowcase.showcaseImageUrl}
                fallbackSrc={getFallbackImageForFeature(inspectedShowcase.featureId)}
                alt={inspectedShowcase.tutorialTitle}
                fallbackTitle={inspectedShowcase.tutorialTitle}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setInspectedShowcase(null)}
                aria-label="Close showcase inspector"
                className="absolute top-4 right-4 p-2 rounded-xl bg-black/70 hover:bg-black text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-5">
                <div className="text-xs font-mono text-cyan-300">
                  {CATEGORY_DISPLAY_LABELS[resolveShowcaseCategory(inspectedShowcase)]} · {inspectedShowcase.badgeLabel}
                </div>
                <h3 className="text-lg sm:text-2xl font-extrabold text-white mt-0.5">
                  {inspectedShowcase.tutorialTitle}
                </h3>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {inspectedShowcase.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {inspectedShowcase.steps.map((st) => (
                  <div
                    key={`modal_step_${st.stepNumber}`}
                    className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1"
                  >
                    <div className="text-[11px] font-mono text-cyan-400">
                      0{st.stepNumber}. {st.visualCue}
                    </div>
                    <div className="text-xs font-bold text-white">{st.heading}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{st.instruction}</p>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                  <span>Ready-to-Use Studio Prompt</span>
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(inspectedShowcase.id, inspectedShowcase.samplePrompt)}
                    className="text-cyan-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPromptId === inspectedShowcase.id ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Prompt</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-white leading-relaxed">
                  &ldquo;{inspectedShowcase.samplePrompt}&rdquo;
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedShowcaseId(inspectedShowcase.id);
                      setActiveStepIndex(0);
                      setElapsedSec(0);
                      setIsPlaying(true);
                      setInspectedShowcase(null);
                      dynamicSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Video Tutorial</span>
                  </button>

                  <a
                    href={inspectedShowcase.showcaseImageUrl || getFallbackImageForFeature(inspectedShowcase.featureId)}
                    download={`icall-og-showcase-${inspectedShowcase.featureId}.jpg`}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Save Showcase Image</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedShowcase;
                    setInspectedShowcase(null);
                    handleTrySamplePromptInStudio(target);
                  }}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Load Sample Prompt in Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
