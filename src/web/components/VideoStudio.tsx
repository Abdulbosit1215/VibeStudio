import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  MapPin,
  MousePointer,
  Music,
  Pause,
  Play,
  Plus,
  Save,
  Scissors,
  Send,
  SkipBack,
  Square,
  Terminal,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
  Undo2,
  Redo2,
} from 'lucide-react';
import type {
  ActiveClipSnapshot,
  AnnotationMark,
  MediaAsset,
  ProjectInfo,
  TimelineClip,
  TimelineProject,
  TimelineTrack,
  TrackKind,
} from '../../shared/types';
import {
  compositeMarksOnDataUrl,
  fetchFfmpegCommand,
  formatTimecode,
  uploadMediaFile,
} from '../lib/api';
import { AnnotationOverlay, type AnnotationTool } from './AnnotationOverlay';
import { ColorPickerTrigger } from './ColorPickerPopover';

interface VideoStudioProps {
  project: ProjectInfo;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  timeline: TimelineProject;
  onChangeTimeline: (next: TimelineProject, diffNote?: string) => void;
  onSyncTimeline: () => Promise<void>;
  timelineDiffs: string[];
  seekTargetSec?: number | null;
  onClearSeek?: () => void;
  onMediaUploaded: (asset: MediaAsset) => void;
  onOpenShowAgent: (draft: {
    workspace: 'video';
    title: string;
    videoContext: {
      timecodeSec: number;
      formattedTimecode: string;
      frameNumber: number;
      fps: number;
      activeClips: ActiveClipSnapshot[];
      selectedClipId?: string;
    };
    marks: AnnotationMark[];
    timelineDiffSummary: string[];
    screenshotDataUrl?: string;
  }) => void;
  onToast: (msg: string) => void;
}

type TimelineTool = 'select' | 'razor';

