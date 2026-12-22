import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Scissors,
  Crop,
  Music,
  Video,
  Image as ImageIcon,
  Upload,
  Play,
  Pause,
  Square,
  Download,
  Trash2,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Undo2,
  Redo2,
  Plus,
  Type,
  Sliders,
  Volume2,
  VolumeX,
  Camera,
  Copy,
  Check,
  RefreshCw,
  Layers,
  X,
} from 'lucide-react';
import {
  decodeAudioFile,
  extractWaveformPeaks,
  sliceAudioBuffer,
  deleteAudioSegment,
  silenceAudioSegment,
  reverseAudioBuffer,
  appendAudioBuffers,
  applyGainAndFades,
  audioBufferToWavBlob,
  createDemoBeatBuffer,
  formatTimeMMSS,
  getAudioContext,
} from '../lib/audioBufferUtils.ts';
import { safeDownloadMedia } from '../lib/downloadHelper.ts';

export type MediaEditorMode = 'video' | 'audio' | 'image';

interface DeletedSegment {
  id: string;
  start: number;
  end: number;
}

interface TextOverlayConfig {
  enabled: boolean;
  text: string;
  color: string;
  bgEnabled: boolean;
  size: number;
  position: 'top' | 'center' | 'bottom';
  startSec: number;
  endSec: number;
}

interface ImageOverlayConfig {
  url: string | null;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  sizePct: number;
  opacity: number;
}

interface CropRect {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  w: number; // 0..1 normalized
  h: number; // 0..1 normalized
}

interface MediaEditorTrimmerStudioProps {
  initialMode?: MediaEditorMode;
  onNotify: (
    title: string,
    desc: string,
    type?: 'info' | 'success' | 'warning' | 'error' | 'admin'
  ) => void;
}

const SAMPLE_VIDEO_URL = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const SAMPLE_IMAGE_URL =
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1280&q=85';

const ASPECT_RATIOS: Array<{ id: string; label: string; ratio: number | null }> = [
  { id: 'free', label: 'Free / Orig', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '16:9', label: '16:9 YouTube', ratio: 16 / 9 },
  { id: '9:16', label: '9:16 Reels', ratio: 9 / 16 },
  { id: '4:5', label: '4:5 Insta', ratio: 4 / 5 },
  { id: '4:3', label: '4:3 Classic', ratio: 4 / 3 },
];

const FILTER_PRESETS = [
  { id: 'original', label: 'Original', brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0, blur: 0 },
  { id: 'vivid', label: 'Vivid', brightness: 106, contrast: 118, saturate: 145, grayscale: 0, sepia: 0, blur: 0 },
  { id: 'noir', label: 'Noir B&W', brightness: 102, contrast: 135, saturate: 0, grayscale: 100, sepia: 0, blur: 0 },
  { id: 'warm', label: 'Warm Cinema', brightness: 104, contrast: 108, saturate: 120, grayscale: 0, sepia: 28, blur: 0 },
  { id: 'vintage', label: 'Vintage', brightness: 96, contrast: 92, saturate: 78, grayscale: 15, sepia: 45, blur: 0 },
];

function computeCornerCoords(
  pos: ImageOverlayConfig['position'],
  canvasW: number,
  canvasH: number,
  w: number,
  h: number,
  pad = 18
) {
  switch (pos) {
    case 'top-left':
      return { x: pad, y: pad };
    case 'top-right':
      return { x: canvasW - w - pad, y: pad };
    case 'bottom-left':
      return { x: pad, y: canvasH - h - pad };
    case 'bottom-right':
      return { x: canvasW - w - pad, y: canvasH - h - pad };
    case 'center':
    default:
      return { x: (canvasW - w) / 2, y: (canvasH - h) / 2 };
  }
}

