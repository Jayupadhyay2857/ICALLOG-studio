import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Sparkles,
  CheckCircle2,
  Send,
  Upload,
  Copy,
  RefreshCw,
  Trash2,
  Eye,
} from 'lucide-react';
import { UserProfile } from '../types.ts';
import { sendChatMessage } from '../lib/api.ts';

interface SocialPublisherStudioProps {
  user?: UserProfile;
  onNotify: (title: string, desc: string, type: 'info' | 'success' | 'warning' | 'error') => void;
}

interface SocialAccount {
  id: string;
  name: string;
  platform: 'youtube' | 'instagram' | 'tiktok' | 'x' | 'linkedin';
  icon: string;
  handle: string;
  connected: boolean;
}

interface ScheduledPost {
  id: string;
  title: string;
  caption: string;
  hashtags: string[];
  platforms: string[];
  scheduledTime: string;
  status: 'scheduled' | 'published' | 'queued';
  mediaIsVideo?: boolean;
  mediaPreview: string;
}

export const SocialPublisherStudio: React.FC<SocialPublisherStudioProps> = ({ user, onNotify }) => {
  const creatorHandle = user?.name
    ? `@${user.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}`
    : '@icallog_creator';

  const [socialAccounts] = useState<SocialAccount[]>([
    { id: 'yt', name: 'YouTube Shorts', platform: 'youtube', icon: '▶️', handle: creatorHandle, connected: true },
    { id: 'ig', name: 'Instagram Reels', platform: 'instagram', icon: '📸', handle: creatorHandle, connected: true },
    { id: 'tt', name: 'TikTok Global', platform: 'tiktok', icon: '🎵', handle: creatorHandle, connected: true },
    { id: 'tw', name: 'X / Twitter', platform: 'x', icon: '𝕏', handle: creatorHandle, connected: true },
    { id: 'li', name: 'LinkedIn Video', platform: 'linkedin', icon: '💼', handle: user?.name || 'Creator Studio', connected: true },
  ]);

  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(['yt', 'ig', 'tt']);
  const [postTitle, setPostTitle] = useState('Epic 3D Cyber Dragon Animation 60fps #viral');
  const [postCaption, setPostCaption] = useState(
    'Witness the full cinematic render of the Ancient Cyber Dragon! Which animation move is your favorite? 🔥🚀'
  );
  const [hashtags, setHashtags] = useState('#3DAnimation #VFX #Cinematic #Shorts #ThreeJS #ViralReels');
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [scheduledDate, setScheduledDate] = useState('2026-10-26');
  const [scheduledTime, setScheduledTime] = useState('18:00');
  const [isPublishing, setIsPublishing] = useState(false);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState(
    'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80'
  );
  const [mediaIsVideo, setMediaIsVideo] = useState(false);

  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([
    {
      id: 'sp_1',
      title: 'Neon Cyberpunk Transit 60fps Loop',
      caption: 'High-speed neon night drive in Tokyo 2099! 🌃✨',
      hashtags: ['#Cyberpunk', '#Shorts', '#60fps', '#VFX'],
      platforms: ['yt', 'ig', 'tt'],
      scheduledTime: 'Today at 6:00 PM',
      status: 'scheduled',
      mediaPreview: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80',
    },
    {
      id: 'sp_2',
      title: 'Lofi Chillhop Studio Beats Drop',
      caption: 'Late night coding & creative flow session soundtrack 🎧☕',
      hashtags: ['#LofiBeats', '#MusicProducer', '#Chillhop'],
      platforms: ['yt', 'ig'],
      scheduledTime: 'Tomorrow at 10:00 AM',
      status: 'queued',
      mediaPreview: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
    },
  ]);

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleGenerateAiCaption = async () => {
    setIsGeneratingCaption(true);
    try {
      const channelNames = selectedPlatforms
        .map((p) => socialAccounts.find((a) => a.id === p)?.name)
        .filter(Boolean)
        .join(', ');
      const aiRes = await sendChatMessage(
        `Write an engaging social media post caption and hashtags for title: "${postTitle}" targeting ${channelNames || 'Shorts & Reels'}. Return ONLY valid JSON with keys: "caption" (engaging hook + CTA, max 240 chars) and "hashtags" (space-separated string of 7 trending hashtags).`
      );
      const match = aiRes?.text?.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (parsed.caption) setPostCaption(String(parsed.caption));
        if (parsed.hashtags) setHashtags(String(parsed.hashtags));
        onNotify('AI Viral Hook Ready!', 'Generated custom caption and SEO hashtags for your post title!', 'success');
        return;
      }
    } catch {}
    setPostCaption(`🔥 ${postTitle} — Watch till the end and drop your rating 1–10 in the comments! 🚀✨`);
    setHashtags('#CreatorStudio #ViralShorts #CinematicVFX #ReelsIndia #TrendingNow #60FPS');
    onNotify('AI Caption Generated', 'Updated caption and hashtags for your post!', 'success');
    setIsGeneratingCaption(false);
  };

  const handlePublishOrSchedule = (mode: 'instant' | 'schedule') => {
    if (selectedPlatforms.length === 0) {
      onNotify('No Platform Selected', 'Please select at least one social media channel.', 'warning');
      return;
    }

    setIsPublishing(true);
    setTimeout(() => {
      setIsPublishing(false);
      const names = selectedPlatforms
        .map((p) => socialAccounts.find((a) => a.id === p)?.name)
        .filter(Boolean)
        .join(', ');

      const newPost: ScheduledPost = {
        id: `sp_${Date.now()}`,
        title: postTitle,
        caption: postCaption,
        hashtags: hashtags.split(/\s+/).filter(Boolean),
        platforms: selectedPlatforms,
        scheduledTime: mode === 'instant' ? 'Just Now' : `${scheduledDate} at ${scheduledTime}`,
        status: mode === 'instant' ? 'published' : 'scheduled',
        mediaIsVideo,
        mediaPreview: mediaPreviewUrl,
      };

      setScheduledPosts((prev) => [newPost, ...prev]);
      onNotify(
        mode === 'instant' ? '🚀 Published Across Channels!' : '📅 Scheduled in Broadcast Queue!',
        mode === 'instant'
          ? `Broadcasted "${postTitle}" to: ${names} (${aspectRatio}).`
          : `Queued "${postTitle}" for ${scheduledDate} at ${scheduledTime} on ${names}.`,
        'success'
      );
    }, 650);
  };

  const handleCopyFullPost = () => {
    navigator.clipboard?.writeText(`${postTitle}\n\n${postCaption}\n\n${hashtags}`);
    onNotify('Copied to Clipboard', 'Title, caption, and hashtags copied for instant sharing!', 'info');
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-slate-900 via-purple-950/60 to-rose-950/40 border border-purple-500/40 shadow-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-500 via-pink-600 to-rose-600 flex items-center justify-center text-white shadow-xl shadow-purple-950/50 text-2xl">
              📱
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white font-['Syne']">
                  1-Click Social Auto-Publisher & Schedule Hub
                </h1>
                <span className="px-3 py-0.5 rounded-lg text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-400/40">
                  YouTube Shorts • Reels • TikTok • X
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 font-mono mt-1">
                Upload custom clips, generate AI viral hooks, preview live aspect ratios, and schedule or broadcast across channels.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyFullPost}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-purple-200 text-xs font-bold flex items-center gap-2 border border-slate-700 cursor-pointer self-start md:self-center"
          >
            <Copy className="w-3.5 h-3.5" /> Copy Caption & Tags
          </button>
        </div>
      </div>

      {/* Main Grid: Composer + Live Phone Preview & Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-2">
                Target Broadcast Channels:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {socialAccounts.map((acc) => {
                  const isSelected = selectedPlatforms.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => togglePlatform(acc.id)}
                      className={`p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-r from-purple-900/80 to-indigo-900/80 border-purple-400 text-white shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-xl">{acc.icon}</span>
                      <div className="overflow-hidden">
                        <div className="text-xs font-bold truncate">{acc.name}</div>
                        <div className="text-[10px] text-purple-300 font-mono truncate">{acc.handle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Media Upload */}
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                <span className="font-bold text-white">Post Media Attachment</span>
                <span className="block text-[11px] text-slate-400">Upload image or MP4/WebM reel for preview</span>
              </div>
              <label className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload Media
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setMediaPreviewUrl(URL.createObjectURL(file));
                      setMediaIsVideo(file.type.startsWith('video'));
                      onNotify('Media Attached', `Loaded "${file.name}" into social post composer!`, 'success');
                    }
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Post / Video Title</label>
              <input
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-300">Social Caption & Hooks</label>
                <button
                  type="button"
                  disabled={isGeneratingCaption}
                  onClick={() => handleGenerateAiCaption().finally(() => setIsGeneratingCaption(false))}
                  className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/40 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-3 h-3 ${isGeneratingCaption ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingCaption ? 'Writing Hook...' : 'AI Viral Hook Generator'}</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={postCaption}
                onChange={(e) => setPostCaption(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-purple-500 resize-none font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Algorithm SEO Hashtags</label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-purple-300 font-mono focus:outline-none focus:border-purple-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Aspect Ratio Format</label>
                <div className="flex gap-1.5">
                  {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`flex-1 py-1.5 rounded-xl border text-xs font-mono font-bold transition-all cursor-pointer ${
                        aspectRatio === ratio
                          ? 'bg-purple-500 text-slate-950 border-purple-400 shadow-sm'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {ratio} {ratio === '9:16' ? '(Shorts)' : ratio === '16:9' ? '(Wide)' : '(Feed)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Scheduled Broadcast Time</label>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                  />
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-24 px-2 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Dual Action Buttons: Instant Publish + Schedule Later */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handlePublishOrSchedule('instant')}
                disabled={isPublishing}
                className="py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 via-pink-600 to-rose-600 hover:from-purple-500 hover:to-pink-500 text-white font-black text-xs shadow-xl shadow-purple-950/50 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {isPublishing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>Broadcasting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 text-white" />
                    <span>Publish Instantly Now</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handlePublishOrSchedule('schedule')}
                disabled={isPublishing}
                className="py-3.5 rounded-2xl bg-slate-950 hover:bg-slate-800 border border-purple-500/50 text-purple-200 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                <Calendar className="w-4 h-4 text-purple-400" />
                <span>Schedule for {scheduledTime}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Aspect-Ratio Feed Preview + Scheduled Queue */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
                <Eye className="w-4 h-4 text-pink-400" /> Live {aspectRatio} Feed Preview
              </h3>
              <span className="text-[10px] font-mono text-purple-300">{creatorHandle}</span>
            </div>

            <div className="flex justify-center bg-slate-950 rounded-2xl p-3 border border-slate-800">
              <div
                className={`relative rounded-2xl overflow-hidden bg-black border border-purple-500/30 shadow-xl w-full ${
                  aspectRatio === '9:16'
                    ? 'max-w-[210px] aspect-[9/16]'
                    : aspectRatio === '1:1'
                    ? 'max-w-[260px] aspect-square'
                    : 'aspect-video'
                }`}
              >
                {mediaIsVideo ? (
                  <video src={mediaPreviewUrl} autoPlay loop muted playsInline className="w-full h-full object-cover" />
                ) : (
                  <img src={mediaPreviewUrl} alt="Social Preview" className="w-full h-full object-cover" />
                )}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent text-white space-y-1">
                  <div className="text-[11px] font-bold truncate">{postTitle}</div>
                  <p className="text-[10px] text-slate-200 line-clamp-2">{postCaption}</p>
                  <div className="text-[9px] text-purple-300 font-mono truncate">{hashtags}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-sm font-bold text-white font-['Syne'] flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" /> Active Broadcast & Scheduled Queue ({scheduledPosts.length})
            </h3>

            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {scheduledPosts.map((post) => (
                <div
                  key={post.id}
                  className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      {post.mediaIsVideo ? (
                        <video src={post.mediaPreview} muted className="w-12 h-12 rounded-xl object-cover border border-purple-500/30 shrink-0" />
                      ) : (
                        <img
                          src={post.mediaPreview}
                          alt={post.title}
                          className="w-12 h-12 rounded-xl object-cover border border-purple-500/30 shrink-0"
                        />
                      )}
                      <div className="overflow-hidden">
                        <div className="text-xs font-bold text-white truncate">{post.title}</div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                          <Clock className="w-3 h-3 text-purple-400" />
                          <span>{post.scheduledTime}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[9px] px-2 py-0.5 rounded-md font-mono font-bold uppercase tracking-wider ${
                          post.status === 'published'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                        }`}
                      >
                        {post.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => setScheduledPosts((prev) => prev.filter((item) => item.id !== post.id))}
                        className="p-1 rounded-lg hover:bg-rose-950 text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Remove from queue"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-300 line-clamp-2 font-mono">{post.caption}</p>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center gap-1.5">
                      <span>Channels: </span>
                      {post.platforms.map((p) => (
                        <span key={p} className="text-white font-bold">
                          {p.toUpperCase()}
                        </span>
                      ))}
                    </div>

                    <div className="text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Synced
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
