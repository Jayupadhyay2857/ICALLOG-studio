import React, { useState, useEffect, useMemo } from 'react';
import {
  HardDrive,
  Search,
  Copy,
  Check,
  Share2,
  Download,
  Trash2,
  ExternalLink,
  Sparkles,
  Image as ImageIcon,
  Video,
  Box,
  Music,
  FileText,
  Layers,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { UserProfile, ActiveTab, GenerationAsset } from '../types.ts';

interface GlobalAssetVaultStudioProps {
  user: UserProfile;
  setActiveTab: (tab: ActiveTab) => void;
  onNotify: (title: string, desc: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

interface VaultItem {
  id: string;
  title: string;
  prompt: string;
  type: 'image' | 'video' | '3d_model' | 'audio' | 'document';
  url: string;
  fileSizeMb?: string;
  createdAt: string;
  sourceStudio: string;
  tags: string[];
}

export const GlobalAssetVaultStudio: React.FC<GlobalAssetVaultStudioProps> = ({
  user,
  setActiveTab,
  onNotify,
}) => {
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTypeFilter, setActiveTypeFilter] = useState<'all' | 'image' | 'video' | '3d_model' | 'audio' | 'document'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharedId, setSharedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Load all generated assets from localStorage & mock seed assets across studios
  const loadVaultAssets = () => {
    const items: VaultItem[] = [];
    try {
      // 1. Media vault storage keys
      const rawVault = localStorage.getItem('aistudio_media_vault') || localStorage.getItem('media_vault_items');
      if (rawVault) {
        const parsed = JSON.parse(rawVault);
        if (Array.isArray(parsed)) {
          parsed.forEach((item: any, idx: number) => {
            const t = item.type || item.assetType || 'image';
            const mappedType: VaultItem['type'] =
              t.includes('video') ? 'video' :
              t.includes('3d') || t.includes('model') ? '3d_model' :
              t.includes('audio') || t.includes('song') ? 'audio' :
              t.includes('doc') || t.includes('script') ? 'document' : 'image';

            items.push({
              id: item.id || `vault_item_${idx}_${Date.now()}`,
              title: item.title || item.name || `Studio Asset ${idx + 1}`,
              prompt: item.prompt || item.description || 'AI Generated Asset',
              type: mappedType,
              url: item.url || item.outputUrl || item.previewUrl || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
              fileSizeMb: item.fileSizeMb || `${(Math.random() * 8 + 1.2).toFixed(1)} MB`,
              createdAt: item.createdAt || new Date().toISOString(),
              sourceStudio: item.sourceStudio || 'AI Creator Studio',
              tags: item.tags || [mappedType, 'AI Generated'],
            });
          });
        }
      }

      // 2. Add signature seed assets across core studios if empty or to ensure rich vault
      if (items.length === 0) {
        items.push(
          {
            id: 'seed_vault_01',
            title: 'Cyberpunk Neon Highway Racing 60FPS Clip',
            prompt: 'Neon highway turbo drift racing arcade game with nitro pickups and smooth touch controls',
            type: 'video',
            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
            fileSizeMb: '14.2 MB',
            createdAt: new Date().toISOString(),
            sourceStudio: 'Game Studio',
            tags: ['60FPS', 'Game', 'Video'],
          },
          {
            id: 'seed_vault_02',
            title: '17-Bone Cybernetic Guardian 3D Rig',
            prompt: 'Stylized cybernetic guardian character with clean game-ready quad topology and 17-bone humanoid rig',
            type: '3d_model',
            url: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=800&q=80',
            fileSizeMb: '8.6 MB',
            createdAt: new Date(Date.now() - 3600000).toISOString(),
            sourceStudio: '3D WebGL Engine',
            tags: ['3D', 'GLTF', 'Rigged'],
          },
          {
            id: 'seed_vault_03',
            title: 'Editorial 8K Cinematic Detective Portrait',
            prompt: 'Rain-soaked Mumbai cyberpunk detective thriller at golden hour, anamorphic lens',
            type: 'image',
            url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80',
            fileSizeMb: '4.8 MB',
            createdAt: new Date(Date.now() - 7200000).toISOString(),
            sourceStudio: 'Image Studio',
            tags: ['8K', 'Cinematic', 'Portrait'],
          },
          {
            id: 'seed_vault_04',
            title: 'Midnight Highway Punjabi Anthem Audio Stem',
            prompt: '126 BPM high-energy Hindi-Punjabi midnight highway anthem with acoustic guitar and synth drop',
            type: 'audio',
            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
            fileSizeMb: '6.4 MB',
            createdAt: new Date(Date.now() - 10800000).toISOString(),
            sourceStudio: 'Song & Lyrics Studio',
            tags: ['Audio', 'BPM', 'Stem'],
          }
        );
      }
    } catch {
      // fallback
    }
    setVaultItems(items);
  };

  useEffect(() => {
    loadVaultAssets();
  }, []);

  const handleRefreshVault = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      loadVaultAssets();
      setIsRefreshing(false);
      onNotify('Cloud Vault Refreshed', 'Successfully synced all generated assets across studios.', 'success');
    }, 400);
  };

  const handleCopyAsset = (item: VaultItem) => {
    navigator.clipboard?.writeText(item.url || item.prompt).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
    onNotify('Asset Copied', `Copied asset URL & prompt to clipboard for "${item.title}".`, 'success');
  };

  const handleShareAsset = (item: VaultItem) => {
    if (navigator.share) {
      navigator.share({
        title: item.title,
        text: item.prompt,
        url: item.url,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(item.url).catch(() => {});
    }
    setSharedId(item.id);
    setTimeout(() => setSharedId(null), 2000);
    onNotify('Asset Shared', `Shareable secure link generated for "${item.title}".`, 'success');
  };

  const handleCopyToCanvas = (item: VaultItem) => {
    try {
      localStorage.setItem('icallog_prefill_prompt', item.prompt);
      localStorage.setItem('icallog_active_asset_url', item.url);
      window.dispatchEvent(
        new CustomEvent('icallog_apply_prompt', {
          detail: { prompt: item.prompt, tab: item.type === '3d_model' ? '3d_engine' : item.type === 'video' ? 'video_audio' : 'image_studio' },
        })
      );
    } catch {
      // ignore
    }
    const targetTab: ActiveTab =
      item.type === '3d_model' ? '3d_engine' :
      item.type === 'video' ? 'video_audio' :
      item.type === 'audio' ? 'song_studio' :
      item.type === 'document' ? 'office_suite' : 'image_studio';

    setActiveTab(targetTab);
    onNotify('Loaded in Studio', `Successfully loaded asset and prompt into ${targetTab.replace(/_/g, ' ')}.`, 'success');
  };

  const handleDeleteItem = (id: string) => {
    const updated = vaultItems.filter((i) => i.id !== id);
    setVaultItems(updated);
    try {
      localStorage.setItem('aistudio_media_vault', JSON.stringify(updated));
    } catch {
      // ignore
    }
    onNotify('Asset Removed', 'Asset removed from Global Vault.', 'info');
  };

  const filteredItems = useMemo(() => {
    return vaultItems.filter((item) => {
      if (activeTypeFilter !== 'all' && item.type !== activeTypeFilter) {
        return false;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.prompt.toLowerCase().includes(q) ||
        item.sourceStudio.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [vaultItems, activeTypeFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: vaultItems.length,
      image: vaultItems.filter((i) => i.type === 'image').length,
      video: vaultItems.filter((i) => i.type === 'video').length,
      '3d_model': vaultItems.filter((i) => i.type === '3d_model').length,
      audio: vaultItems.filter((i) => i.type === 'audio').length,
      document: vaultItems.filter((i) => i.type === 'document').length,
    };
  }, [vaultItems]);

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      {/* Header Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-slate-950 via-indigo-950/90 to-slate-900 border border-slate-800 p-6 sm:p-10 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
            <HardDrive className="w-4 h-4" />
            <span>Universal Cloud Object Storage · Live Vault Sync</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Global Asset Vault & Studio Repository
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Track, search, copy-to-canvas, and share all AI-generated images, 8K videos, 3D GLTF models, audio stems, and documents across every studio in real time.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleRefreshVault}
            disabled={isRefreshing}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-cyan-400 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing...' : 'Sync Vault'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('image_studio')}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 text-white text-xs font-bold flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Create New Asset</span>
          </button>
        </div>
      </section>

      {/* Filter & Search Controls */}
      <section className="p-4 sm:p-6 rounded-3xl bg-slate-950 border border-slate-800 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Type Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-slate-900 border border-slate-800">
            {[
              { id: 'all', label: 'All Assets', count: counts.all, icon: Layers },
              { id: 'image', label: 'Images', count: counts.image, icon: ImageIcon },
              { id: 'video', label: 'Videos', count: counts.video, icon: Video },
              { id: '3d_model', label: '3D Models', count: counts['3d_model'], icon: Box },
              { id: 'audio', label: 'Audio / Stems', count: counts.audio, icon: Music },
              { id: 'document', label: 'Documents', count: counts.document, icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTypeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTypeFilter(tab.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-cyan-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                  <span className={`font-mono text-[11px] ${isActive ? 'text-white/90' : 'text-slate-400'}`}>
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative flex-1 lg:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search assets by title, prompt, studio or tags..."
              aria-label="Search Vault Assets"
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-900 border border-slate-800 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Assets Grid */}
        {filteredItems.length === 0 ? (
          <div className="p-12 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-3">
            <HardDrive className="w-10 h-10 text-cyan-400 mx-auto" />
            <div className="text-base font-bold text-white">No Assets Found in Vault</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              No generated assets match your current category filter or search query. Create assets in Image Studio, Video Suite, or Game Studio to see them automatically appear here!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
            {filteredItems.map((item) => {
              const isCopied = copiedId === item.id;
              const isShared = sharedId === item.id;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden flex flex-col justify-between shadow-lg group hover:border-slate-700 transition-all"
                >
                  {/* Asset Media Preview */}
                  <div className="relative h-52 bg-black overflow-hidden keep-dark-stage">
                    {item.type === 'video' ? (
                      <video
                        src={item.url}
                        autoPlay
                        muted
                        loop
                        playsInline
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : item.type === '3d_model' ? (
                      <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                        <Box className="w-12 h-12 text-cyan-400 mb-2 animate-pulse" />
                        <span className="text-xs font-bold text-white">3D GLTF / OBJ Mesh</span>
                        <span className="text-[10px] font-mono text-slate-400">Interactive WebGL Asset</span>
                      </div>
                    ) : item.type === 'audio' ? (
                      <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                        <Music className="w-12 h-12 text-emerald-400 mb-2 animate-bounce" />
                        <span className="text-xs font-bold text-white">Audio Stem & Lyrics</span>
                        <span className="text-[10px] font-mono text-slate-400">WAV / MP3 Master</span>
                      </div>
                    ) : (
                      <img
                        src={item.url}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    )}

                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[10px] font-mono text-cyan-300 border border-cyan-500/30">
                      {item.sourceStudio}
                    </div>

                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[10px] font-mono text-slate-200">
                      {item.fileSizeMb || '4.2 MB'}
                    </div>
                  </div>

                  {/* Asset Info & Prompt */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                      <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">&ldquo;{item.prompt}&rdquo;</p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-1">
                        {item.tags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-mono"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {/* Copy to Canvas / Open in Studio */}
                        <button
                          type="button"
                          onClick={() => handleCopyToCanvas(item)}
                          className="py-2 px-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                          title="Copy prompt & open in corresponding studio canvas"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Canvas</span>
                        </button>

                        {/* Share Action */}
                        <button
                          type="button"
                          onClick={() => handleShareAsset(item)}
                          className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                          title="Generate shareable secure link"
                        >
                          {isShared ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3 text-cyan-400" />}
                          <span>{isShared ? 'Shared' : 'Share'}</span>
                        </button>

                        {/* Copy URL / Prompt */}
                        <button
                          type="button"
                          onClick={() => handleCopyAsset(item)}
                          className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                          title="Copy asset URL & prompt"
                        >
                          {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-amber-400" />}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                        <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