export const MediaEditorTrimmerStudio: React.FC<MediaEditorTrimmerStudioProps> = ({
  initialMode = 'video',
  onNotify,
}) => {
  const [mode, setMode] = useState<MediaEditorMode>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // =========================================================================
  // 1. VIDEO EDITOR & TRIMMER STATE
  // =========================================================================
  const [videoSrc, setVideoSrc] = useState<string>(SAMPLE_VIDEO_URL);
  const [videoName, setVideoName] = useState<string>('Sample Video Clip');
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [videoCurrentTime, setVideoCurrentTime] = useState<number>(0);
  const [videoPlaying, setVideoPlaying] = useState<boolean>(false);
  const [videoTrimStart, setVideoTrimStart] = useState<number>(0);
  const [videoTrimEnd, setVideoTrimEnd] = useState<number>(0);
  const [videoCutStart, setVideoCutStart] = useState<number>(0);
  const [videoCutEnd, setVideoCutEnd] = useState<number>(0);
  const [deletedSegments, setDeletedSegments] = useState<DeletedSegment[]>([]);
  const [videoAspect, setVideoAspect] = useState<string>('free');
  const [videoSpeed, setVideoSpeed] = useState<number>(1);
  const [videoRotation, setVideoRotation] = useState<number>(0);
  const [videoFlipH, setVideoFlipH] = useState<boolean>(false);
  const [videoFlipV, setVideoFlipV] = useState<boolean>(false);
  const [videoBrightness, setVideoBrightness] = useState<number>(100);
  const [videoContrast, setVideoContrast] = useState<number>(100);
  const [videoSaturate, setVideoSaturate] = useState<number>(100);
  const [videoBlur, setVideoBlur] = useState<number>(0);
  const [videoGrayscale, setVideoGrayscale] = useState<number>(0);
  const [videoVolume, setVideoVolume] = useState<number>(100);
  const [bgMusicUrl, setBgMusicUrl] = useState<string | null>(null);
  const [bgMusicName, setBgMusicName] = useState<string>('');
  const [bgMusicVolume, setBgMusicVolume] = useState<number>(50);
  const [videoTextOverlay, setVideoTextOverlay] = useState<TextOverlayConfig>({
    enabled: false,
    text: 'ICALLOG Studio',
    color: '#ffffff',
    bgEnabled: true,
    size: 32,
    position: 'bottom',
    startSec: 0,
    endSec: 60,
  });
  const [videoImgOverlay, setVideoImgOverlay] = useState<ImageOverlayConfig>({
    url: null,
    position: 'top-right',
    sizePct: 18,
    opacity: 0.9,
  });
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgMusicAudioRef = useRef<HTMLAudioElement | null>(null);
  const overlayImgElRef = useRef<HTMLImageElement | null>(null);
  const exportRecorderRef = useRef<MediaRecorder | null>(null);
  const exportCancelRef = useRef<boolean>(false);

  // Preload watermark image element for canvas drawing
  useEffect(() => {
    if (!videoImgOverlay.url) {
      overlayImgElRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      overlayImgElRef.current = img;
    };
    img.src = videoImgOverlay.url;
  }, [videoImgOverlay.url]);

  const getVideoFilterString = useCallback(() => {
    return `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturate}%) blur(${videoBlur}px) grayscale(${videoGrayscale}%)`;
  }, [videoBrightness, videoContrast, videoSaturate, videoBlur, videoGrayscale]);

  const drawVideoFrameToCanvas = useCallback(() => {
    const video = videoRef.current;
    const canvas = videoCanvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) return;

    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    const aspectObj = ASPECT_RATIOS.find((a) => a.id === videoAspect);

    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;
    if (aspectObj && aspectObj.ratio) {
      const targetRatio = aspectObj.ratio;
      const srcRatio = srcW / srcH;
      if (srcRatio > targetRatio) {
        cropW = srcH * targetRatio;
        cropX = (srcW - cropW) / 2;
      } else {
        cropH = srcW / targetRatio;
        cropY = (srcH - cropH) / 2;
      }
    }

    const rotated = videoRotation % 180 !== 0;
    const maxDim = 960;
    const targetW = rotated ? cropH : cropW;
    const targetH = rotated ? cropW : cropH;
    const scale = Math.min(1, maxDim / Math.max(targetW, targetH));
    const outW = Math.max(2, Math.round(targetW * scale));
    const outH = Math.max(2, Math.round(targetH * scale));

    if (canvas.width !== outW || canvas.height !== outH) {
      canvas.width = outW;
      canvas.height = outH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, outW, outH);
    ctx.fillStyle = '#050810';
    ctx.fillRect(0, 0, outW, outH);

    ctx.filter = getVideoFilterString();
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((videoRotation * Math.PI) / 180);
    ctx.scale(videoFlipH ? -1 : 1, videoFlipV ? -1 : 1);

    const drawW = rotated ? outH : outW;
    const drawH = rotated ? outW : outH;
    ctx.drawImage(video, cropX, cropY, cropW, cropH, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Draw image watermark overlay
    if (overlayImgElRef.current) {
      const img = overlayImgElRef.current;
      const ow = Math.round(outW * (videoImgOverlay.sizePct / 100));
      const oh = Math.round((img.height / Math.max(1, img.width)) * ow);
      const { x, y } = computeCornerCoords(videoImgOverlay.position, outW, outH, ow, oh, 18);
      ctx.save();
      ctx.globalAlpha = videoImgOverlay.opacity;
      ctx.drawImage(img, x, y, ow, oh);
      ctx.restore();
    }

    // Draw text caption overlay if within active window
    const curT = video.currentTime;
    if (
      videoTextOverlay.enabled &&
      videoTextOverlay.text.trim() &&
      curT >= videoTextOverlay.startSec &&
      curT <= videoTextOverlay.endSec
    ) {
      ctx.save();
      const fontSize = Math.max(14, Math.round(videoTextOverlay.size * (outW / 720)));
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = videoTextOverlay.text.trim();
      const textWidth = ctx.measureText(label).width;
      const y =
        videoTextOverlay.position === 'top'
          ? fontSize * 1.4
          : videoTextOverlay.position === 'center'
          ? outH / 2
          : outH - fontSize * 1.5;

      if (videoTextOverlay.bgEnabled) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
        const padX = fontSize * 0.6;
        const padY = fontSize * 0.35;
        ctx.beginPath();
        ctx.roundRect(outW / 2 - textWidth / 2 - padX, y - fontSize / 2 - padY, textWidth + padX * 2, fontSize + padY * 2, 10);
        ctx.fill();
      }
      ctx.fillStyle = videoTextOverlay.color;
      ctx.fillText(label, outW / 2, y);
      ctx.restore();
    }
  }, [
    videoAspect,
    videoRotation,
    videoFlipH,
    videoFlipV,
    getVideoFilterString,
    videoImgOverlay,
    videoTextOverlay,
  ]);

  // Animation loop to keep canvas preview crisp and skip deleted segments
  useEffect(() => {
    if (mode !== 'video') return;
    let rafId = 0;

    const tick = () => {
      const video = videoRef.current;
      if (video) {
        const t = video.currentTime;
        setVideoCurrentTime(t);

        if (!video.paused && !isExportingVideo) {
          // Enforce trim range
          if (videoTrimEnd > videoTrimStart && t >= videoTrimEnd) {
            video.currentTime = videoTrimStart;
            if (bgMusicAudioRef.current) bgMusicAudioRef.current.currentTime = 0;
          }
          // Skip deleted segments
          const hit = deletedSegments.find((seg) => t >= seg.start && t < seg.end - 0.04);
          if (hit) {
            video.currentTime = Math.min(videoTrimEnd || video.duration, hit.end);
          }
        }
        drawVideoFrameToCanvas();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, deletedSegments, videoTrimStart, videoTrimEnd, drawVideoFrameToCanvas, isExportingVideo]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = videoSpeed;
      videoRef.current.volume = Math.max(0, Math.min(1, videoVolume / 100));
    }
  }, [videoSpeed, videoVolume]);

  useEffect(() => {
    if (bgMusicAudioRef.current) {
      bgMusicAudioRef.current.volume = Math.max(0, Math.min(1, bgMusicVolume / 100));
      bgMusicAudioRef.current.playbackRate = videoSpeed;
    }
  }, [bgMusicVolume, videoSpeed]);

  const handleVideoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (videoSrc.startsWith('blob:')) URL.revokeObjectURL(videoSrc);
    const url = URL.createObjectURL(file);
    setVideoSrc(url);
    setVideoName(file.name);
    setDeletedSegments([]);
    setVideoPlaying(false);
    setVideoCurrentTime(0);
    onNotify('Video Loaded', `"${file.name}" is ready for trimming, cropping & editing.`, 'success');
    e.target.value = '';
  };

  const handleVideoLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration)) return;
    const dur = Math.max(0.5, Number(v.duration.toFixed(1)));
    setVideoDuration(dur);
    setVideoTrimStart(0);
    setVideoTrimEnd(dur);
    setVideoCutStart(Number((dur * 0.25).toFixed(1)));
    setVideoCutEnd(Number((dur * 0.5).toFixed(1)));
    setVideoTextOverlay((prev) => ({ ...prev, endSec: dur }));
    drawVideoFrameToCanvas();
  };

  const toggleVideoPlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < videoTrimStart || v.currentTime >= videoTrimEnd) {
        v.currentTime = videoTrimStart;
      }
      await v.play().catch(() => {});
      if (bgMusicAudioRef.current && bgMusicUrl) {
        bgMusicAudioRef.current.play().catch(() => {});
      }
      setVideoPlaying(true);
    } else {
      v.pause();
      bgMusicAudioRef.current?.pause();
      setVideoPlaying(false);
    }
  };

  const handleAddDeletedSegment = () => {
    const start = Math.max(0, Math.min(videoCutStart, videoCutEnd - 0.2));
    const end = Math.min(videoDuration, Math.max(videoCutEnd, start + 0.2));
    if (end - start < 0.2) {
      onNotify('Invalid Cut Range', 'Select at least 0.2 seconds to delete.', 'warning');
      return;
    }
    const newSeg: DeletedSegment = { id: `cut_${Date.now()}`, start, end };
    setDeletedSegments((prev) => [...prev, newSeg].sort((a, b) => a.start - b.start));
    onNotify(
      'Segment Marked Deleted',
      `Removed ${formatTimeMMSS(start)} → ${formatTimeMMSS(end)} from playback & export.`,
      'info'
    );
  };

  const handleGrabVideoSnapshot = () => {
    drawVideoFrameToCanvas();
    const canvas = videoCanvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      safeDownloadMedia(dataUrl, `frame_${Math.round(videoCurrentTime * 10)}.png`, {
        type: 'image',
        onNotify,
      });
    } catch {
      onNotify(
        'Upload Video Required',
        'For browser security, upload a local video file to export snapshots from it.',
        'warning'
      );
    }
  };

  const handleBgMusicUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (bgMusicUrl?.startsWith('blob:')) URL.revokeObjectURL(bgMusicUrl);
    const url = URL.createObjectURL(file);
    setBgMusicUrl(url);
    setBgMusicName(file.name);
    onNotify('Audio Track Added', `"${file.name}" will play and export with your video.`, 'success');
    e.target.value = '';
  };

  const handleWatermarkUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setVideoImgOverlay((prev) => ({ ...prev, url }));
    onNotify('Overlay Image Added', 'Watermark/sticker added to video canvas.', 'success');
    e.target.value = '';
  };

  // Compute kept intervals after trim & deleted segments
  const getKeptIntervals = (): Array<{ start: number; end: number }> => {
    const baseStart = Math.max(0, videoTrimStart);
    const baseEnd = Math.max(baseStart + 0.1, videoTrimEnd || videoDuration);
    const sorted = [...deletedSegments]
      .filter((s) => s.end > baseStart && s.start < baseEnd)
      .sort((a, b) => a.start - b.start);

    const intervals: Array<{ start: number; end: number }> = [];
    let cursor = baseStart;
    for (const seg of sorted) {
      const clampedStart = Math.max(cursor, seg.start);
      if (clampedStart > cursor + 0.05) {
        intervals.push({ start: cursor, end: clampedStart });
      }
      cursor = Math.max(cursor, seg.end);
    }
    if (baseEnd > cursor + 0.05) {
      intervals.push({ start: cursor, end: baseEnd });
    }
    return intervals;
  };

  const handleExportVideo = async () => {
    const video = videoRef.current;
    const canvas = videoCanvasRef.current;
    if (!video || !canvas || videoDuration <= 0) {
      onNotify('No Video Loaded', 'Please upload a video file first.', 'warning');
      return;
    }

    const intervals = getKeptIntervals();
    if (intervals.length === 0) {
      onNotify('Empty Timeline', 'You deleted the entire video. Restore a segment to export.', 'warning');
      return;
    }

    const totalKeptDuration = intervals.reduce((acc, s) => acc + (s.end - s.start), 0);
    setIsExportingVideo(true);
    setExportProgress(1);
    exportCancelRef.current = false;

    try {
      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      // Mix video audio + optional background music
      let audioCtx: AudioContext | null = null;
      try {
        audioCtx = getAudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        const vidElStream = (video as unknown as { captureStream?: () => MediaStream }).captureStream?.();
        if (vidElStream && vidElStream.getAudioTracks().length > 0) {
          const vSrc = audioCtx.createMediaStreamSource(vidElStream);
          const vGain = audioCtx.createGain();
          vGain.gain.value = videoVolume / 100;
          vSrc.connect(vGain);
          vGain.connect(dest);
        }
        if (bgMusicAudioRef.current && bgMusicUrl) {
          const mStream = (bgMusicAudioRef.current as unknown as { captureStream?: () => MediaStream }).captureStream?.();
          if (mStream && mStream.getAudioTracks().length > 0) {
            const mSrc = audioCtx.createMediaStreamSource(mStream);
            const mGain = audioCtx.createGain();
            mGain.gain.value = bgMusicVolume / 100;
            mSrc.connect(mGain);
            mGain.connect(dest);
          }
        }
        tracks.push(...dest.stream.getAudioTracks());
      } catch {
        // Proceed with video-only stream if audio capture is unsupported
      }

      const mixedStream = new MediaStream(tracks);
      const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
        ? 'video/webm;codecs=vp8,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(mixedStream, { mimeType: preferredMime });
      exportRecorderRef.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: 'video/webm' }));
        };
      });

      recorder.start(200);
      if (bgMusicAudioRef.current && bgMusicUrl) {
        bgMusicAudioRef.current.currentTime = 0;
        bgMusicAudioRef.current.play().catch(() => {});
      }

      let elapsedKept = 0;
      for (const interval of intervals) {
        if (exportCancelRef.current) break;
        video.currentTime = interval.start;
        await new Promise((r) => setTimeout(r, 120));
        await video.play().catch(() => {});

        await new Promise<void>((resolve) => {
          const check = () => {
            if (exportCancelRef.current || video.currentTime >= interval.end - 0.05 || video.ended) {
              resolve();
              return;
            }
            const pct = Math.min(99, Math.round(((elapsedKept + (video.currentTime - interval.start)) / totalKeptDuration) * 100));
            setExportProgress(pct);
            requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        });

        video.pause();
        elapsedKept += interval.end - interval.start;
      }

      bgMusicAudioRef.current?.pause();
      recorder.stop();
      setVideoPlaying(false);

      const finalBlob = await recordingDone;
      if (audioCtx && audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }

      if (!exportCancelRef.current && finalBlob.size > 0) {
        setExportProgress(100);
        const safeBase = videoName.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9-_]/gi, '_') || 'edited_video';
        await safeDownloadMedia(finalBlob, `${safeBase}_edited.webm`, {
          type: 'video',
          onNotify,
        });
        onNotify('Video Exported!', 'Your trimmed & edited video (.webm) has been downloaded.', 'success');
      } else if (exportCancelRef.current) {
        onNotify('Export Cancelled', 'Video rendering was stopped.', 'info');
      }
    } catch {
      onNotify(
        'Export Blocked by CORS',
        'Upload a local video file from your device to export edited WebM video.',
        'error'
      );
    } finally {
      setIsExportingVideo(false);
      setExportProgress(0);
      exportRecorderRef.current = null;
    }
  };

  // =========================================================================
  // 2. AUDIO TRIMMER & WAVEFORM EDITOR STATE
  // =========================================================================
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [audioName, setAudioName] = useState<string>('No track loaded');
  const [audioHistory, setAudioHistory] = useState<AudioBuffer[]>([]);
  const [audioRedoStack, setAudioRedoStack] = useState<AudioBuffer[]>([]);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [audioSelStart, setAudioSelStart] = useState<number>(0);
  const [audioSelEnd, setAudioSelEnd] = useState<number>(0);
  const [audioGainPct, setAudioGainPct] = useState<number>(100);
  const [audioFadeIn, setAudioFadeIn] = useState<number>(0);
  const [audioFadeOut, setAudioFadeOut] = useState<number>(0);
  const [audioSpeed, setAudioSpeed] = useState<number>(1);
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioPlayheadSec, setAudioPlayheadSec] = useState<number>(0);

  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioPlayCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioPlayStartCtxTimeRef = useRef<number>(0);
  const audioPlayOffsetRef = useRef<number>(0);

  const commitAudioBuffer = useCallback((next: AudioBuffer, pushHistory = true) => {
    if (pushHistory && audioBuffer) {
      setAudioHistory((prev) => [...prev.slice(-14), audioBuffer]);
      setAudioRedoStack([]);
    }
    setAudioBuffer(next);
    setWaveformPeaks(extractWaveformPeaks(next, 240));
    setAudioSelStart(0);
    setAudioSelEnd(Number(next.duration.toFixed(2)));
    setAudioPlayheadSec(0);
  }, [audioBuffer]);

  // Load a default demo beat when switching to Audio tab if empty
  useEffect(() => {
    if (mode === 'audio' && !audioBuffer) {
      const demo = createDemoBeatBuffer(10, 122);
      setAudioName('Demo Studio Beat (122 BPM)');
      commitAudioBuffer(demo, false);
    }
  }, [mode, audioBuffer, commitAudioBuffer]);

  const stopAudioPlayback = useCallback(() => {
    try {
      audioSourceRef.current?.stop();
    } catch {
      // already stopped
    }
    audioSourceRef.current = null;
    if (audioPlayCtxRef.current && audioPlayCtxRef.current.state !== 'closed') {
      audioPlayCtxRef.current.close().catch(() => {});
    }
    audioPlayCtxRef.current = null;
    setAudioPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAudioPlayback();
    };
  }, [stopAudioPlayback]);

  // Draw waveform + selection + playhead
  useEffect(() => {
    if (mode !== 'audio' || !audioBuffer) return;
    const canvas = waveformCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    const dur = Math.max(0.01, audioBuffer.duration);
    const sx = (audioSelStart / dur) * w;
    const ex = (audioSelEnd / dur) * w;

    // Highlight selected region
    ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
    ctx.fillRect(sx, 0, Math.max(2, ex - sx), h);

    // Draw waveform bars
    const count = waveformPeaks.length || 1;
    const barW = w / count;
    for (let i = 0; i < count; i++) {
      const x = i * barW;
      const amp = waveformPeaks[i] * (h * 0.44);
      const inside = x >= sx && x <= ex;
      ctx.fillStyle = inside ? '#22d3ee' : '#334155';
      ctx.fillRect(x, h / 2 - amp, Math.max(1.5, barW - 1.5), Math.max(2, amp * 2));
    }

    // Selection boundaries
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(sx, 0, 2, h);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(ex - 2, 0, 2, h);

    // Playhead
    const px = (audioPlayheadSec / dur) * w;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(px, 0, 2, h);
  }, [mode, audioBuffer, waveformPeaks, audioSelStart, audioSelEnd, audioPlayheadSec]);

  useEffect(() => {
    if (!audioPlaying || !audioBuffer) return;
    let raf = 0;
    const updatePlayhead = () => {
      const ctx = audioPlayCtxRef.current;
      if (ctx) {
        const elapsed = (ctx.currentTime - audioPlayStartCtxTimeRef.current) * audioSpeed;
        const pos = Math.min(audioBuffer.duration, audioPlayOffsetRef.current + elapsed);
        setAudioPlayheadSec(pos);
      }
      raf = requestAnimationFrame(updatePlayhead);
    };
    raf = requestAnimationFrame(updatePlayhead);
    return () => cancelAnimationFrame(raf);
  }, [audioPlaying, audioBuffer, audioSpeed]);

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopAudioPlayback();
    try {
      const decoded = await decodeAudioFile(file);
      setAudioName(file.name);
      commitAudioBuffer(decoded, true);
      onNotify('Audio Loaded', `"${file.name}" (${decoded.duration.toFixed(1)}s) decoded cleanly.`, 'success');
    } catch {
      onNotify('Unsupported Audio', 'Could not decode that file. Try MP3, WAV, OGG, or M4A.', 'error');
    }
    e.target.value = '';
  };

  const handleAppendAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !audioBuffer) return;
    stopAudioPlayback();
    try {
      const decoded = await decodeAudioFile(file);
      const merged = appendAudioBuffers(audioBuffer, decoded);
      commitAudioBuffer(merged, true);
      onNotify('Audio Clip Added', `Appended "${file.name}" (${decoded.duration.toFixed(1)}s) to timeline.`, 'success');
    } catch {
      onNotify('Merge Error', 'Could not decode the second audio file.', 'error');
    }
    e.target.value = '';
  };

  const playAudioRange = (startSec: number, endSec: number) => {
    if (!audioBuffer) return;
    stopAudioPlayback();
    const ctx = getAudioContext();
    const processed = applyGainAndFades(audioBuffer, audioGainPct / 100, audioFadeIn, audioFadeOut);
    const source = ctx.createBufferSource();
    source.buffer = processed;
    source.playbackRate.value = audioSpeed;
    source.connect(ctx.destination);

    const safeStart = Math.max(0, Math.min(processed.duration - 0.05, startSec));
    const safeDur = Math.max(0.05, Math.min(processed.duration - safeStart, endSec - safeStart));
    audioPlayCtxRef.current = ctx;
    audioSourceRef.current = source;
    audioPlayStartCtxTimeRef.current = ctx.currentTime;
    audioPlayOffsetRef.current = safeStart;
    setAudioPlaying(true);

    source.onended = () => {
      setAudioPlaying(false);
    };
    source.start(0, safeStart, safeDur);
  };

  const handleAudioTrimKeep = () => {
    if (!audioBuffer) return;
    stopAudioPlayback();
    const sliced = sliceAudioBuffer(audioBuffer, audioSelStart, audioSelEnd);
    commitAudioBuffer(sliced, true);
    onNotify('Audio Trimmed', `Kept ${formatTimeMMSS(audioSelStart)} → ${formatTimeMMSS(audioSelEnd)}.`, 'success');
  };

  const handleAudioDeleteSelection = () => {
    if (!audioBuffer) return;
    if (audioSelEnd - audioSelStart >= audioBuffer.duration - 0.1) {
      onNotify('Cannot Delete All', 'Select a smaller section to delete.', 'warning');
      return;
    }
    stopAudioPlayback();
    const cut = deleteAudioSegment(audioBuffer, audioSelStart, audioSelEnd);
    commitAudioBuffer(cut, true);
    onNotify('Section Deleted', `Cut out ${formatTimeMMSS(audioSelStart)} → ${formatTimeMMSS(audioSelEnd)}.`, 'info');
  };

  const handleAudioSilenceSelection = () => {
    if (!audioBuffer) return;
    stopAudioPlayback();
    const muted = silenceAudioSegment(audioBuffer, audioSelStart, audioSelEnd);
    commitAudioBuffer(muted, true);
    onNotify('Selection Silenced', 'Selected part has been muted cleanly.', 'info');
  };

  const handleAudioReverse = () => {
    if (!audioBuffer) return;
    stopAudioPlayback();
    commitAudioBuffer(reverseAudioBuffer(audioBuffer), true);
    onNotify('Audio Reversed', 'Track playback reversed.', 'info');
  };

  const handleAudioUndo = () => {
    if (!audioHistory.length || !audioBuffer) return;
    stopAudioPlayback();
    const prev = audioHistory[audioHistory.length - 1];
    setAudioHistory((h) => h.slice(0, -1));
    setAudioRedoStack((r) => [...r, audioBuffer]);
    commitAudioBuffer(prev, false);
  };

  const handleAudioRedo = () => {
    if (!audioRedoStack.length || !audioBuffer) return;
    stopAudioPlayback();
    const next = audioRedoStack[audioRedoStack.length - 1];
    setAudioRedoStack((r) => r.slice(0, -1));
    setAudioHistory((h) => [...h, audioBuffer]);
    commitAudioBuffer(next, false);
  };

  const handleExportAudioWav = () => {
    if (!audioBuffer) return;
    const processed = applyGainAndFades(audioBuffer, audioGainPct / 100, audioFadeIn, audioFadeOut);
    const wavBlob = audioBufferToWavBlob(processed);
    const safeName = audioName.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9-_]/gi, '_') || 'edited_audio';
    safeDownloadMedia(wavBlob, `${safeName}_trimmed.wav`, {
      type: 'audio',
      onNotify,
    });
    onNotify('WAV Exported!', `Saved "${safeName}_trimmed.wav" (${processed.duration.toFixed(1)}s).`, 'success');
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!audioBuffer || !waveformCanvasRef.current) return;
    const rect = waveformCanvasRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedSec = Number((ratio * audioBuffer.duration).toFixed(2));
    if (Math.abs(clickedSec - audioSelStart) <= Math.abs(clickedSec - audioSelEnd)) {
      setAudioSelStart(Math.min(clickedSec, Math.max(0, audioSelEnd - 0.1)));
    } else {
      setAudioSelEnd(Math.max(clickedSec, audioSelStart + 0.1));
    }
    setAudioPlayheadSec(clickedSec);
  };

  // =========================================================================
  // 3. IMAGE CROPPER & EDITOR STATE
  // =========================================================================
  const [imgSrc, setImgSrc] = useState<string>(SAMPLE_IMAGE_URL);
  const [imgName, setImgName] = useState<string>('Sample Landscape');
  const [imgNaturalSize, setImgNaturalSize] = useState<{ w: number; h: number }>({ w: 1280, h: 853 });
  const [imgCrop, setImgCrop] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [imgAspect, setImgAspect] = useState<string>('free');
  const [imgRotation, setImgRotation] = useState<number>(0);
  const [imgFlipH, setImgFlipH] = useState<boolean>(false);
  const [imgFlipV, setImgFlipV] = useState<boolean>(false);
  const [imgBrightness, setImgBrightness] = useState<number>(100);
  const [imgContrast, setImgContrast] = useState<number>(100);
  const [imgSaturate, setImgSaturate] = useState<number>(100);
  const [imgGrayscale, setImgGrayscale] = useState<number>(0);
  const [imgSepia, setImgSepia] = useState<number>(0);
  const [imgBlur, setImgBlur] = useState<number>(0);
  const [imgFormat, setImgFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [imgQuality, setImgQuality] = useState<number>(92);
  const [imgTextOverlay, setImgTextOverlay] = useState<TextOverlayConfig>({
    enabled: false,
    text: 'ICALLOG',
    color: '#ffffff',
    bgEnabled: true,
    size: 44,
    position: 'bottom',
    startSec: 0,
    endSec: 999,
  });
  const [imgWatermark, setImgWatermark] = useState<ImageOverlayConfig>({
    url: null,
    position: 'top-right',
    sizePct: 20,
    opacity: 0.9,
  });
  const [copiedImg, setCopiedImg] = useState<boolean>(false);

  const imgStageRef = useRef<HTMLDivElement | null>(null);
  const imgDragRef = useRef<{
    type: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    orig: CropRect;
  } | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (imgSrc.startsWith('blob:')) URL.revokeObjectURL(imgSrc);
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setImgName(file.name);
    setImgCrop({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
    setImgRotation(0);
    setImgFlipH(false);
    setImgFlipV(false);
    onNotify('Image Loaded', `"${file.name}" is ready for cropping & editing.`, 'success');
    e.target.value = '';
  };

  const applyAspectPresetToCrop = (aspectId: string) => {
    setImgAspect(aspectId);
    const found = ASPECT_RATIOS.find((a) => a.id === aspectId);
    if (!found || !found.ratio) return;
    const imgRatio = imgNaturalSize.w / Math.max(1, imgNaturalSize.h);
    const targetRatio = found.ratio;
    let w = 0.85;
    let h = (w * imgRatio) / targetRatio;
    if (h > 0.85) {
      h = 0.85;
      w = (h * targetRatio) / imgRatio;
    }
    setImgCrop({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      w: Math.max(0.1, w),
      h: Math.max(0.1, h),
    });
  };

  const startCropDrag = (
    e: React.PointerEvent,
    type: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    imgDragRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...imgCrop },
    };
  };

  const handleCropPointerMove = (e: React.PointerEvent) => {
    const drag = imgDragRef.current;
    const stage = imgStageRef.current;
    if (!drag || !stage) return;
    const rect = stage.getBoundingClientRect();
    const dx = (e.clientX - drag.startX) / Math.max(1, rect.width);
    const dy = (e.clientY - drag.startY) / Math.max(1, rect.height);
    const { orig } = drag;

    let nx = orig.x;
    let ny = orig.y;
    let nw = orig.w;
    let nh = orig.h;

    if (drag.type === 'move') {
      nx = Math.max(0, Math.min(1 - orig.w, orig.x + dx));
      ny = Math.max(0, Math.min(1 - orig.h, orig.y + dy));
    } else if (drag.type === 'se') {
      nw = Math.max(0.1, Math.min(1 - orig.x, orig.w + dx));
      nh = Math.max(0.1, Math.min(1 - orig.y, orig.h + dy));
    } else if (drag.type === 'sw') {
      const nextX = Math.max(0, Math.min(orig.x + orig.w - 0.1, orig.x + dx));
      nw = orig.w + (orig.x - nextX);
      nx = nextX;
      nh = Math.max(0.1, Math.min(1 - orig.y, orig.h + dy));
    } else if (drag.type === 'ne') {
      nw = Math.max(0.1, Math.min(1 - orig.x, orig.w + dx));
      const nextY = Math.max(0, Math.min(orig.y + orig.h - 0.1, orig.y + dy));
      nh = orig.h + (orig.y - nextY);
      ny = nextY;
    } else if (drag.type === 'nw') {
      const nextX = Math.max(0, Math.min(orig.x + orig.w - 0.1, orig.x + dx));
      const nextY = Math.max(0, Math.min(orig.y + orig.h - 0.1, orig.y + dy));
      nw = orig.w + (orig.x - nextX);
      nh = orig.h + (orig.y - nextY);
      nx = nextX;
      ny = nextY;
    }

    setImgCrop({ x: nx, y: ny, w: nw, h: nh });
  };

  const endCropDrag = () => {
    imgDragRef.current = null;
  };

  const renderCroppedImageBlob = async (): Promise<Blob> => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = imgSrc;
    });

    const sx = Math.round(imgCrop.x * img.naturalWidth);
    const sy = Math.round(imgCrop.y * img.naturalHeight);
    const sw = Math.max(10, Math.round(imgCrop.w * img.naturalWidth));
    const sh = Math.max(10, Math.round(imgCrop.h * img.naturalHeight));

    const rotated = Math.abs(imgRotation) % 180 !== 0;
    const outW = rotated ? sh : sw;
    const outH = rotated ? sw : sh;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d')!;

    ctx.save();
    ctx.filter = `brightness(${imgBrightness}%) contrast(${imgContrast}%) saturate(${imgSaturate}%) grayscale(${imgGrayscale}%) sepia(${imgSepia}%) blur(${imgBlur}px)`;
    ctx.translate(outW / 2, outH / 2);
    ctx.rotate((imgRotation * Math.PI) / 180);
    ctx.scale(imgFlipH ? -1 : 1, imgFlipV ? -1 : 1);
    ctx.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();

    if (imgWatermark.url) {
      const wm = new Image();
      wm.crossOrigin = 'anonymous';
      await new Promise<void>((res) => {
        wm.onload = () => res();
        wm.onerror = () => res();
        wm.src = imgWatermark.url!;
      });
      if (wm.naturalWidth > 0) {
        const ow = Math.round(outW * (imgWatermark.sizePct / 100));
        const oh = Math.round((wm.naturalHeight / wm.naturalWidth) * ow);
        const { x, y } = computeCornerCoords(imgWatermark.position, outW, outH, ow, oh, 24);
        ctx.save();
        ctx.globalAlpha = imgWatermark.opacity;
        ctx.drawImage(wm, x, y, ow, oh);
        ctx.restore();
      }
    }

    if (imgTextOverlay.enabled && imgTextOverlay.text.trim()) {
      ctx.save();
      const fSize = Math.max(18, Math.round(imgTextOverlay.size * (outW / 800)));
      ctx.font = `800 ${fSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = imgTextOverlay.text.trim();
      const tw = ctx.measureText(label).width;
      const y =
        imgTextOverlay.position === 'top'
          ? fSize * 1.4
          : imgTextOverlay.position === 'center'
          ? outH / 2
          : outH - fSize * 1.5;
      if (imgTextOverlay.bgEnabled) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.beginPath();
        ctx.roundRect(outW / 2 - tw / 2 - fSize * 0.5, y - fSize * 0.75, tw + fSize, fSize * 1.5, 12);
        ctx.fill();
      }
      ctx.fillStyle = imgTextOverlay.color;
      ctx.fillText(label, outW / 2, y);
      ctx.restore();
    }

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Failed to export image'));
        },
        imgFormat,
        imgQuality / 100
      );
    });
  };

  const handleExportCroppedImage = async () => {
    try {
      const blob = await renderCroppedImageBlob();
      const ext = imgFormat === 'image/jpeg' ? 'jpg' : imgFormat === 'image/webp' ? 'webp' : 'png';
      const base = imgName.replace(/\.[^/.]+$/, '').replace(/[^a-z0-9-_]/gi, '_') || 'cropped_image';
      await safeDownloadMedia(blob, `${base}_cropped.${ext}`, {
        type: 'image',
        onNotify,
      });
      onNotify('Image Exported!', `Saved ${base}_cropped.${ext}`, 'success');
    } catch {
      onNotify('Export Error', 'Upload a local image if CORS blocks remote export.', 'error');
    }
  };

  const handleCopyImageToClipboard = async () => {
    try {
      const blob = await renderCroppedImageBlob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      setCopiedImg(true);
      setTimeout(() => setCopiedImg(false), 2000);
      onNotify('Copied!', 'Cropped image copied to clipboard.', 'success');
    } catch {
      onNotify('Copy Unavailable', 'Use Download button to save the cropped image.', 'warning');
    }
  };

  const outCropPxW = Math.round(imgCrop.w * imgNaturalSize.w);
  const outCropPxH = Math.round(imgCrop.h * imgNaturalSize.h);
  const keptVideoDuration = getKeptIntervals().reduce((acc, s) => acc + (s.end - s.start), 0);

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Mode Switcher */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-pink-500 p-0.5 shrink-0">
            <div className="w-full h-full rounded-[14px] bg-slate-950 flex items-center justify-center">
              <Scissors className="w-6 h-6 text-cyan-400" />
            </div>
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
              Trim, Crop & Media Editor Studio
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Real browser-native cutting, segment delete, cropping, overlays, music mixing & direct export — 100% offline-ready.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopAudioPlayback();
              setMode('video');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'video'
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Video Editor</span>
          </button>
          <button
            type="button"
            onClick={() => {
              videoRef.current?.pause();
              bgMusicAudioRef.current?.pause();
              setVideoPlaying(false);
              setMode('audio');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'audio'
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span>Audio Trimmer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopAudioPlayback();
              videoRef.current?.pause();
              bgMusicAudioRef.current?.pause();
              setVideoPlaying(false);
              setMode('image');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'image'
                ? 'bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>Image Cropper</span>
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MODE 1: VIDEO TRIMMER, CUT/DELETE SEGMENTS, OVERLAYS & EXPORT     */}
      {/* ================================================================= */}
      {mode === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Hidden source elements */}
          <video
            ref={videoRef}
            src={videoSrc}
            crossOrigin="anonymous"
            playsInline
            onLoadedMetadata={handleVideoLoadedMetadata}
            onEnded={() => {
              setVideoPlaying(false);
              bgMusicAudioRef.current?.pause();
            }}
            className="hidden"
          />
          {bgMusicUrl && <audio ref={bgMusicAudioRef} src={bgMusicUrl} loop />}

          {/* Left: Preview Canvas & Timeline */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-300 truncate">
                  <Video className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="font-bold text-white truncate max-w-[260px]">{videoName}</span>
                  <span className="font-mono text-[11px] text-cyan-300">
                    Kept: {formatTimeMMSS(keptVideoDuration)} / {formatTimeMMSS(videoDuration)}
                  </span>
                </div>
                <label className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Upload Video</span>
                  <input
                    id="editor-video-upload"
                    name="videoUpload"
                    type="file"
                    accept="video/*"
                    onChange={handleVideoFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-center justify-center bg-black min-h-[280px] sm:min-h-[380px] p-3">
                <canvas
                  ref={videoCanvasRef}
                  className="max-w-full max-h-[420px] rounded-xl border border-slate-800/80 bg-[#050810]"
                />
              </div>

              {/* Transport & Visual Timeline */}
              <div className="p-4 border-t border-slate-800/80 space-y-3 bg-slate-900/60">
                <div className="relative h-6 rounded-lg bg-slate-950 border border-slate-800 overflow-hidden">
                  {/* Kept trim bar */}
                  {videoDuration > 0 && (
                    <>
                      <div
                        className="absolute top-0 bottom-0 bg-cyan-500/25 border-x border-cyan-400"
                        style={{
                          left: `${(videoTrimStart / videoDuration) * 100}%`,
                          width: `${((videoTrimEnd - videoTrimStart) / videoDuration) * 100}%`,
                        }}
                      />
                      {/* Deleted segments in red */}
                      {deletedSegments.map((seg) => (
                        <div
                          key={seg.id}
                          title={`Deleted ${formatTimeMMSS(seg.start)} - ${formatTimeMMSS(seg.end)}`}
                          className="absolute top-0 bottom-0 bg-rose-600/60 border-x border-rose-400"
                          style={{
                            left: `${(seg.start / videoDuration) * 100}%`,
                            width: `${((seg.end - seg.start) / videoDuration) * 100}%`,
                          }}
                        />
                      ))}
                      {/* Playhead */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
                        style={{ left: `${(videoCurrentTime / videoDuration) * 100}%` }}
                      />
                    </>
                  )}
                </div>

                <input
                  id="editor-video-scrubber"
                  name="videoScrubber"
                  type="range"
                  aria-label="Video timeline scrubber"
                  min={0}
                  max={Math.max(0.5, videoDuration)}
                  step={0.05}
                  value={videoCurrentTime}
                  onChange={(e) => {
                    const t = Number(e.target.value);
                    if (videoRef.current) videoRef.current.currentTime = t;
                    setVideoCurrentTime(t);
                  }}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleVideoPlay}
                      className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      {videoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{videoPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGrabVideoSnapshot}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Snapshot PNG</span>
                    </button>
                    <span className="font-mono text-xs text-slate-300">
                      {formatTimeMMSS(videoCurrentTime)} / {formatTimeMMSS(videoDuration)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isExportingVideo ? (
                      <button
                        type="button"
                        onClick={() => {
                          exportCancelRef.current = true;
                        }}
                        className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Cancel ({exportProgress}%)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleExportVideo}
                        className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export Edited Video (.webm)</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Trim Start/End & Delete Middle Segment Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-1.5">
                    <Scissors className="w-4 h-4 text-cyan-400" />
                    Trim Start & End
                  </span>
                  <span className="font-mono text-[11px] text-cyan-300">
                    {formatTimeMMSS(videoTrimStart)} → {formatTimeMMSS(videoTrimEnd)}
                  </span>
                </div>
                <div className="space-y-2">
                  <label className="block text-[11px] text-slate-400">
                    Start: {formatTimeMMSS(videoTrimStart)}
                    <input
                      id="editor-video-trim-start"
                      name="videoTrimStart"
                      type="range"
                      min={0}
                      max={Math.max(0.1, videoTrimEnd - 0.2)}
                      step={0.1}
                      value={videoTrimStart}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setVideoTrimStart(v);
                        if (videoRef.current) videoRef.current.currentTime = v;
                      }}
                      className="w-full accent-cyan-400 cursor-pointer mt-1"
                    />
                  </label>
                  <label className="block text-[11px] text-slate-400">
                    End: {formatTimeMMSS(videoTrimEnd)}
                    <input
                      id="editor-video-trim-end"
                      name="videoTrimEnd"
                      type="range"
                      min={Math.min(videoDuration, videoTrimStart + 0.2)}
                      max={Math.max(0.5, videoDuration)}
                      step={0.1}
                      value={videoTrimEnd}
                      onChange={(e) => setVideoTrimEnd(Number(e.target.value))}
                      className="w-full accent-indigo-400 cursor-pointer mt-1"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-1.5">
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    Delete / Cut Middle Segment
                  </span>
                  <span className="font-mono text-[11px] text-rose-300">
                    {deletedSegments.length} cut
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400">
                  <label>
                    Cut From: {formatTimeMMSS(videoCutStart)}
                    <input
                      id="editor-video-cut-start"
                      name="videoCutStart"
                      type="range"
                      min={0}
                      max={Math.max(0.2, videoDuration - 0.2)}
                      step={0.1}
                      value={videoCutStart}
                      onChange={(e) => setVideoCutStart(Number(e.target.value))}
                      className="w-full accent-rose-400 cursor-pointer mt-1"
                    />
                  </label>
                  <label>
                    Cut To: {formatTimeMMSS(videoCutEnd)}
                    <input
                      id="editor-video-cut-end"
                      name="videoCutEnd"
                      type="range"
                      min={0.2}
                      max={Math.max(0.5, videoDuration)}
                      step={0.1}
                      value={videoCutEnd}
                      onChange={(e) => setVideoCutEnd(Number(e.target.value))}
                      className="w-full accent-rose-500 cursor-pointer mt-1"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddDeletedSegment}
                    className="flex-1 py-2 px-3 rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Segment</span>
                  </button>
                  {deletedSegments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDeletedSegments([])}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Restore All
                    </button>
                  )}
                </div>
                {deletedSegments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {deletedSegments.map((seg) => (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => setDeletedSegments((prev) => prev.filter((s) => s.id !== seg.id))}
                        className="px-2 py-1 rounded-lg bg-rose-950/70 border border-rose-500/40 text-[10px] font-mono text-rose-200 flex items-center gap-1 cursor-pointer"
                        title="Click to restore this segment"
                      >
                        <span>
                          {formatTimeMMSS(seg.start)}–{formatTimeMMSS(seg.end)}
                        </span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Crop, Speed, Filters & Add Overlays / Music */}
          <div className="lg:col-span-4 space-y-4">
            {/* Crop / Aspect / Transform / Speed */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Crop className="w-4 h-4 text-cyan-400" />
                Crop, Rotate & Speed
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECT_RATIOS.slice(0, 6).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setVideoAspect(a.id)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      videoAspect === a.id
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVideoRotation((r) => (r + 90) % 360)}
                  className="flex-1 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer hover:border-slate-700"
                >
                  <RotateCw className="w-3.5 h-3.5" /> {videoRotation}°
                </button>
                <button
                  type="button"
                  onClick={() => setVideoFlipH((f) => !f)}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    videoFlipH ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
                </button>
                <button
                  type="button"
                  onClick={() => setVideoFlipV((f) => !f)}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    videoFlipV ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" /> Flip V
                </button>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {[0.5, 1, 1.25, 1.5, 2].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setVideoSpeed(sp)}
                    className={`py-1 rounded-lg text-[10px] font-mono font-bold border cursor-pointer ${
                      videoSpeed === sp
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            </div>

            {/* Add Text / Caption Overlay */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Type className="w-4 h-4 text-pink-400" />
                  Add Text / Caption
                </h3>
                <button
                  type="button"
                  onClick={() => setVideoTextOverlay((p) => ({ ...p, enabled: !p.enabled }))}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    videoTextOverlay.enabled ? 'bg-pink-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {videoTextOverlay.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <input
                id="editor-video-overlay-text"
                name="videoOverlayText"
                type="text"
                value={videoTextOverlay.text}
                onChange={(e) => setVideoTextOverlay((p) => ({ ...p, text: e.target.value, enabled: true }))}
                placeholder="Type text to add on video..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-pink-400"
              />
              <div className="flex items-center gap-2">
                <select
                  id="editor-video-text-pos"
                  name="videoTextPosition"
                  value={videoTextOverlay.position}
                  onChange={(e) =>
                    setVideoTextOverlay((p) => ({
                      ...p,
                      position: e.target.value as TextOverlayConfig['position'],
                    }))
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white"
                >
                  <option value="top">Top</option>
                  <option value="center">Center</option>
                  <option value="bottom">Bottom</option>
                </select>
                <input
                  id="editor-video-text-color"
                  name="videoTextColor"
                  type="color"
                  aria-label="Text overlay color"
                  value={videoTextOverlay.color}
                  onChange={(e) => setVideoTextOverlay((p) => ({ ...p, color: e.target.value }))}
                  className="w-10 h-8 rounded border border-slate-700 cursor-pointer bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setVideoTextOverlay((p) => ({ ...p, bgEnabled: !p.bgEnabled }))}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                    videoTextOverlay.bgEnabled ? 'bg-slate-800 text-white border-slate-600' : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Box
                </button>
              </div>
            </div>

            {/* Add Image Watermark & Add Music Track */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-400" />
                Add Logo/Image & Music
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="py-2 px-2.5 rounded-xl bg-slate-950 border border-slate-700 hover:border-cyan-500 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Plus className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Add Sticker/Logo</span>
                  <input
                    id="editor-video-watermark-upload"
                    name="watermarkUpload"
                    type="file"
                    accept="image/*"
                    onChange={handleWatermarkUpload}
                    className="hidden"
                  />
                </label>
                <label className="py-2 px-2.5 rounded-xl bg-slate-950 border border-slate-700 hover:border-emerald-500 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                  <Music className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Add Music</span>
                  <input
                    id="editor-video-music-upload"
                    name="musicUpload"
                    type="file"
                    accept="audio/*"
                    onChange={handleBgMusicUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {videoImgOverlay.url && (
                <div className="flex items-center justify-between text-[11px] bg-slate-950 p-2 rounded-lg border border-slate-800">
                  <select
                    id="editor-video-wm-pos"
                    name="watermarkPos"
                    value={videoImgOverlay.position}
                    onChange={(e) =>
                      setVideoImgOverlay((p) => ({
                        ...p,
                        position: e.target.value as ImageOverlayConfig['position'],
                      }))
                    }
                    className="bg-transparent text-cyan-300 font-semibold text-[11px]"
                  >
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="center">Center</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setVideoImgOverlay((p) => ({ ...p, url: null }))}
                    className="text-rose-400 hover:text-rose-300 text-[10px] font-bold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="space-y-1.5 text-[11px] text-slate-400">
                <label className="block">
                  Video Audio Volume: {videoVolume}%
                  <input
                    id="editor-video-volume"
                    name="videoVolume"
                    type="range"
                    min={0}
                    max={100}
                    value={videoVolume}
                    onChange={(e) => setVideoVolume(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </label>
                {bgMusicUrl && (
                  <label className="block">
                    Music ({bgMusicName.slice(0, 18)}): {bgMusicVolume}%
                    <input
                      id="editor-bg-music-volume"
                      name="bgMusicVolume"
                      type="range"
                      min={0}
                      max={100}
                      value={bgMusicVolume}
                      onChange={(e) => setBgMusicVolume(Number(e.target.value))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Color Filters */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2 text-[11px] text-slate-400">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  Filters & Color
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setVideoBrightness(100);
                    setVideoContrast(100);
                    setVideoSaturate(100);
                    setVideoBlur(0);
                    setVideoGrayscale(0);
                  }}
                  className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <label className="block">
                Brightness ({videoBrightness}%)
                <input type="range" id="vid-bright" name="vidBright" min={40} max={180} value={videoBrightness} onChange={(e) => setVideoBrightness(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Contrast ({videoContrast}%)
                <input type="range" id="vid-contrast" name="vidContrast" min={40} max={200} value={videoContrast} onChange={(e) => setVideoContrast(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Saturation ({videoSaturate}%)
                <input type="range" id="vid-sat" name="vidSat" min={0} max={220} value={videoSaturate} onChange={(e) => setVideoSaturate(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Blur ({videoBlur}px)
                <input type="range" id="vid-blur" name="vidBlur" min={0} max={16} value={videoBlur} onChange={(e) => setVideoBlur(Number(e.target.value))} className="w-full accent-indigo-400 cursor-pointer" />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 2: AUDIO TRIMMER, WAVEFORM EDITOR & MERGER                   */}
      {/* ================================================================= */}
      {mode === 'audio' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-5 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Music className="w-4 h-4 text-cyan-400" />
                  <span>{audioName}</span>
                  {audioBuffer && (
                    <span className="text-[11px] font-mono text-cyan-300 bg-cyan-950/70 px-2 py-0.5 rounded-full border border-cyan-500/40">
                      {formatTimeMMSS(audioBuffer.duration)} • {audioBuffer.sampleRate} Hz
                    </span>
                  )}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Click anywhere on the waveform to move the selection start or end handle.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Upload Audio</span>
                  <input
                    id="editor-audio-upload"
                    name="audioUpload"
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </label>
                <label className="px-3 py-2 rounded-xl bg-indigo-600/90 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  <span>Append Clip</span>
                  <input
                    id="editor-audio-append-upload"
                    name="audioAppendUpload"
                    type="file"
                    accept="audio/*"
                    onChange={handleAppendAudioUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleExportAudioWav}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export WAV</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-800 bg-[#070b14] p-2">
              <canvas
                ref={waveformCanvasRef}
                width={960}
                height={180}
                onClick={handleWaveformClick}
                className="w-full h-44 cursor-crosshair rounded-xl"
              />
            </div>

            {/* Range Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
              <label>
                Selection Start: <strong className="font-mono text-cyan-300">{formatTimeMMSS(audioSelStart)}</strong>
                <input
                  id="editor-audio-sel-start"
                  name="audioSelStart"
                  type="range"
                  min={0}
                  max={Math.max(0.1, audioSelEnd - 0.1)}
                  step={0.05}
                  value={audioSelStart}
                  onChange={(e) => setAudioSelStart(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer mt-1"
                />
              </label>
              <label>
                Selection End: <strong className="font-mono text-purple-300">{formatTimeMMSS(audioSelEnd)}</strong>
                <input
                  id="editor-audio-sel-end"
                  name="audioSelEnd"
                  type="range"
                  min={audioSelStart + 0.1}
                  max={Math.max(0.2, audioBuffer?.duration || 10)}
                  step={0.05}
                  value={audioSelEnd}
                  onChange={(e) => setAudioSelEnd(Number(e.target.value))}
                  className="w-full accent-purple-400 cursor-pointer mt-1"
                />
              </label>
            </div>

            {/* Transport & Edit Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => (audioPlaying ? stopAudioPlayback() : playAudioRange(audioSelStart, audioSelEnd))}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                {audioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{audioPlaying ? 'Pause' : 'Play Selection'}</span>
              </button>
              <button
                type="button"
                onClick={stopAudioPlayback}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" /> Stop
              </button>
              <button
                type="button"
                onClick={handleAudioTrimKeep}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" /> Trim (Keep Selected)
              </button>
              <button
                type="button"
                onClick={handleAudioDeleteSelection}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Selected Part
              </button>
              <button
                type="button"
                onClick={handleAudioSilenceSelection}
                className="px-3.5 py-2 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" /> Silence
              </button>
              <button
                type="button"
                onClick={handleAudioReverse}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Reverse
              </button>
              <button
                type="button"
                onClick={handleAudioUndo}
                disabled={audioHistory.length === 0}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleAudioRedo}
                disabled={audioRedoStack.length === 0}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-40 cursor-pointer"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Audio Effects Panel */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
            <label>
              <span className="flex items-center gap-1 mb-1">
                <Volume2 className="w-3.5 h-3.5 text-cyan-400" /> Volume Gain: {audioGainPct}%
              </span>
              <input id="audio-gain" name="audioGain" type="range" min={10} max={200} value={audioGainPct} onChange={(e) => setAudioGainPct(Number(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
            </label>
            <label>
              <span className="block mb-1">Fade In: {audioFadeIn.toFixed(1)}s</span>
              <input id="audio-fade-in" name="audioFadeIn" type="range" min={0} max={5} step={0.1} value={audioFadeIn} onChange={(e) => setAudioFadeIn(Number(e.target.value))} className="w-full accent-emerald-400 cursor-pointer" />
            </label>
            <label>
              <span className="block mb-1">Fade Out: {audioFadeOut.toFixed(1)}s</span>
              <input id="audio-fade-out" name="audioFadeOut" type="range" min={0} max={5} step={0.1} value={audioFadeOut} onChange={(e) => setAudioFadeOut(Number(e.target.value))} className="w-full accent-purple-400 cursor-pointer" />
            </label>
            <label>
              <span className="block mb-1">Playback Speed: {audioSpeed}x</span>
              <input id="audio-speed" name="audioSpeed" type="range" min={0.5} max={2} step={0.1} value={audioSpeed} onChange={(e) => setAudioSpeed(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
            </label>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODE 3: IMAGE CROPPER, ROTATE, FILTERS & OVERLAYS                 */}
      {/* ================================================================= */}
      {mode === 'image' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Interactive Crop Stage */}
          <div className="lg:col-span-8 rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-300 truncate">
                <ImageIcon className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-bold text-white truncate max-w-[240px]">{imgName}</span>
                <span className="font-mono text-[11px] text-cyan-300">
                  {outCropPxW} × {outCropPxH} px
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Upload Image</span>
                  <input
                    id="editor-image-upload"
                    name="imageUpload"
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleCopyImageToClipboard}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedImg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedImg ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCroppedImage}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>
            </div>

            <div className="p-4 flex items-center justify-center bg-black min-h-[360px] select-none">
              <div
                ref={imgStageRef}
                onPointerMove={handleCropPointerMove}
                onPointerUp={endCropDrag}
                onPointerCancel={endCropDrag}
                className="relative inline-block max-w-full overflow-hidden rounded-xl"
              >
                <img
                  src={imgSrc}
                  alt="Crop preview"
                  crossOrigin="anonymous"
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setImgNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
                  }}
                  style={{
                    transform: `rotate(${imgRotation}deg) scaleX(${imgFlipH ? -1 : 1}) scaleY(${imgFlipV ? -1 : 1})`,
                    filter: `brightness(${imgBrightness}%) contrast(${imgContrast}%) saturate(${imgSaturate}%) grayscale(${imgGrayscale}%) sepia(${imgSepia}%) blur(${imgBlur}px)`,
                  }}
                  className="max-h-[460px] w-auto block transition-transform"
                />

                {/* Dimmed outside crop mask + draggable crop box */}
                <div
                  onPointerDown={(e) => startCropDrag(e, 'move')}
                  style={{
                    left: `${imgCrop.x * 100}%`,
                    top: `${imgCrop.y * 100}%`,
                    width: `${imgCrop.w * 100}%`,
                    height: `${imgCrop.h * 100}%`,
                    boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.6)',
                  }}
                  className="absolute border-2 border-cyan-400 cursor-move"
                >
                  {/* Rule-of-thirds grid lines */}
                  <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/20" />
                    ))}
                  </div>
                  {/* Corner resize handles */}
                  {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
                    <div
                      key={corner}
                      onPointerDown={(e) => startCropDrag(e, corner)}
                      className={`absolute w-4 h-4 bg-cyan-400 border-2 border-slate-950 rounded-sm ${
                        corner === 'nw'
                          ? '-top-2 -left-2 cursor-nwse-resize'
                          : corner === 'ne'
                          ? '-top-2 -right-2 cursor-nesw-resize'
                          : corner === 'sw'
                          ? '-bottom-2 -left-2 cursor-nesw-resize'
                          : '-bottom-2 -right-2 cursor-nwse-resize'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Aspect, Rotate, Filters, Overlay & Export Format */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Crop className="w-4 h-4 text-cyan-400" />
                Aspect Ratio & Transform
              </h3>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECT_RATIOS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => applyAspectPresetToCrop(a.id)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      imgAspect === a.id
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setImgRotation((r) => r - 90)} className="flex-1 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" /> -90°
                </button>
                <button type="button" onClick={() => setImgRotation((r) => r + 90)} className="flex-1 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
                  <RotateCw className="w-3.5 h-3.5" /> +90°
                </button>
                <button type="button" onClick={() => setImgFlipH((f) => !f)} className={`flex-1 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${imgFlipH ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  <FlipHorizontal className="w-3.5 h-3.5" /> H
                </button>
                <button type="button" onClick={() => setImgFlipV((f) => !f)} className={`flex-1 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${imgFlipV ? 'bg-indigo-600 text-white border-indigo-400' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  <FlipVertical className="w-3.5 h-3.5" /> V
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5 text-[11px] text-slate-400">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-amber-400" />
                Filters & Adjustments
              </div>
              <div className="flex flex-wrap gap-1.5">
                {FILTER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setImgBrightness(p.brightness);
                      setImgContrast(p.contrast);
                      setImgSaturate(p.saturate);
                      setImgGrayscale(p.grayscale);
                      setImgSepia(p.sepia);
                      setImgBlur(p.blur);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-200 font-bold cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <label className="block">
                Brightness ({imgBrightness}%)
                <input id="img-bright" name="imgBright" type="range" min={40} max={180} value={imgBrightness} onChange={(e) => setImgBrightness(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Contrast ({imgContrast}%)
                <input id="img-contrast" name="imgContrast" type="range" min={40} max={200} value={imgContrast} onChange={(e) => setImgContrast(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Saturation ({imgSaturate}%)
                <input id="img-sat" name="imgSat" type="range" min={0} max={220} value={imgSaturate} onChange={(e) => setImgSaturate(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
              </label>
              <label className="block">
                Blur ({imgBlur}px)
                <input id="img-blur" name="imgBlur" type="range" min={0} max={14} value={imgBlur} onChange={(e) => setImgBlur(Number(e.target.value))} className="w-full accent-indigo-400 cursor-pointer" />
              </label>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-white">
                <span className="flex items-center gap-1.5">
                  <Type className="w-4 h-4 text-pink-400" />
                  Add Text & Watermark
                </span>
                <button
                  type="button"
                  onClick={() => setImgTextOverlay((p) => ({ ...p, enabled: !p.enabled }))}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                    imgTextOverlay.enabled ? 'bg-pink-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {imgTextOverlay.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <input
                id="editor-img-text"
                name="imgOverlayText"
                type="text"
                value={imgTextOverlay.text}
                onChange={(e) => setImgTextOverlay((p) => ({ ...p, text: e.target.value, enabled: true }))}
                placeholder="Caption / watermark text..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
              <div className="flex items-center gap-2">
                <label className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-950 border border-slate-700 hover:border-cyan-500 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{imgWatermark.url ? 'Change Logo' : 'Add Logo'}</span>
                  <input
                    id="editor-img-wm-upload"
                    name="imgWatermarkUpload"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setImgWatermark((p) => ({ ...p, url: URL.createObjectURL(f) }));
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
                <select
                  id="editor-img-format"
                  name="imgFormat"
                  value={imgFormat}
                  onChange={(e) => setImgFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white font-bold"
                >
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </div>
              {imgFormat !== 'image/png' && (
                <label className="block text-[11px] text-slate-400">
                  Quality: {imgQuality}%
                  <input id="img-quality" name="imgQuality" type="range" min={30} max={100} value={imgQuality} onChange={(e) => setImgQuality(Number(e.target.value))} className="w-full accent-emerald-400 cursor-pointer" />
                </label>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