/** Track names look like "V1 · Video"; show the code and the label separately. */
const TRACK_PREFIX = /^([A-Z]\d+)\s*[·:-]\s*/;
function trackCode(name: string): string {
  const m = TRACK_PREFIX.exec(name);
  return m ? m[1] : '';
}
function trackLabel(name: string): string {
  return name.replace(TRACK_PREFIX, '');
}
/** Short ruler label: 0:00, 0:02, 1:04 */
function rulerLabel(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const VideoStudio: React.FC<VideoStudioProps> = ({
  project,
  timeline,
  onChangeTimeline,
  onSyncTimeline,
  timelineDiffs,
  seekTargetSec,
  onClearSeek,
  onMediaUploaded,
  onOpenShowAgent,
  onToast,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElementsRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const imageElementsRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioElementsRef = useRef<Map<string, { el: HTMLAudioElement; gain: GainNode; panner: StereoPannerNode }>>(
    new Map(),
  );
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const playheadRef = useRef<number>(0);

  const [playhead, setPlayhead] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);
  const [pxPerSec, setPxPerSec] = useState<number>(36);
  const [tool, setTool] = useState<TimelineTool>('select');
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    timeline.clips[0]?.id || null,
  );
  const [binFilter, setBinFilter] = useState<'all' | 'video' | 'image' | 'audio' | 'composition'>('all');
  const [inspectorTab, setInspectorTab] = useState<'clip' | 'mixer'>('clip');
  const [annotationTool, setAnnotationTool] = useState<AnnotationTool>('off');
  const [marks, setMarks] = useState<AnnotationMark[]>([]);
  const [vuLevel, setVuLevel] = useState<number>(0);
  const [waveforms, setWaveforms] = useState<Record<string, number[]>>({});
  const [ffmpegModalCmd, setFfmpegModalCmd] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Drag state for timeline clips
  const dragRef = useRef<{
    mode: 'move' | 'trim-left' | 'trim-right';
    clipId: string;
    startX: number;
    origStart: number;
    origDuration: number;
    origMediaStart: number;
  } | null>(null);

  useEffect(() => {
    playheadRef.current = playhead;
  }, [playhead]);

  useEffect(() => {
    if (typeof seekTargetSec === 'number') {
      setPlayhead(Math.max(0, seekTargetSec));
      onClearSeek?.();
    }
  }, [seekTargetSec, onClearSeek]);

  const selectedClip = useMemo(
    () => timeline.clips.find((c) => c.id === selectedClipId) || null,
    [timeline.clips, selectedClipId],
  );

  const trackMap = useMemo(
    () => new Map(timeline.tracks.map((t) => [t.id, t])),
    [timeline.tracks],
  );

  const sortedTracks = useMemo(
    () => [...timeline.tracks].sort((a, b) => a.order - b.order),
    [timeline.tracks],
  );

  const audioTracks = useMemo(
    () => sortedTracks.filter((t) => t.kind === 'audio'),
    [sortedTracks],
  );

  const filteredMedia = useMemo(() => {
    if (binFilter === 'all') return project.mediaFiles;
    return project.mediaFiles.filter((m) => m.kind === binFilter);
  }, [project.mediaFiles, binFilter]);

  // Decode lightweight audio waveforms for audio clips
  useEffect(() => {
    const audioClips = timeline.clips.filter((c) => c.kind === 'audio' && c.url);
    const urls = Array.from(new Set(audioClips.map((c) => c.url!))).filter((u) => !waveforms[u]);
    if (urls.length === 0) return;

    let cancelled = false;
    (async () => {
      const ctx = new AudioContext();
      for (const url of urls.slice(0, 8)) {
        if (cancelled) break;
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(buf);
          const channel = decoded.getChannelData(0);
          const buckets = 48;
          const step = Math.max(1, Math.floor(channel.length / buckets));
          const peaks: number[] = [];
          for (let i = 0; i < buckets; i++) {
            let max = 0;
            const start = i * step;
            for (let j = 0; j < step && start + j < channel.length; j += 16) {
              const v = Math.abs(channel[start + j]);
              if (v > max) max = v;
            }
            peaks.push(Math.min(1, max));
          }
          if (!cancelled) {
            setWaveforms((prev) => ({ ...prev, [url]: peaks }));
          }
        } catch {
          // ignore un-decodable formats
        }
      }
      ctx.close().catch(() => {});
    })();

    return () => {
      cancelled = true;
    };
  }, [timeline.clips, waveforms]);

  // Ensure hidden HTMLVideoElement / HTMLImageElement caches exist for visual clips
  const getVideoEl = useCallback((url: string): HTMLVideoElement => {
    let el = videoElementsRef.current.get(url);
    if (!el) {
      el = document.createElement('video');
      el.src = url;
      el.crossOrigin = 'anonymous';
      el.muted = true;
      el.playsInline = true;
      el.preload = 'auto';
      videoElementsRef.current.set(url, el);
    }
    return el;
  }, []);

  const getImageEl = useCallback((url: string): HTMLImageElement => {
    let el = imageElementsRef.current.get(url);
    if (!el) {
      el = new Image();
      el.crossOrigin = 'anonymous';
      el.src = url;
      imageElementsRef.current.set(url, el);
    }
    return el;
  }, []);

  const ensureAudioEngine = useCallback(() => {
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return { ctx: audioCtxRef.current, analyser: analyserRef.current! };
  }, []);

  // Sync audio playback with playhead & multi-channel track mixer
  const syncAudioAt = useCallback(
    (timeSec: number, isPlaying: boolean) => {
      const anySolo = timeline.tracks.some((t) => t.kind === 'audio' && t.solo);
      const activeAudioIds = new Set<string>();

      for (const clip of timeline.clips) {
        if (clip.kind !== 'audio' || !clip.url) continue;
        const track = trackMap.get(clip.trackId);
        const inside = timeSec >= clip.start && timeSec < clip.start + clip.duration;
        const audible =
          isPlaying &&
          inside &&
          !(track?.muted) &&
          (!anySolo || Boolean(track?.solo));

        const existing = audioElementsRef.current.get(clip.id);
        if (!audible) {
          if (existing && !existing.el.paused) {
            existing.el.pause();
          }
          continue;
        }

        activeAudioIds.add(clip.id);
        const { ctx, analyser } = ensureAudioEngine();
        let node = existing;
        if (!node) {
          const el = new Audio(clip.url);
          el.crossOrigin = 'anonymous';
          el.preload = 'auto';
          const srcNode = ctx.createMediaElementSource(el);
          const gain = ctx.createGain();
          const panner = ctx.createStereoPanner();
          srcNode.connect(gain);
          gain.connect(panner);
          panner.connect(analyser);
          node = { el, gain, panner };
          audioElementsRef.current.set(clip.id, node);
        }

        // Compute effective gain with track dB + fade-in + fade-out
        const localT = timeSec - clip.start;
        let fadeMult = 1;
        if (clip.fadeIn > 0 && localT < clip.fadeIn) {
          fadeMult = Math.max(0, localT / clip.fadeIn);
        }
        const rem = clip.duration - localT;
        if (clip.fadeOut > 0 && rem < clip.fadeOut) {
          fadeMult = Math.min(fadeMult, Math.max(0, rem / clip.fadeOut));
        }
        const dbGain = track ? Math.pow(10, track.volumeDb / 20) : 1;
        node.gain.gain.value = Math.max(0, Math.min(4, clip.volume * dbGain * fadeMult));
        node.panner.pan.value =
          track?.channelMode === 'left'
            ? -1
            : track?.channelMode === 'right'
              ? 1
              : track?.channelMode === 'mono'
                ? 0
                : track?.pan ?? 0;

        const targetMediaTime = clip.mediaStart + localT * (clip.rate || 1);
        if (Math.abs(node.el.currentTime - targetMediaTime) > 0.28) {
          try {
            node.el.currentTime = Math.max(0, targetMediaTime);
          } catch {}
        }
        node.el.playbackRate = Math.max(0.25, Math.min(4, clip.rate || 1));
        if (node.el.paused) {
          node.el.play().catch(() => {});
        }
      }

      // Pause any removed/inactive audio clips
      for (const [id, entry] of audioElementsRef.current.entries()) {
        if (!activeAudioIds.has(id) && !entry.el.paused) {
          entry.el.pause();
        }
      }
    },
    [ensureAudioEngine, timeline.clips, timeline.tracks, trackMap],
  );

  // Render composite video/image/text frame at given playhead time
  const renderFrame = useCallback(
    (timeSec: number, isPlaying: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, W, H);

      // Visual tracks ordered bottom-to-top (higher order = lower layer, V2 draws above V1)
      const visualTracks = sortedTracks
        .filter((t) => t.kind !== 'audio' && t.visible)
        .reverse();

      let drewAnything = false;

      for (const track of visualTracks) {
        const activeClips = timeline.clips.filter(
          (c) =>
            c.trackId === track.id &&
            timeSec >= c.start &&
            timeSec < c.start + c.duration,
        );

        for (const clip of activeClips) {
          const localT = timeSec - clip.start;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, clip.opacity ?? 1));
          ctx.globalCompositeOperation =
            clip.blendMode === 'screen'
              ? 'screen'
              : clip.blendMode === 'multiply'
                ? 'multiply'
                : clip.blendMode === 'overlay'
                  ? 'overlay'
                  : 'source-over';

          const scale = clip.scale || 1;
          const drawW = W * scale;
          const drawH = H * scale;
          const drawX = (W - drawW) / 2 + (clip.offsetX || 0);
          const drawY = (H - drawH) / 2 + (clip.offsetY || 0);

          if (clip.kind === 'video' && clip.url) {
            const vid = getVideoEl(clip.url);
            const targetTime = clip.mediaStart + localT * (clip.rate || 1);
            vid.playbackRate = Math.max(0.25, Math.min(4, clip.rate || 1));
            if (isPlaying) {
              if (Math.abs(vid.currentTime - targetTime) > 0.35) {
                try { vid.currentTime = Math.max(0, targetTime); } catch {}
              }
              if (vid.paused && vid.readyState >= 2) {
                vid.play().catch(() => {});
              }
            } else {
              if (!vid.paused) vid.pause();
              if (Math.abs(vid.currentTime - targetTime) > 0.04 && vid.readyState >= 1) {
                try { vid.currentTime = Math.max(0, targetTime); } catch {}
              }
            }
            if (vid.readyState >= 2) {
              // Aspect-fit draw inside drawW x drawH
              const vw = vid.videoWidth || W;
              const vh = vid.videoHeight || H;
              const ratio = Math.min(drawW / vw, drawH / vh);
              const fw = vw * ratio;
              const fh = vh * ratio;
              ctx.drawImage(vid, drawX + (drawW - fw) / 2, drawY + (drawH - fh) / 2, fw, fh);
              drewAnything = true;
            }
          } else if (clip.kind === 'image' && clip.url) {
            const img = getImageEl(clip.url);
            if (img.complete && img.naturalWidth > 0) {
              const ratio = Math.min(drawW / img.naturalWidth, drawH / img.naturalHeight);
              const fw = img.naturalWidth * ratio;
              const fh = img.naturalHeight * ratio;
              ctx.drawImage(img, drawX + (drawW - fw) / 2, drawY + (drawH - fh) / 2, fw, fh);
              drewAnything = true;
            }
          } else if (clip.kind === 'text' || clip.kind === 'composition') {
            const text = clip.text || clip.name;
            const style = clip.textStyle;
            const fontSize = Math.round((style?.fontSize || (clip.kind === 'composition' ? 24 : 52)) * scale);
            ctx.font = `${style?.fontWeight || '700'} ${fontSize}px ${style?.fontFamily || 'Inter, system-ui, sans-serif'}`;
            ctx.textAlign = style?.align || 'center';
            ctx.textBaseline = 'middle';
            const tx =
              style?.align === 'left'
                ? 80 + (clip.offsetX || 0)
                : style?.align === 'right'
                  ? W - 80 + (clip.offsetX || 0)
                  : W / 2 + (clip.offsetX || 0);
            const ty =
              clip.kind === 'composition'
                ? H - 56 + (clip.offsetY || 0)
                : H / 2 + (clip.offsetY || 0);

            if (clip.kind === 'composition') {
              // Subtle lower-third badge showing active HyperFrames scene composition
              const m = ctx.measureText(text);
              ctx.fillStyle = 'rgba(10, 12, 18, 0.72)';
              ctx.fillRect(tx - m.width / 2 - 18, ty - 22, m.width + 36, 44);
              ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(tx - m.width / 2 - 18, ty - 22, m.width + 36, 44);
              ctx.fillStyle = '#fde68a';
              ctx.fillText(text, tx, ty);
            } else {
              if (style?.backgroundColor) {
                const m = ctx.measureText(text);
                ctx.fillStyle = style.backgroundColor;
                ctx.fillRect(tx - m.width / 2 - 20, ty - fontSize * 0.7, m.width + 40, fontSize * 1.4);
              }
              ctx.shadowColor = 'rgba(0,0,0,0.7)';
              ctx.shadowBlur = 12;
              ctx.fillStyle = style?.color || '#ffffff';
              ctx.fillText(text, tx, ty);
            }
            drewAnything = true;
          }
          ctx.restore();
        }
      }

      if (!drewAnything) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 22px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (timeline.clips.length) ctx.fillText('No visual clip at this time', W / 2, H / 2);
      }

      ctx.restore();
    },
    [getImageEl, getVideoEl, sortedTracks, timeline.clips],
  );

  // Playback animation loop
  useEffect(() => {
    if (!playing) {
      // Pause all cached video & audio elements
      for (const vid of videoElementsRef.current.values()) {
        if (!vid.paused) vid.pause();
      }
      syncAudioAt(playheadRef.current, false);
      renderFrame(playheadRef.current, false);
      setVuLevel(0);
      return;
    }

    let raf = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      let next = playheadRef.current + dt;
      if (next >= timeline.duration) {
        next = 0;
      }
      playheadRef.current = next;
      setPlayhead(next);
      renderFrame(next, true);
      syncAudioAt(next, true);

      if (analyserRef.current) {
        const data = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs(data[i] - 128) / 128;
          if (v > peak) peak = v;
        }
        setVuLevel(Math.min(100, Math.round(peak * 180)));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, renderFrame, syncAudioAt, timeline.duration]);

  // Re-render frame whenever playhead or timeline changes while paused
  useEffect(() => {
    if (!playing) {
      renderFrame(playhead, false);
      // Also re-render shortly after seeked media loads
      const timer = setTimeout(() => renderFrame(playhead, false), 140);
      return () => clearTimeout(timer);
    }
  }, [playhead, playing, renderFrame, timeline]);

  // Keyboard shortcuts (Space play/pause, V select, C razor, Left/Right step frame, Delete)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      // Leave Ctrl/Cmd combos (copy, paste, undo…) alone — "C" must not switch to the razor on Ctrl+C.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'v' || e.key === 'V') {
        setTool('select');
      } else if (e.key === 'c' || e.key === 'C') {
        setTool('razor');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setPlayhead((p) => Math.max(0, p - 1 / timeline.fps));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setPlayhead((p) => Math.min(timeline.duration, p + 1 / timeline.fps));
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        deleteClip(selectedClipId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedClipId, timeline.duration, timeline.fps]);

  const updateClip = (clipId: string, patch: Partial<TimelineClip>, diffNote?: string) => {
    const clips = timeline.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c));
    const maxEnd = clips.reduce((acc, c) => Math.max(acc, c.start + c.duration), timeline.duration);
    onChangeTimeline({ ...timeline, clips, duration: Math.max(timeline.duration, maxEnd), dirty: true }, diffNote);
  };

  const updateTrack = (trackId: string, patch: Partial<TimelineTrack>, diffNote?: string) => {
    const tracks = timeline.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t));
    onChangeTimeline({ ...timeline, tracks, dirty: true }, diffNote);
  };

  const deleteClip = (clipId: string) => {
    const target = timeline.clips.find((c) => c.id === clipId);
    if (!target) return;
    const clips = timeline.clips.filter((c) => c.id !== clipId);
    if (selectedClipId === clipId) setSelectedClipId(null);
    onChangeTimeline(
      { ...timeline, clips, dirty: true },
      `Deleted clip "${target.name}" (${target.start.toFixed(2)}s)`,
    );
  };

  const splitClipAt = (clipId: string, splitTime: number) => {
    const target = timeline.clips.find((c) => c.id === clipId);
    if (!target) return;
    const rel = splitTime - target.start;
    if (rel <= 0.15 || rel >= target.duration - 0.15) {
      onToast('Move the split point inside the clip to split it.');
      return;
    }

    const first: TimelineClip = {
      ...target,
      duration: Number(rel.toFixed(3)),
    };
    const second: TimelineClip = {
      ...target,
      id: `${target.id}_p2_${Date.now().toString(36).slice(-3)}`,
      name: `${target.name} (Part 2)`,
      start: Number(splitTime.toFixed(3)),
      duration: Number((target.duration - rel).toFixed(3)),
      mediaStart: Number((target.mediaStart + rel * (target.rate || 1)).toFixed(3)),
    };

    const clips = timeline.clips.flatMap((c) => (c.id === clipId ? [first, second] : [c]));
    setSelectedClipId(second.id);
    onChangeTimeline(
      { ...timeline, clips, dirty: true },
      `Split clip "${target.name}" at ${splitTime.toFixed(2)}s`,
    );
  };

  const addAssetToTimeline = (asset: MediaAsset) => {
    const targetTrack =
      asset.kind === 'audio'
        ? timeline.tracks.find((t) => t.kind === 'audio')
        : asset.kind === 'image'
          ? timeline.tracks.find((t) => t.kind === 'graphics') ||
            timeline.tracks.find((t) => t.kind === 'video')
          : timeline.tracks.find((t) => t.kind === 'video');

    if (!targetTrack) return;
    const newClip: TimelineClip = {
      id: `clip_${Date.now().toString(36)}`,
      trackId: targetTrack.id,
      name: asset.name,
      kind: asset.kind,
      src: asset.relativePath,
      url: asset.url,
      start: Number(playhead.toFixed(3)),
      duration: asset.kind === 'image' ? 4 : 6,
      mediaStart: 0,
      rate: 1,
      volume: 1,
      fadeIn: asset.kind === 'audio' ? 0.1 : 0,
      fadeOut: asset.kind === 'audio' ? 0.2 : 0,
      opacity: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      blendMode: 'normal',
    };
    setSelectedClipId(newClip.id);
    onChangeTimeline(
      {
        ...timeline,
        clips: [...timeline.clips, newClip],
        duration: Math.max(timeline.duration, newClip.start + newClip.duration + 2),
        dirty: true,
      },
      `Added ${asset.kind} "${asset.name}" to ${targetTrack.name} at ${newClip.start.toFixed(2)}s`,
    );
    onToast(`Added ${asset.name} to ${targetTrack.name}`);
  };

  const addTextOverlayClip = () => {
    const track =
      timeline.tracks.find((t) => t.kind === 'text') ||
      timeline.tracks.find((t) => t.kind === 'graphics') ||
      timeline.tracks[0];
    if (!track) return;
    const newClip: TimelineClip = {
      id: `txt_${Date.now().toString(36)}`,
      trackId: track.id,
      name: 'Title Overlay',
      kind: 'text',
      start: Number(playhead.toFixed(3)),
      duration: 4,
      mediaStart: 0,
      rate: 1,
      volume: 1,
      fadeIn: 0,
      fadeOut: 0,
      opacity: 1,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      blendMode: 'normal',
      text: 'New Headline Layer',
      textStyle: {
        fontFamily: 'Space Grotesk, sans-serif',
        fontSize: 56,
        fontWeight: '700',
        color: '#ffffff',
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        align: 'center',
      },
    };
    setSelectedClipId(newClip.id);
    onChangeTimeline(
      { ...timeline, clips: [...timeline.clips, newClip], dirty: true },
      `Added Text layer "${newClip.text}" at ${newClip.start.toFixed(2)}s`,
    );
  };

  const addNewTrack = (kind: TrackKind) => {
    const count = timeline.tracks.filter((t) => t.kind === kind).length + 1;
    const prefix = kind === 'audio' ? 'A' : kind === 'text' ? 'T' : 'V';
    const colors: Record<TrackKind, string> = {
      video: '#3b82f6',
      graphics: '#a855f7',
      text: '#f59e0b',
      audio: '#10b981',
    };
    const nextTrack: TimelineTrack = {
      id: `track-${kind}-${Date.now().toString(36)}`,
      name: `${prefix}${count} · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`,
      kind,
      order: timeline.tracks.length,
      muted: false,
      solo: false,
      locked: false,
      visible: true,
      volumeDb: 0,
      pan: 0,
      channelMode: 'stereo',
      color: colors[kind],
    };
    onChangeTimeline(
      { ...timeline, tracks: [...timeline.tracks, nextTrack], dirty: true },
      `Added track ${nextTrack.name}`,
    );
  };

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const asset = await uploadMediaFile(file);
      onMediaUploaded(asset);
      addAssetToTimeline(asset);
    } catch (err) {
      onToast(`Upload failed: ${String(err)}`);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // Global pointer handlers for smooth clip drag & trim
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dxSec = (e.clientX - d.startX) / pxPerSec;
      const clip = timeline.clips.find((c) => c.id === d.clipId);
      if (!clip) return;

      const snapPoints = snapEnabled
        ? [
            0,
            playheadRef.current,
            ...timeline.clips
              .filter((c) => c.id !== d.clipId)
              .flatMap((c) => [c.start, c.start + c.duration]),
          ]
        : [];
      const snapVal = (v: number) => {
        if (!snapEnabled) return v;
        const threshold = 10 / pxPerSec;
        for (const sp of snapPoints) {
          if (Math.abs(v - sp) < threshold) return sp;
        }
        return v;
      };

      if (d.mode === 'move') {
        const nextStart = Math.max(0, snapVal(d.origStart + dxSec));
        updateClip(d.clipId, { start: Number(nextStart.toFixed(3)) });
      } else if (d.mode === 'trim-right') {
        const rawEnd = d.origStart + d.origDuration + dxSec;
        const snappedEnd = snapVal(rawEnd);
        const nextDur = Math.max(0.25, snappedEnd - d.origStart);
        updateClip(d.clipId, { duration: Number(nextDur.toFixed(3)) });
      } else if (d.mode === 'trim-left') {
        const maxShift = d.origDuration - 0.25;
        const shift = Math.min(maxShift, Math.max(-d.origStart, dxSec));
        const nextStart = Math.max(0, d.origStart + shift);
        const appliedShift = nextStart - d.origStart;
        updateClip(d.clipId, {
          start: Number(nextStart.toFixed(3)),
          duration: Number((d.origDuration - appliedShift).toFixed(3)),
          mediaStart: Number(Math.max(0, d.origMediaStart + appliedShift * (clip.rate || 1)).toFixed(3)),
        });
      }
    };

    const onUp = () => {
      if (dragRef.current) {
        const finished = dragRef.current;
        const clip = timeline.clips.find((c) => c.id === finished.clipId);
        dragRef.current = null;
        if (clip && (clip.start !== finished.origStart || clip.duration !== finished.origDuration)) {
          onChangeTimeline(
            { ...timeline, dirty: true },
            `Adjusted "${clip.name}" -> ${clip.start.toFixed(2)}s (${clip.duration.toFixed(2)}s)`,
          );
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pxPerSec, snapEnabled, timeline]);

  const handleShowFrameToAgent = async () => {
    setPlaying(false);
    renderFrame(playhead, false);
    let screenshotDataUrl: string | undefined;
    try {
      const raw = canvasRef.current?.toDataURL('image/png');
      if (raw) {
        screenshotDataUrl = await compositeMarksOnDataUrl(raw, marks);
      }
    } catch {}

    const activeClips: ActiveClipSnapshot[] = timeline.clips
      .filter((c) => playhead >= c.start && playhead <= c.start + c.duration)
      .map((c) => ({
        id: c.id,
        trackId: c.trackId,
        trackName: trackMap.get(c.trackId)?.name || c.trackId,
        name: c.name,
        kind: c.kind,
        src: c.src,
        start: c.start,
        duration: c.duration,
      }));

    const tc = formatTimecode(playhead, timeline.fps);
    const frameNumber = Math.round(playhead * timeline.fps);

    onOpenShowAgent({
      workspace: 'video',
      title: selectedClip
        ? `Video edit at ${tc} (${selectedClip.name})`
        : `Video frame issue at ${tc}`,
      videoContext: {
        timecodeSec: playhead,
        formattedTimecode: tc,
        frameNumber,
        fps: timeline.fps,
        activeClips,
        selectedClipId: selectedClip?.id,
      },
      marks,
      timelineDiffSummary: timelineDiffs,
      screenshotDataUrl,
    });
  };

  const timelineWidthPx = Math.max(900, Math.ceil((timeline.duration + 10) * pxPerSec));
  const rulerStepSec = pxPerSec >= 60 ? 1 : pxPerSec >= 28 ? 2 : 5;
  const rulerTicks: number[] = [];
  for (let t = 0; t <= timeline.duration + 10; t += rulerStepSec) {
    rulerTicks.push(t);
  }

  return (
    <div className="vs-nle-shell">
      {/* TOP HALF: Media Bin + Program Monitor + Clip/Audio Mixer Inspector */}
      <div className="vs-nle-top">
        {/* Media Bin */}
        <aside className="vs-nle-bin">
          <div className="vs-panel-header">
            <span>Media</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                className="vs-btn vs-btn-ghost vs-btn-sm"
                title="Add a text layer at the playhead"
                onClick={addTextOverlayClip}
              >
                <Type size={12} /> Text
              </button>
              <button
                className="vs-btn vs-btn-sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={12} /> {uploading ? 'Importing…' : 'Import'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,image/*,audio/*"
                style={{ display: 'none' }}
                onChange={handleUploadChange}
              />
            </div>
          </div>

          <div className="vs-bin-filter" role="tablist" aria-label="Filter media">
            {([
              ['all', 'All'],
              ['video', 'Video'],
              ['image', 'Images'],
              ['audio', 'Audio'],
              ['composition', 'Scenes'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={binFilter === k}
                className={binFilter === k ? 'active' : ''}
                onClick={() => setBinFilter(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="vs-panel-scroll" style={{ padding: 8 }}>
            {filteredMedia.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: 8 }}>
                Nothing here yet. Import video, images or audio to start.
              </div>
            ) : (
              filteredMedia.map((asset) => (
                <div key={asset.id} className="vs-media-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    {asset.kind === 'video' && <Film size={14} color="currentColor" />}
                    {asset.kind === 'image' && <ImageIcon size={14} color="currentColor" />}
                    {asset.kind === 'audio' && <Music size={14} color="currentColor" />}
                    {asset.kind === 'composition' && <Layers size={14} color="currentColor" />}
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={asset.relativePath}
                      >
                        {asset.name}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {(asset.sizeBytes / 1024).toFixed(0)} KB
                      </div>
                    </div>
                  </div>
                  <button
                    className="vs-btn vs-btn-ghost vs-btn-icon"
                    aria-label={`Add ${asset.name} to the timeline`}
                    title="Add to timeline at playhead"
                    onClick={() => addAssetToTimeline(asset)}
                  >
                    <Plus size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Program Monitor */}
        <section className="vs-nle-monitor">
          <div className="vs-subbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: 12 }}>Preview</span>
              <span className="vs-meta">
                {timeline.width}×{timeline.height}, {timeline.fps} fps
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div className="vs-segmented" title="Pause & mark what looks wrong on this video frame">
                <button
                  className={`vs-seg-btn ${annotationTool === 'pin' ? 'active' : ''}`}
                  onClick={() => {
                    setPlaying(false);
                    setAnnotationTool(annotationTool === 'pin' ? 'off' : 'pin');
                  }}
                >
                  <MapPin size={12} /> Pin
                </button>
                <button
                  className={`vs-seg-btn ${annotationTool === 'rect' ? 'active' : ''}`}
                  onClick={() => {
                    setPlaying(false);
                    setAnnotationTool(annotationTool === 'rect' ? 'off' : 'rect');
                  }}
                >
                  <Square size={12} /> Box
                </button>
                <button
                  className={`vs-seg-btn ${annotationTool === 'arrow' ? 'active' : ''}`}
                  onClick={() => {
                    setPlaying(false);
                    setAnnotationTool(annotationTool === 'arrow' ? 'off' : 'arrow');
                  }}
                >
                  <ArrowUpRight size={12} /> Arrow
                </button>
              </div>
              {marks.length > 0 && (
                <button className="vs-btn vs-btn-sm" onClick={() => setMarks([])}>
                  Clear ({marks.length})
                </button>
              )}
              <button className="vs-btn vs-btn-sm" onClick={handleShowFrameToAgent}>
                <Send size={12} /> Send frame to agent
              </button>
            </div>
          </div>

          <div className="vs-nle-canvas-wrap">
            <div className="vs-nle-stage">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                style={{ width: '100%', height: '100%', display: 'block' }}
              />
              <AnnotationOverlay
                tool={annotationTool}
                marks={marks}
                onChangeMarks={setMarks}
              />
              {timeline.clips.length === 0 && (
                <div className="vs-nle-empty">
                  <div className="vs-empty-icon">
                    <Film size={20} />
                  </div>
                  <h3>Start your first cut</h3>
                  <p>Import video, images, or audio, then add them to the timeline from Media.</p>
                  <div className="vs-empty-actions">
                    <button className="vs-btn vs-btn-primary vs-btn-sm" onClick={() => fileInputRef.current?.click()}>
                      <Upload size={13} /> Import media
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Transport Bar */}
          <div className="vs-nle-transport">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="vs-timecode">{formatTimecode(playhead, timeline.fps)}</span>
              <span className="vs-timecode-total">/ {formatTimecode(timeline.duration, timeline.fps)}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                className="vs-btn vs-btn-icon"
                title="Jump to Start"
                onClick={() => {
                  setPlaying(false);
                  setPlayhead(0);
                }}
              >
                <SkipBack size={14} />
              </button>
              <button
                className="vs-btn vs-btn-icon"
                title="Step Back 1 Frame (←)"
                onClick={() => {
                  setPlaying(false);
                  setPlayhead((p) => Math.max(0, p - 1 / timeline.fps));
                }}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                className="vs-play-btn"
                aria-label={playing ? 'Pause' : 'Play'}
                title={playing ? 'Pause (Space)' : 'Play (Space)'}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" />}
              </button>
              <button
                className="vs-btn vs-btn-icon"
                title="Step Forward 1 Frame (→)"
                onClick={() => {
                  setPlaying(false);
                  setPlayhead((p) => Math.min(timeline.duration, p + 1 / timeline.fps));
                }}
              >
                <ChevronRight size={15} />
              </button>
            </div>

            {/* Live Master Stereo VU Meter */}
            <div className="vs-vu" title="Output level">
              <Volume2 size={13} color="currentColor" />
              <div className="vs-vu-bar" style={{ flex: 1 }}>
                <div className="vs-vu-fill" style={{ width: `${vuLevel}%` }} />
              </div>
            </div>
          </div>
        </section>

        {/* Right Panel: Clip Properties & Audio Channel Mixer */}
        <aside className="vs-panel vs-panel-right">
          <div className="vs-panel-header">
            <div className="vs-segmented" style={{ width: '100%' }}>
              <button
                className={`vs-seg-btn ${inspectorTab === 'clip' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setInspectorTab('clip')}
              >
                Clip
              </button>
              <button
                className={`vs-seg-btn ${inspectorTab === 'mixer' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setInspectorTab('mixer')}
              >
                Mixer
              </button>
            </div>
          </div>

          {inspectorTab === 'clip' ? (
            <div className="vs-panel-scroll">
              {!selectedClip ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                  Click any clip on the timeline to inspect timing, speed, transform, text, or audio fades.
                </div>
              ) : (
                <>
                  <div className="vs-section">
                    <div className="vs-section-heading">
                      <span>{selectedClip.kind.charAt(0).toUpperCase() + selectedClip.kind.slice(1)} clip</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          className="vs-btn vs-btn-sm"
                          title="Split clip at current playhead"
                          onClick={() => splitClipAt(selectedClip.id, playhead)}
                        >
                          <Scissors size={11} /> Split
                        </button>
                        <button
                          className="vs-btn vs-btn-icon"
                          style={{ width: 26, height: 26 }}
                          title="Delete clip"
                          onClick={() => deleteClip(selectedClip.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="vs-field" style={{ marginBottom: 7 }}>
                      <label>Name</label>
                      <input
                        className="vs-input"
                        value={selectedClip.name}
                        onChange={(e) => updateClip(selectedClip.id, { name: e.target.value })}
                      />
                    </div>
                    <div className="vs-field" style={{ marginBottom: 7 }}>
                      <label>Track</label>
                      <select
                        className="vs-select"
                        value={selectedClip.trackId}
                        onChange={(e) =>
                          updateClip(
                            selectedClip.id,
                            { trackId: e.target.value },
                            `Moved "${selectedClip.name}" to track ${trackMap.get(e.target.value)?.name}`,
                          )
                        }
                      >
                        {sortedTracks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedClip.src && (
                      <div className="vs-mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                        src: {selectedClip.src}
                      </div>
                    )}
                  </div>

                  {/* Timing */}
                  <div className="vs-section">
                    <div className="vs-section-heading">Timing</div>
                    <div className="vs-grid-2" style={{ marginBottom: 7 }}>
                      <div className="vs-field">
                        <label>Start (s)</label>
                        <input
                          type="number"
                          step="0.1"
                          className="vs-input vs-mono"
                          value={selectedClip.start}
                          onChange={(e) =>
                            updateClip(selectedClip.id, { start: Math.max(0, Number(e.target.value)) })
                          }
                        />
                      </div>
                      <div className="vs-field">
                        <label>Duration (s)</label>
                        <input
                          type="number"
                          step="0.1"
                          className="vs-input vs-mono"
                          value={selectedClip.duration}
                          onChange={(e) =>
                            updateClip(selectedClip.id, {
                              duration: Math.max(0.2, Number(e.target.value)),
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="vs-grid-2">
                      <div className="vs-field">
                        <label>Media in (s)</label>
                        <input
                          type="number"
                          step="0.1"
                          className="vs-input vs-mono"
                          value={selectedClip.mediaStart}
                          onChange={(e) =>
                            updateClip(selectedClip.id, {
                              mediaStart: Math.max(0, Number(e.target.value)),
                            })
                          }
                        />
                      </div>
                      <div className="vs-field">
                        <label>Speed (×)</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0.25"
                          max="4"
                          className="vs-input vs-mono"
                          value={selectedClip.rate}
                          onChange={(e) =>
                            updateClip(
                              selectedClip.id,
                              { rate: Math.max(0.25, Math.min(4, Number(e.target.value) || 1)) },
                              `Changed "${selectedClip.name}" speed to ${e.target.value}x`,
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Text Layer Controls */}
                  {selectedClip.kind === 'text' && (
                    <div className="vs-section">
                      <div className="vs-section-heading">Text</div>
                      <div className="vs-field" style={{ marginBottom: 8 }}>
                        <label>Text</label>
                        <textarea
                          rows={2}
                          className="vs-textarea"
                          value={selectedClip.text || ''}
                          onChange={(e) => updateClip(selectedClip.id, { text: e.target.value })}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div className="vs-field">
                          <label>Font size (px)</label>
                          <input
                            type="number"
                            className="vs-input vs-mono"
                            value={selectedClip.textStyle?.fontSize || 52}
                            onChange={(e) =>
                              updateClip(selectedClip.id, {
                                textStyle: {
                                  ...(selectedClip.textStyle || {
                                    fontFamily: 'Space Grotesk, sans-serif',
                                    fontSize: 52,
                                    fontWeight: '700',
                                    color: '#ffffff',
                                    align: 'center',
                                  }),
                                  fontSize: Number(e.target.value) || 36,
                                },
                              })
                            }
                          />
                        </div>
                        <ColorPickerTrigger
                          label="Text Color"
                          value={selectedClip.textStyle?.color || '#ffffff'}
                          onChangeSolid={(col) =>
                            updateClip(selectedClip.id, {
                              textStyle: {
                                ...(selectedClip.textStyle || {
                                  fontFamily: 'Space Grotesk, sans-serif',
                                  fontSize: 52,
                                  fontWeight: '700',
                                  color: '#ffffff',
                                  align: 'center',
                                }),
                                color: col,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  )}

                  {/* Transform & Blend (Visual clips) */}
                  {selectedClip.kind !== 'audio' && (
                    <div className="vs-section">
                      <div className="vs-section-heading">Position and opacity</div>
                      <div className="vs-field" style={{ marginBottom: 7 }}>
                        <label>Opacity ({Math.round((selectedClip.opacity ?? 1) * 100)}%)</label>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={selectedClip.opacity ?? 1}
                          onChange={(e) =>
                            updateClip(selectedClip.id, { opacity: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="vs-grid-2" style={{ marginBottom: 7 }}>
                        <div className="vs-field">
                          <label>Scale ({Math.round((selectedClip.scale || 1) * 100)}%)</label>
                          <input
                            type="number"
                            step="0.05"
                            min="0.1"
                            max="3"
                            className="vs-input vs-mono"
                            value={selectedClip.scale}
                            onChange={(e) =>
                              updateClip(selectedClip.id, { scale: Number(e.target.value) || 1 })
                            }
                          />
                        </div>
                        <div className="vs-field">
                          <label>Blend mode</label>
                          <select
                            className="vs-select"
                            value={selectedClip.blendMode}
                            onChange={(e) =>
                              updateClip(selectedClip.id, {
                                blendMode: e.target.value as TimelineClip['blendMode'],
                              })
                            }
                          >
                            <option value="normal">Normal</option>
                            <option value="screen">Screen</option>
                            <option value="multiply">Multiply</option>
                            <option value="overlay">Overlay</option>
                          </select>
                        </div>
                      </div>
                      <div className="vs-grid-2">
                        <div className="vs-field">
                          <label>X offset (px)</label>
                          <input
                            type="number"
                            className="vs-input vs-mono"
                            value={selectedClip.offsetX}
                            onChange={(e) =>
                              updateClip(selectedClip.id, { offsetX: Number(e.target.value) || 0 })
                            }
                          />
                        </div>
                        <div className="vs-field">
                          <label>Y offset (px)</label>
                          <input
                            type="number"
                            className="vs-input vs-mono"
                            value={selectedClip.offsetY}
                            onChange={(e) =>
                              updateClip(selectedClip.id, { offsetY: Number(e.target.value) || 0 })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Audio Gain & Fades */}
                  {(selectedClip.kind === 'audio' || selectedClip.kind === 'video') && (
                    <div className="vs-section">
                      <div className="vs-section-heading">Volume and fades</div>
                      <div className="vs-field" style={{ marginBottom: 7 }}>
                        <label>Volume ({Math.round(selectedClip.volume * 100)}%)</label>
                        <input
                          type="range"
                          min="0"
                          max="2"
                          step="0.05"
                          value={selectedClip.volume}
                          onChange={(e) =>
                            updateClip(selectedClip.id, { volume: Number(e.target.value) })
                          }
                        />
                      </div>
                      <div className="vs-grid-2">
                        <div className="vs-field">
                          <label>Fade in (s)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            className="vs-input vs-mono"
                            value={selectedClip.fadeIn}
                            onChange={(e) =>
                              updateClip(selectedClip.id, { fadeIn: Math.max(0, Number(e.target.value)) })
                            }
                          />
                        </div>
                        <div className="vs-field">
                          <label>Fade out (s)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            className="vs-input vs-mono"
                            value={selectedClip.fadeOut}
                            onChange={(e) =>
                              updateClip(selectedClip.id, { fadeOut: Math.max(0, Number(e.target.value)) })
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            /* Audio Track Mixer Panel */
            <div className="vs-panel-scroll">
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 10 }}>
                Set volume, pan and channels for each audio track.
              </div>
              {audioTracks.map((tr) => (
                <div
                  key={tr.id}
                  style={{
                    background: 'var(--bg-control)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 8,
                    padding: 10,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      {tr.name}
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className={`vs-btn vs-btn-sm ${tr.muted ? 'active' : ''}`}
                        style={{ padding: '2px 7px', fontSize: 10.5 }}
                        onClick={() => updateTrack(tr.id, { muted: !tr.muted }, `${tr.muted ? 'Unmuted' : 'Muted'} ${tr.name}`)}
                      >
                        M
                      </button>
                      <button
                        className={`vs-btn vs-btn-sm ${tr.solo ? 'active' : ''}`}
                        style={{ padding: '2px 7px', fontSize: 10.5 }}
                        onClick={() => updateTrack(tr.id, { solo: !tr.solo }, `Toggled solo on ${tr.name}`)}
                      >
                        S
                      </button>
                    </div>
                  </div>

                  <div className="vs-field" style={{ marginBottom: 6 }}>
                    <label>
                      Gain: <span className="vs-mono">{tr.volumeDb > 0 ? `+${tr.volumeDb}` : tr.volumeDb} dB</span>
                    </label>
                    <input
                      type="range"
                      min="-48"
                      max="12"
                      step="1"
                      value={tr.volumeDb}
                      onChange={(e) =>
                        updateTrack(tr.id, { volumeDb: Number(e.target.value) }, `Set ${tr.name} volume to ${e.target.value}dB`)
                      }
                    />
                  </div>

                  <div className="vs-grid-2">
                    <div className="vs-field">
                      <label>Pan ({tr.pan === 0 ? 'C' : tr.pan < 0 ? `L${Math.round(-tr.pan * 100)}` : `R${Math.round(tr.pan * 100)}`})</label>
                      <input
                        type="range"
                        min="-1"
                        max="1"
                        step="0.1"
                        value={tr.pan}
                        onChange={(e) => updateTrack(tr.id, { pan: Number(e.target.value) })}
                      />
                    </div>
                    <div className="vs-field">
                      <label>Channel</label>
                      <select
                        className="vs-select"
                        value={tr.channelMode}
                        onChange={(e) =>
                          updateTrack(tr.id, {
                            channelMode: e.target.value as TimelineTrack['channelMode'],
                          })
                        }
                      >
                        <option value="stereo">Stereo</option>
                        <option value="mono">Mono</option>
                        <option value="left">Left Only</option>
                        <option value="right">Right Only</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      {/* BOTTOM HALF: Multi-Track NLE Timeline */}
      <section className="vs-nle-timeline">
        <div className="vs-tl-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="vs-segmented">
              <button
                className={`vs-seg-btn ${tool === 'select' ? 'active' : ''}`}
                title="Select & Move Tool (V)"
                onClick={() => setTool('select')}
              >
                <MousePointer size={12} /> Select <kbd className="vs-kbd">V</kbd>
              </button>
              <button
                className={`vs-seg-btn ${tool === 'razor' ? 'active' : ''}`}
                title="Razor Split Clip Tool (C)"
                onClick={() => setTool('razor')}
              >
                <Scissors size={12} /> Razor <kbd className="vs-kbd">C</kbd>
              </button>
            </div>

            <button className="vs-btn vs-btn-icon" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo} onClick={onUndo}>
              <Undo2 size={13} />
            </button>
            <button className="vs-btn vs-btn-icon" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!canRedo} onClick={onRedo}>
              <Redo2 size={13} />
            </button>

            <button
              className={`vs-btn vs-btn-ghost vs-btn-sm ${snapEnabled ? 'active' : ''}`}
              aria-pressed={snapEnabled}
              title="Snap clips to edges and the playhead"
              onClick={() => setSnapEnabled((s) => !s)}
            >
              <Magnet size={12} /> Snap
            </button>

            <div style={{ width: 1, height: 18, background: 'var(--border-subtle)' }} />

            <span className="vs-meta vs-hide-narrow">Add track</span>
            <div className="vs-segmented">
              <button className="vs-seg-btn" title="Add a video track" onClick={() => addNewTrack('video')}>
                <Plus size={11} /> Video
              </button>
              <button className="vs-seg-btn" title="Add a text track" onClick={() => addNewTrack('text')}>
                <Plus size={11} /> Text
              </button>
              <button className="vs-seg-btn" title="Add an audio track" onClick={() => addNewTrack('audio')}>
                <Plus size={11} /> Audio
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="vs-meta">Zoom</span>
            <input
              type="range"
              min="12"
              max="120"
              value={pxPerSec}
              onChange={(e) => setPxPerSec(Number(e.target.value))}
              style={{ width: 90 }}
            />

            <button
              className="vs-btn vs-btn-ghost vs-btn-sm"
              title="Get an FFmpeg command that renders this timeline"
              onClick={async () => {
                const cmd = await fetchFfmpegCommand();
                setFfmpegModalCmd(cmd);
              }}
            >
              <Terminal size={12} /> Export command
            </button>

            <button
              className={`vs-btn vs-btn-sm ${timeline.dirty ? 'vs-btn-primary' : ''}`}
              title="Write the timeline to the project so your agent can read it"
              onClick={onSyncTimeline}
            >
              <Save size={12} /> {timeline.dirty ? 'Save to project' : 'Saved'}
            </button>
          </div>
        </div>

        <div className="vs-tl-body">
          {/* Track Headers */}
          <div className="vs-tl-headers">
            <div className="vs-tl-header-ruler-spacer">
              {sortedTracks.length} tracks, {timeline.clips.length} {timeline.clips.length === 1 ? 'clip' : 'clips'}
            </div>
            {sortedTracks.map((tr) => (
              <div key={tr.id} className="vs-tl-track-header">
                <div className="vs-tl-track-name" title={tr.name}>
                  <span className="vs-tl-track-code">{trackCode(tr.name)}</span>
                  <span className="vs-tl-track-label">{trackLabel(tr.name)}</span>
                </div>

                <div style={{ display: 'flex', gap: 3 }}>
                  {tr.kind === 'audio' ? (
                    <>
                      <button
                        className={`vs-btn vs-btn-ghost vs-btn-icon vs-tl-track-btn ${tr.muted ? 'active' : ''}`}
                        title="Mute track"
                        onClick={() => updateTrack(tr.id, { muted: !tr.muted })}
                      >
                        {tr.muted ? <VolumeX size={11} /> : 'M'}
                      </button>
                      <button
                        className={`vs-btn vs-btn-ghost vs-btn-icon vs-tl-track-btn ${tr.solo ? 'active' : ''}`}
                        title="Solo track"
                        onClick={() => updateTrack(tr.id, { solo: !tr.solo })}
                      >
                        S
                      </button>
                    </>
                  ) : (
                    <button
                      className={`vs-btn vs-btn-ghost vs-btn-icon vs-tl-track-btn ${!tr.visible ? 'active' : ''}`}
                      title={tr.visible ? 'Hide track' : 'Show track'}
                      onClick={() => updateTrack(tr.id, { visible: !tr.visible })}
                    >
                      {tr.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                    </button>
                  )}
                  <button
                    className={`vs-btn vs-btn-ghost vs-btn-icon vs-tl-track-btn ${tr.locked ? 'active' : ''}`}
                    title={tr.locked ? 'Unlock track' : 'Lock track'}
                    onClick={() => updateTrack(tr.id, { locked: !tr.locked })}
                  >
                    {tr.locked ? <Lock size={11} /> : <Unlock size={11} />}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Zoomable Timeline Lanes */}
          <div className="vs-tl-lanes-scroll">
            <div style={{ width: timelineWidthPx, position: 'relative', minHeight: '100%' }}>
              {/* Time Ruler */}
              <div
                className="vs-tl-ruler"
                onMouseDown={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const updateAt = (clientX: number) => {
                    const sec = Math.max(0, (clientX - rect.left) / pxPerSec);
                    setPlayhead(Number(sec.toFixed(3)));
                  };
                  updateAt(e.clientX);
                  const onMove = (me: MouseEvent) => updateAt(me.clientX);
                  const onUp = () => {
                    window.removeEventListener('mousemove', onMove);
                    window.removeEventListener('mouseup', onUp);
                  };
                  window.addEventListener('mousemove', onMove);
                  window.addEventListener('mouseup', onUp);
                }}
              >
                {rulerTicks.map((sec) => (
                  <div
                    key={sec}
                    style={{
                      position: 'absolute',
                      left: sec * pxPerSec,
                      top: 0,
                      bottom: 0,
                      borderLeft: '1px solid var(--border-subtle)',
                      paddingLeft: 5,
                      fontSize: 10.5,
                      fontVariantNumeric: 'tabular-nums',
                      color: 'var(--text-muted)',
                      lineHeight: '22px',
                      userSelect: 'none',
                    }}
                  >
                    {rulerLabel(sec)}
                  </div>
                ))}
                {/* Markers */}
                {timeline.markers.map((mk) => (
                  <div
                    key={mk.id}
                    title={`Marker: ${mk.label} (${mk.time.toFixed(2)}s)`}
                    style={{
                      position: 'absolute',
                      left: mk.time * pxPerSec - 4,
                      bottom: 2,
                      width: 8,
                      height: 8,
                      background: mk.color || '#ef4444',
                      transform: 'rotate(45deg)',
                      pointerEvents: 'none',
                    }}
                  />
                ))}
              </div>

              {/* Track Clip Lanes */}
              {sortedTracks.map((tr) => {
                const trackClips = timeline.clips.filter((c) => c.trackId === tr.id);
                return (
                  <div
                    key={tr.id}
                    className="vs-tl-lane"
                    style={{ opacity: tr.visible && !tr.muted ? 1 : 0.4 }}
                  >
                    {trackClips.map((clip) => {
                      const left = clip.start * pxPerSec;
                      const width = Math.max(16, clip.duration * pxPerSec);
                      const isSel = selectedClipId === clip.id;
                      const peaks = clip.url ? waveforms[clip.url] : undefined;

                      return (
                        <div
                          key={clip.id}
                          className={`vs-tl-clip kind-${tr.kind} ${isSel ? 'selected' : ''} ${tool === 'razor' ? 'razor-mode' : ''}`}
                          style={{ left, width }}
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            if (tr.locked) return;
                            if (tool === 'razor') {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const clickSec = clip.start + (e.clientX - rect.left) / pxPerSec;
                              splitClipAt(clip.id, clickSec);
                              return;
                            }
                            setSelectedClipId(clip.id);
                            dragRef.current = {
                              mode: 'move',
                              clipId: clip.id,
                              startX: e.clientX,
                              origStart: clip.start,
                              origDuration: clip.duration,
                              origMediaStart: clip.mediaStart,
                            };
                          }}
                        >
                          {/* Left Trim Handle */}
                          <div
                            className="vs-tl-handle left"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (tr.locked || tool === 'razor') return;
                              setSelectedClipId(clip.id);
                              dragRef.current = {
                                mode: 'trim-left',
                                clipId: clip.id,
                                startX: e.clientX,
                                origStart: clip.start,
                                origDuration: clip.duration,
                                origMediaStart: clip.mediaStart,
                              };
                            }}
                          />
                          {/* Right Trim Handle */}
                          <div
                            className="vs-tl-handle right"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              if (tr.locked || tool === 'razor') return;
                              setSelectedClipId(clip.id);
                              dragRef.current = {
                                mode: 'trim-right',
                                clipId: clip.id,
                                startX: e.clientX,
                                origStart: clip.start,
                                origDuration: clip.duration,
                                origMediaStart: clip.mediaStart,
                              };
                            }}
                          />

                          {/* Waveform background for audio clips */}
                          {peaks && peaks.length > 0 && (
                            <div
                              style={{
                                position: 'absolute',
                                inset: '2px 4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                opacity: 0.45,
                                pointerEvents: 'none',
                              }}
                            >
                              {peaks.map((p, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    flex: 1,
                                    height: `${Math.max(12, Math.round(p * 100))}%`,
                                    background: 'currentColor',
                                    borderRadius: 1,
                                  }}
                                />
                              ))}
                            </div>
                          )}

                          <div
                            style={{
                              position: 'relative',
                              fontSize: 11,
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {clip.name}
                          </div>
                          <div className="vs-tl-clip-meta">
                            {clip.duration.toFixed(1)} s{clip.rate !== 1 ? `, ${clip.rate}×` : ''}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead Line */}
              <div className="vs-tl-playhead" style={{ left: playhead * pxPerSec }}>
                <div className="vs-tl-playhead-cap" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FFmpeg Export Script Modal */}
      {ffmpegModalCmd && (
        <div className="vs-modal-backdrop" onClick={() => setFfmpegModalCmd(null)}>
          <div className="vs-modal" onClick={(e) => e.stopPropagation()}>
            <div className="vs-modal-header">
              <strong>FFmpeg Multi-Track Render Command</strong>
              <button className="vs-btn vs-btn-sm" onClick={() => setFfmpegModalCmd(null)}>
                Close
              </button>
            </div>
            <div className="vs-modal-body">
              <pre
                className="vs-mono"
                style={{
                  background: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 6,
                  padding: 12,
                  fontSize: 11.5,
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {ffmpegModalCmd}
              </pre>
            </div>
            <div className="vs-modal-footer">
              <button
                className="vs-btn vs-btn-primary"
                onClick={() => {
                  navigator.clipboard.writeText(ffmpegModalCmd);
                  onToast('Copied FFmpeg command to clipboard');
                }}
              >
                <Copy size={13} /> Copy Command
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
