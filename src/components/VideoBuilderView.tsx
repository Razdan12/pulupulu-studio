import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Film,
  Download,
  Plus,
  Trash2,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileCode2,
  FileJson,
  ArrowUp,
  ArrowDown,
  Square,
  Mic,
  Volume2,
  VolumeX,
  Send,
  Undo2,
  Loader2,
  Check,
  Copy,
  Wrench,
  Save,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Monitor,
  Smartphone,
  MessageSquare,
  Layers,
  Palette,
  Maximize2,
  Minimize2,
  X,
  Box,
} from 'lucide-react';
import {
  savedFilmToProjectConfig,
  type SavedFilmRecord,
} from '../utils/filmLibraryStore';
import { loadFilmAudioTracks } from '../utils/filmAudioStore';
import { EXAMPLE_PROMPTS } from '../data/promptsData';
import { ANIMATION_GRAMMARS, STYLE_RECIPES } from '../data/stylesAndGrammars';
import {
  applyAiFilmResponse,
  buildDefault3DProject,
  DEFAULT_SCENE_3D_CONFIG,
  estimateSpeechDuration,
  generateBeatsAndTimelineJson,
  generateStandaloneHtml,
  getProjectDimensions,
  getScene3DArtStyleLabel,
  getTotalDuration,
  parsePromptToProject,
  resolveProjectPalette,
  runProjectGates,
  SCENE_3D_ART_STYLES,
  type AiFilmApiResponse,
  type BeatAudioTrack,
  type FilmBeat,
  type RenderMode,
  type Scene3DArtStyle,
  type Scene3DConfig,
  type Scene3DWorldPreset,
  type TtsVoiceName,
  type VideoAspect,
  type VideoProjectConfig,
} from '../utils/videoProjectEngine';
import {
  captureBeatStills,
  compileRenderScript,
  decodeBase64AudioToTrack,
  drawFilmFrame,
  locateBeatAtTime,
  renderProjectToHqMp4,
  renderProjectToWebM,
  scheduleMixedAudioGraph,
  splitMasterAudioIntoBeats,
} from '../utils/canvasMotionRenderer';

export interface VideoSeedRequest {
  prompt: string;
  title?: string;
  grammarId?: string;
  styleId?: string | null;
  aspect?: VideoAspect;
  nonce: number;
}

interface RevisionRecord {
  id: string;
  time: string;
  instruction: string;
  previousProject: VideoProjectConfig;
}

interface VideoBuilderViewProps {
  seedRequest: VideoSeedRequest | null;
  loadedFilm: { record: SavedFilmRecord; nonce: number } | null;
  activeFilmId: string | null;
  onSaveFilm: (
    project: VideoProjectConfig,
    existingFilmId?: string | null,
    beatAudioMap?: Record<string, BeatAudioTrack>
  ) => Promise<string | null>;
  onSelectActiveFilmId: (filmId: string | null) => void;
  onNotify: (message: string) => void;
}

const DEFAULT_ID_PROMPT =
  'Buatkan video penjelasan tentang cara kerja siklus air: mulai dari sinar matahari menghangatkan laut, air menguap ke langit, uap berkumpul menjadi awan hujan, lalu air hujan turun ke pegunungan dan mengalir kembali ke laut.';

const QUICK_IDEAS: Array<{
  label: string;
  prompt: string;
  aspect: VideoAspect;
  durationSec: number;
  grammarId: string;
}> = [
  {
    label: 'Siklus Air',
    prompt: DEFAULT_ID_PROMPT,
    aspect: '16:9',
    durationSec: 20,
    grammarId: 'y1_kurzgesagt',
  },
  {
    label: 'Promo Kopi',
    prompt:
      'Buatkan video promosi singkat dan hangat untuk langganan kopi nusantara mingguan dengan animasi biji kopi, cangkir berasap, dan ajakan berlangganan yang menarik.',
    aspect: '9:16',
    durationSec: 20,
    grammarId: 'y5_kinetic_type',
  },
  {
    label: 'Tips Atur Gaji',
    prompt:
      'Buatkan video edukasi keuangan tentang metode pembagian gaji 50/30/20 untuk kebutuhan pokok, keinginan, dan tabungan dengan grafik batang yang jelas dan mudah dipahami.',
    aspect: '9:16',
    durationSec: 45,
    grammarId: 't3_finance_chart',
  },
  {
    label: 'Cara Kerja Baterai',
    prompt:
      'Buatkan video edukasi bergaya ilustrasi modern tentang cara kerja baterai ponsel saat diisi daya dan saat dipakai sehari-hari, jelaskan perpindahan ion secara visual sederhana.',
    aspect: '16:9',
    durationSec: 45,
    grammarId: 'y1_kurzgesagt',
  },
  {
    label: 'Sejarah Internet',
    prompt:
      'Buatkan video ringkas bergaya dokumenter modern tentang perjalanan internet dari tahun 1969 hingga era kecerdasan buatan saat ini dalam alur waktu yang mudah diikuti.',
    aspect: '16:9',
    durationSec: 60,
    grammarId: 'y2_vox',
  },
];

const ASPECT_OPTIONS: Array<{
  id: VideoAspect;
  label: string;
  hint: string;
  icon: typeof Monitor;
}> = [
  { id: '16:9', label: 'Layar Lebar', hint: 'YouTube / Presentasi', icon: Monitor },
  { id: '9:16', label: 'Vertikal', hint: 'Reels / TikTok / Shorts', icon: Smartphone },
  { id: '1:1', label: 'Persegi', hint: 'Feed Instagram', icon: Square },
];

const DURATION_PRESETS: Array<{ sec: number; label: string }> = [
  { sec: 20, label: '20 dtk' },
  { sec: 45, label: '45 dtk' },
  { sec: 60, label: '1 mnt' },
  { sec: 90, label: '1,5 mnt' },
  { sec: 115, label: '< 2 mnt' },
];

const VOICE_OPTIONS: Array<{ id: TtsVoiceName; label: string }> = [
  { id: 'Kore', label: 'Kore — Suara Jernih & Tegas' },
  { id: 'Zephyr', label: 'Zephyr — Hangat & Ramah' },
  { id: 'Puck', label: 'Puck — Ceria & Santai' },
  { id: 'Charon', label: 'Charon — Berat & Dokumenter' },
  { id: 'Fenrir', label: 'Fenrir — Berwibawa & Kuat' },
];

const QUICK_IDEAS_3D: Array<{
  label: string;
  prompt: string;
  aspect: VideoAspect;
  durationSec: number;
  worldPreset: Scene3DWorldPreset;
}> = [
  {
    label: 'Merawat Tunas Tanaman',
    prompt:
      'Buatkan video edukasi 3D 6 langkah tentang cara merawat dan memangkas tunas tanaman muda agar cabang produktif tumbuh kuat dan lebat di kebun cerah dengan gerakan kamera sinematik.',
    aspect: '9:16',
    durationSec: 20,
    worldPreset: 'nature-farm',
  },
  {
    label: 'Cara Kerja Fast Charging',
    prompt:
      'Buatkan video edukasi 3D tentang cara kerja baterai ponsel saat fast charging: dari aliran listrik masuk, pengisian cepat 0 sampai 80 persen, hingga sistem pendinginan otomatis agar baterai tetap awet.',
    aspect: '9:16',
    durationSec: 20,
    worldPreset: 'clean-studio',
  },
  {
    label: 'Kenapa Harga Emas Naik',
    prompt:
      'Buatkan video edukasi 3D tentang 4 alasan utama kenapa harga emas terus naik saat inflasi, lengkap dengan tumpukan koin emas 3D, grafik batang naik, dan pergerakan kamera dinamis.',
    aspect: '9:16',
    durationSec: 45,
    worldPreset: 'clean-studio',
  },
  {
    label: 'Proses Gerhana Matahari',
    prompt:
      'Buatkan video penjelasan 3D di luar angkasa tentang proses terjadinya gerhana matahari total saat bulan melintas tepat di antara matahari dan bumi beserta efek korona cahaya.',
    aspect: '9:16',
    durationSec: 20,
    worldPreset: 'cosmos',
  },
  {
    label: 'Cara Kerja Jantung',
    prompt:
      'Buatkan video edukasi kesehatan 3D tentang bagaimana jantung memompa darah kaya oksigen ke seluruh tubuh dalam 4 langkah mudah dipahami dengan animasi detak jantung dan aliran partikel cahaya.',
    aspect: '9:16',
    durationSec: 45,
    worldPreset: 'clean-studio',
  },
];

const QUICK_REVISIONS = [
  'Buat ilustrasi utamanya lebih besar dan tambahkan gerakan halus agar terasa lebih hidup',
  'Ubah warna latar menjadi lebih terang dan hangat supaya nyaman dibaca',
  'Perhalus perpindahan antar adegan dan perjelas tulisan angka pentingnya',
  'Buat nuansa warna lebih modern dan kontras teks lebih mudah dibaca',
];

const QUICK_REVISIONS_3D = [
  'Buat gerakan objek dan karakternya jauh lebih hidup, ekspresif, dengan sudut kamera lebih dinamis',
  'Ubah latar belakang 3D menjadi studio bersih yang terang dan dekatkan kamera ke objek utama',
  'Tambahkan karakter 3D yang bereaksi aktif di setiap adegan agar cerita terasa makin seru',
  'Tambahkan lebih banyak aksi perubahan visual dan efek partikel cahaya pada setiap pergantian adegan',
];

function formatSec(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function VideoBuilderView({
  seedRequest,
  loadedFilm,
  activeFilmId,
  onSaveFilm,
  onSelectActiveFilmId,
  onNotify,
}: VideoBuilderViewProps) {
  const [promptInput, setPromptInput] = useState<string>(DEFAULT_ID_PROMPT);
  const [selectedPresetPromptId, setSelectedPresetPromptId] = useState<string>('');
  const [project, setProject] = useState<VideoProjectConfig>(() =>
    parsePromptToProject(DEFAULT_ID_PROMPT, {
      title: 'Cara Kerja Siklus Air',
      grammarId: 'y1_kurzgesagt',
      aspect: '16:9',
      targetDurationSec: 20,
    })
  );

  // AI Film Generation state
  const [isGeneratingFilm, setIsGeneratingFilm] = useState<boolean>(false);
  const [generateStage, setGenerateStage] = useState<string>('');
  const [generateError, setGenerateError] = useState<string | null>(null);

  // AI Voice TTS state
  const [beatAudioMap, setBeatAudioMap] = useState<Record<string, BeatAudioTrack>>({});
  const [isSynthesizingTts, setIsSynthesizingTts] = useState<boolean>(false);
  const [ttsProgressLabel, setTtsProgressLabel] = useState<string>('');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [ttsRateLimited, setTtsRateLimited] = useState<boolean>(false);
  const [browserSpeechEnabled, setBrowserSpeechEnabled] = useState<boolean>(false);
  const [previewAudioEnabled, setPreviewAudioEnabled] = useState<boolean>(true);

  // Point-to-edit AI Revision state
  const [revisionInput, setRevisionInput] = useState<string>('');
  const [isRevising, setIsRevising] = useState<boolean>(false);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [revisionHistory, setRevisionHistory] = useState<RevisionRecord[]>([]);

  // Live Code Editor & Advanced Drawer state
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [codeDraft, setCodeDraft] = useState<string>('');
  const [runtimeScriptError, setRuntimeScriptError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Playback & Friendly 3-Tab Editor state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [selectedBeatIdx, setSelectedBeatIdx] = useState<number>(0);
  const [editorTab, setEditorTab] = useState<'revise' | 'scenes' | 'style'>('revise');
  const [isPreviewFullscreen, setIsPreviewFullscreen] = useState<boolean>(false);
  const [isExportedFullscreen, setIsExportedFullscreen] = useState<boolean>(false);

  // Contact sheet stills
  const [stills, setStills] = useState<
    Array<{ beatId: string; index: number; headline: string; timeSec: number; dataUrl: string }>
  >([]);

  // Real WebM & MP4 rendering state
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isTranscodingMp4, setIsTranscodingMp4] = useState<boolean>(false);
  const [mp4TranscodeStage, setMp4TranscodeStage] = useState<string>('');
  const [renderTargetFormat, setRenderTargetFormat] = useState<'mp4' | 'webm'>('mp4');
  const [isSavingLibrary, setIsSavingLibrary] = useState<boolean>(false);
  const [renderInfo, setRenderInfo] = useState<{
    progress: number;
    frame: number;
    totalFrames: number;
    sec: number;
  }>({ progress: 0, frame: 0, totalFrames: 0, sec: 0 });
  const [renderedVideo, setRenderedVideo] = useState<{
    blob: Blob;
    blobUrl: string;
    sizeBytes: number;
    mimeType: string;
    format: 'webm' | 'mp4';
  } | null>(null);
  const [renderedMp4, setRenderedMp4] = useState<{
    blobUrl: string;
    sizeBytes: number;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCardRef = useRef<HTMLDivElement | null>(null);
  const exportedVideoRef = useRef<HTMLVideoElement | null>(null);
  const enteredNativeFsRef = useRef<boolean>(false);
  const previewSectionRef = useRef<HTMLDivElement | null>(null);
  const timeRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const previewAudioCtxRef = useRef<AudioContext | null>(null);
  const stopPreviewAudioRef = useRef<(() => void) | null>(null);
  const lastHandledSeedNonceRef = useRef<number | null>(null);
  const lastHandledLoadedNonceRef = useRef<number | null>(null);
  const lastSpokenBeatRef = useRef<string | null>(null);

  const compiled = useMemo(
    () => compileRenderScript(project.renderScript, project.renderMode ?? '2d'),
    [project.renderScript, project.renderMode]
  );

  useEffect(() => {
    setCodeDraft(project.renderScript ?? '');
    setRuntimeScriptError(compiled.error);
  }, [project.renderScript, compiled.error]);

  const totalDuration = useMemo(() => getTotalDuration(project.beats), [project.beats]);
  const palette = useMemo(() => resolveProjectPalette(project), [project]);
  const dims = useMemo(() => getProjectDimensions(project.aspect), [project.aspect]);
  const synthesizedCount = useMemo(
    () => project.beats.filter((b) => Boolean(beatAudioMap[b.id])).length,
    [project.beats, beatAudioMap]
  );
  const gates = useMemo(
    () =>
      runProjectGates(project, {
        scriptError: compiled.error || runtimeScriptError,
        synthesizedBeatsCount: synthesizedCount,
      }),
    [project, compiled.error, runtimeScriptError, synthesizedCount]
  );

  const stopLiveAudio = useCallback(() => {
    if (stopPreviewAudioRef.current) {
      stopPreviewAudioRef.current();
      stopPreviewAudioRef.current = null;
    }
    if (previewAudioCtxRef.current) {
      previewAudioCtxRef.current.close().catch(() => {});
      previewAudioCtxRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenBeatRef.current = null;
  }, []);

  const startLiveAudioAt = useCallback(
    (
      offsetSec: number,
      proj: VideoProjectConfig,
      audioMap: Record<string, BeatAudioTrack>,
      forceEnable = false
    ) => {
      stopLiveAudio();
      if (!forceEnable && !previewAudioEnabled) return;
      const hasAudio =
        proj.enableSynthAudio ||
        (proj.narrationMode === 'narrated' && Object.keys(audioMap).length > 0);
      if (!hasAudio || typeof AudioContext === 'undefined') return;

      try {
        const ctx = new AudioContext();
        previewAudioCtxRef.current = ctx;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        stopPreviewAudioRef.current = scheduleMixedAudioGraph(
          ctx,
          ctx.destination,
          proj,
          audioMap,
          offsetSec
        );
      } catch {
        // Ignore browser autoplay restrictions until user clicks Play
      }
    },
    [previewAudioEnabled, stopLiveAudio]
  );

  useEffect(() => {
    return () => {
      stopLiveAudio();
    };
  }, [stopLiveAudio]);

  useEffect(() => {
    return () => {
      if (renderedVideo) URL.revokeObjectURL(renderedVideo.blobUrl);
    };
  }, [renderedVideo]);

  useEffect(() => {
    return () => {
      if (renderedMp4 && renderedMp4.blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(renderedMp4.blobUrl);
      }
    };
  }, [renderedMp4]);

  // Load saved film clicked from Library (restoring saved narrator voice + music settings)
  useEffect(() => {
    if (!loadedFilm || lastHandledLoadedNonceRef.current === loadedFilm.nonce) return;
    lastHandledLoadedNonceRef.current = loadedFilm.nonce;

    let cancelled = false;
    stopLiveAudio();
    setIsPlaying(false);
    const restored = savedFilmToProjectConfig(loadedFilm.record);
    setPromptInput(restored.sourcePrompt);
    setProject(restored);
    setPreviewAudioEnabled(true);
    setRevisionHistory([]);
    setStills([]);
    setRuntimeScriptError(null);
    setGenerateError(null);
    setTtsError(null);
    setRenderedVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
    setRenderedMp4((prev) => {
      if (prev) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
    setSelectedBeatIdx(0);
    timeRef.current = 0;
    setCurrentTime(0);

    void (async () => {
      const restoredTracks = await loadFilmAudioTracks(loadedFilm.record.id);
      if (cancelled) {
        Object.values(restoredTracks).forEach((t) => {
          if (t.blobUrl) URL.revokeObjectURL(t.blobUrl);
        });
        return;
      }

      setBeatAudioMap((prev) => {
        Object.values(prev).forEach((t) => {
          if (t.blobUrl) URL.revokeObjectURL(t.blobUrl);
        });
        return restoredTracks;
      });

      const trackCount = Object.keys(restoredTracks).length;
      timeRef.current = 0;
      setCurrentTime(0);
      startLiveAudioAt(0, restored, restoredTracks, true);
      setIsPlaying(true);

      if (trackCount > 0) {
        onNotify(
          `Video "${restored.title}" dibuka lengkap dengan suara narator (${trackCount} adegan) & musik`
        );
      } else if (loadedFilm.record.hasNarrationAudio) {
        onNotify(
          `Video "${restored.title}" dibuka — suara narator dibuat di perangkat lain, klik Tambahkan Suara Narator untuk memuat ulang`
        );
      } else {
        onNotify(`Video "${restored.title}" dibuka dari Library`);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadedFilm, onNotify, startLiveAudioAt, stopLiveAudio]);

  // Core AI Bespoke Film Generator
  const runAiFilmGeneration = useCallback(
    async (promptText: string, baseConfig: VideoProjectConfig) => {
      if (!promptText.trim()) return;
      stopLiveAudio();
      setIsPlaying(false);
      setIsGeneratingFilm(true);
      setGenerateError(null);
      setRuntimeScriptError(null);
      const is3D = baseConfig.renderMode === '3d';
      const activeStyleLabel = getScene3DArtStyleLabel(baseConfig.scene3dConfig?.artStyle);
      setGenerateStage(
        is3D
          ? `Merancang dunia 3D gaya ${activeStyleLabel}, karakter, dan gerak pegas halus...`
          : 'Menyusun alur cerita, gerak pegas halus, dan ilustrasi tiap adegan...'
      );

      const stageTimer = window.setTimeout(() => {
        setGenerateStage(
          is3D
            ? 'Menata pencahayaan 3D, animasi karakter hidup, kamera sinematik, dan subtitle...'
            : 'Menyiapkan animasi dan warna sesuai ide Anda...'
        );
      }, 3000);

      try {
        const grammar = ANIMATION_GRAMMARS.find((g) => g.id === baseConfig.grammarId);
        const style = baseConfig.styleId
          ? STYLE_RECIPES.find((s) => s.id === baseConfig.styleId)
          : null;

        const resp = await fetch('/api/film/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText.trim(),
            aspect: baseConfig.aspect,
            language: baseConfig.language,
            narrationMode: baseConfig.narrationMode,
            targetDurationSec: baseConfig.targetDurationSec,
            renderMode: baseConfig.renderMode ?? '2d',
            scene3dConfig: baseConfig.scene3dConfig,
            grammarName: grammar?.name,
            grammarRule: grammar?.oneLiner,
            styleName: style?.name,
            styleTechnique: style?.technique,
            stylePalette: style?.palette,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || `Pembuatan video gagal (kode ${resp.status}).`);
        }

        const nextProject = applyAiFilmResponse(baseConfig, data as AiFilmApiResponse, promptText);
        setProject(nextProject);
        setBeatAudioMap({});
        setRevisionHistory([]);
        setStills([]);
        setRenderedVideo((prev) => {
          if (prev) URL.revokeObjectURL(prev.blobUrl);
          return null;
        });
        setRenderedMp4((prev) => {
          if (prev) URL.revokeObjectURL(prev.blobUrl);
          return null;
        });
        setSelectedBeatIdx(0);
        timeRef.current = 0;
        setCurrentTime(0);
        startLiveAudioAt(0, nextProject, {});
        setIsPlaying(true);

        const savedId = await onSaveFilm(nextProject, null, {});
        onSelectActiveFilmId(savedId);
        onNotify('Video berhasil dibuat dan tersimpan ke Library');
        previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat video. Silakan coba lagi.';
        setGenerateError(msg);
      } finally {
        window.clearTimeout(stageTimer);
        setIsGeneratingFilm(false);
        setGenerateStage('');
      }
    },
    [onNotify, onSaveFilm, onSelectActiveFilmId, startLiveAudioAt, stopLiveAudio]
  );

  useEffect(() => {
    if (!seedRequest || lastHandledSeedNonceRef.current === seedRequest.nonce) return;
    lastHandledSeedNonceRef.current = seedRequest.nonce;

    setPromptInput(seedRequest.prompt);
    const parsedBase = parsePromptToProject(seedRequest.prompt, {
      title: seedRequest.title,
      grammarId: seedRequest.grammarId,
      styleId: seedRequest.styleId,
      aspect: seedRequest.aspect,
    });
    setProject(parsedBase);
    void runAiFilmGeneration(seedRequest.prompt, parsedBase);
  }, [seedRequest, runAiFilmGeneration]);

  // Real-time Canvas animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (nowTs: number) => {
      const dt = Math.min(0.1, (nowTs - lastTs) / 1000);
      lastTs = nowTs;

      if (isPlaying && !isRendering) {
        let nextT = timeRef.current + dt;
        if (nextT >= totalDuration) {
          nextT = 0;
          if (previewAudioEnabled) {
            startLiveAudioAt(0, project, beatAudioMap);
          }
        }
        timeRef.current = nextT;
        setCurrentTime(nextT);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          drawFilmFrame(
            ctx,
            canvas.width,
            canvas.height,
            project,
            timeRef.current,
            compiled.fn,
            (errMsg) => {
              setRuntimeScriptError((prev) => (prev === errMsg ? prev : errMsg));
            }
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    isRendering,
    project,
    totalDuration,
    compiled.fn,
    previewAudioEnabled,
    beatAudioMap,
    startLiveAudioAt,
  ]);

  // Optional free browser Web Speech preview when Gemini TTS quota is reached
  useEffect(() => {
    if (
      !browserSpeechEnabled ||
      !isPlaying ||
      isRendering ||
      !previewAudioEnabled ||
      Object.keys(beatAudioMap).length > 0 ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    const loc = locateBeatAtTime(project.beats, currentTime);
    const beatKey = `${loc.beat.id}:${loc.beat.say}`;
    if (lastSpokenBeatRef.current === beatKey) return;
    lastSpokenBeatRef.current = beatKey;

    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(loc.beat.say || loc.beat.caption);
    utter.lang = project.language === 'id' ? 'id-ID' : 'en-US';
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  }, [
    browserSpeechEnabled,
    isPlaying,
    isRendering,
    previewAudioEnabled,
    beatAudioMap,
    project.beats,
    project.language,
    currentTime,
  ]);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      stopLiveAudio();
      setIsPlaying(false);
    } else {
      const startAt = timeRef.current >= totalDuration - 0.05 ? 0 : timeRef.current;
      timeRef.current = startAt;
      setCurrentTime(startAt);
      startLiveAudioAt(startAt, project, beatAudioMap);
      setIsPlaying(true);
    }
  }, [isPlaying, stopLiveAudio, totalDuration, startLiveAudioAt, project, beatAudioMap]);

  const handleRestart = () => {
    timeRef.current = 0;
    setCurrentTime(0);
    startLiveAudioAt(0, project, beatAudioMap);
    setIsPlaying(true);
  };

  const handleEnterPreviewFullscreen = () => {
    setIsPreviewFullscreen(true);
    const el = previewCardRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      el.requestFullscreen()
        .then(() => {
          enteredNativeFsRef.current = true;
        })
        .catch(() => {
          enteredNativeFsRef.current = false;
        });
    }
  };

  const handleExitPreviewFullscreen = useCallback(() => {
    setIsPreviewFullscreen(false);
    enteredNativeFsRef.current = false;
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleTogglePreviewFullscreen = () => {
    if (isPreviewFullscreen) {
      handleExitPreviewFullscreen();
    } else {
      handleEnterPreviewFullscreen();
    }
  };

  const handleOpenExportedFullscreen = () => {
    const vid = exportedVideoRef.current;
    if (vid && typeof vid.requestFullscreen === 'function') {
      vid.requestFullscreen().catch(() => {
        setIsExportedFullscreen(true);
      });
    } else {
      setIsExportedFullscreen(true);
    }
  };

  // Keyboard shortcuts (Esc to exit fullscreen, Space to play/pause in fullscreen) + native fullscreen sync
  useEffect(() => {
    if (!isPreviewFullscreen && !isExportedFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isExportedFullscreen) {
          setIsExportedFullscreen(false);
        } else if (isPreviewFullscreen) {
          handleExitPreviewFullscreen();
        }
      } else if (e.key === ' ' && isPreviewFullscreen) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
          e.preventDefault();
          handleTogglePlay();
        }
      }
    };

    const onFullscreenChange = () => {
      if (enteredNativeFsRef.current && !document.fullscreenElement) {
        enteredNativeFsRef.current = false;
        setIsPreviewFullscreen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [isPreviewFullscreen, isExportedFullscreen, handleExitPreviewFullscreen, handleTogglePlay]);

  const handleSwitchRenderMode = (nextMode: RenderMode) => {
    const currentMode: RenderMode = project.renderMode ?? '2d';
    if (nextMode === currentMode) return;
    stopLiveAudio();
    setIsPlaying(false);
    setGenerateError(null);
    setRevisionError(null);
    setRuntimeScriptError(null);
    setStills([]);

    if (nextMode === '3d') {
      if (!project.isAiGenerated) {
        const demo3d = buildDefault3DProject();
        demo3d.language = project.language;
        demo3d.voiceName = project.voiceName;
        demo3d.enableSynthAudio = project.enableSynthAudio;
        setPromptInput(demo3d.sourcePrompt);
        setSelectedPresetPromptId('');
        setProject(demo3d);
        setBeatAudioMap({});
        setSelectedBeatIdx(0);
        timeRef.current = 0;
        setCurrentTime(0);
        onNotify('Mode Video 3D aktif — pilih Gaya 3D lalu tekan Putar atau ketik topik apa saja');
      } else {
        setProject((p) => ({
          ...p,
          renderMode: '3d',
          aspect: p.aspect,
          scene3dConfig: p.scene3dConfig ?? { ...DEFAULT_SCENE_3D_CONFIG },
          renderScript: null,
        }));
        onNotify('Mode Video 3D dipilih — pilih Gaya 3D lalu klik Buat Video 3D Sekarang');
      }
      return;
    }

    if (!project.isAiGenerated) {
      const demo2d = parsePromptToProject(DEFAULT_ID_PROMPT, {
        title: 'Cara Kerja Siklus Air',
        grammarId: 'y1_kurzgesagt',
        aspect: '16:9',
        targetDurationSec: 20,
      });
      demo2d.language = project.language;
      demo2d.voiceName = project.voiceName;
      demo2d.enableSynthAudio = project.enableSynthAudio;
      setPromptInput(DEFAULT_ID_PROMPT);
      setProject(demo2d);
      setBeatAudioMap({});
      setSelectedBeatIdx(0);
      timeRef.current = 0;
      setCurrentTime(0);
    } else {
      setProject((p) => ({
        ...p,
        renderMode: '2d',
        renderScript: null,
      }));
    }
  };

  const handleApplyQuickIdea = (idea: (typeof QUICK_IDEAS)[number]) => {
    stopLiveAudio();
    setIsPlaying(false);
    setPromptInput(idea.prompt);
    setSelectedPresetPromptId('');
    setProject((p) => ({
      ...p,
      renderMode: '2d',
      aspect: idea.aspect,
      targetDurationSec: idea.durationSec,
      grammarId: idea.grammarId,
      language: 'id',
    }));
  };

  const handleApplyQuickIdea3D = (idea: (typeof QUICK_IDEAS_3D)[number]) => {
    stopLiveAudio();
    setIsPlaying(false);
    setPromptInput(idea.prompt);
    setSelectedPresetPromptId('');
    setProject((p) => ({
      ...p,
      renderMode: '3d',
      aspect: idea.aspect,
      targetDurationSec: idea.durationSec,
      language: 'id',
      scene3dConfig: {
        ...(p.scene3dConfig ?? DEFAULT_SCENE_3D_CONFIG),
        worldPreset: idea.worldPreset,
      },
    }));
  };

  const updateScene3DConfig = (patch: Partial<Scene3DConfig>) => {
    const updated: VideoProjectConfig = {
      ...project,
      renderMode: '3d',
      scene3dConfig: {
        ...(project.scene3dConfig ?? DEFAULT_SCENE_3D_CONFIG),
        ...patch,
      },
    };
    setProject(updated);
    if (activeFilmId) {
      void onSaveFilm(updated, activeFilmId, beatAudioMap).catch(() => {});
    }
  };

  const handleLoadPresetPrompt = (idStr: string) => {
    setSelectedPresetPromptId(idStr);
    const found = EXAMPLE_PROMPTS.find((p) => String(p.id) === idStr);
    if (!found) return;
    stopLiveAudio();
    setIsPlaying(false);
    setPromptInput(found.promptEn);
    const parsed = parsePromptToProject(found.promptEn, {
      title: found.titleId,
      grammarId: found.templateTag,
      targetDurationSec: project.targetDurationSec,
    });
    parsed.renderMode = project.renderMode ?? '2d';
    if (parsed.renderMode === '3d') {
      parsed.scene3dConfig = project.scene3dConfig ?? { ...DEFAULT_SCENE_3D_CONFIG };
    }
    setProject(parsed);
    setBeatAudioMap({});
    setStills([]);
    setSelectedBeatIdx(0);
    timeRef.current = 0;
    setCurrentTime(0);
    onNotify(`Ide "${found.titleId}" dimuat — klik Buat Video`);
  };

  const handleGenerateClick = () => {
    const currentMode: RenderMode = project.renderMode ?? '2d';
    const base = parsePromptToProject(promptInput, {
      grammarId: project.grammarId,
      styleId: project.styleId,
      aspect: project.aspect,
      targetDurationSec: project.targetDurationSec,
    });
    base.language = project.language;
    base.voiceName = project.voiceName;
    base.enableSynthAudio = project.enableSynthAudio;
    base.renderMode = currentMode;
    if (currentMode === '3d') {
      base.scene3dConfig = project.scene3dConfig ?? { ...DEFAULT_SCENE_3D_CONFIG };
    }
    void runAiFilmGeneration(promptInput, base);
  };

  // Single-request whole-film AI voice narration
  const handleSynthesizeAllVoice = async () => {
    stopLiveAudio();
    setIsPlaying(false);
    setIsSynthesizingTts(true);
    setTtsError(null);
    setTtsRateLimited(false);

    try {
      const combinedScript = project.beats
        .map((b) => (b.say || b.caption || b.headline).trim())
        .filter(Boolean)
        .join('\n\n');

      if (!combinedScript) {
        throw new Error('Belum ada kalimat narasi yang bisa dibacakan.');
      }

      setTtsProgressLabel('Sedang merekam suara narator AI untuk seluruh adegan...');

      const resp = await fetch('/api/film/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: combinedScript,
          language: project.language,
          voice: project.voiceName,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (resp.status === 429 || data?.code === 'RATE_LIMIT') {
          setTtsRateLimited(true);
        }
        throw new Error(data?.error || 'Gagal membuat suara narator.');
      }

      setTtsProgressLabel('Menyesuaikan durasi tiap adegan dengan suara narator...');
      const splitMap = await splitMasterAudioIntoBeats(
        data.audioBase64,
        data.mimeType || 'audio/wav',
        project.beats
      );

      Object.values(beatAudioMap).forEach((t) => {
        if (t.blobUrl) URL.revokeObjectURL(t.blobUrl);
      });

      setBeatAudioMap(splitMap);
      setBrowserSpeechEnabled(false);
      const updatedProject: VideoProjectConfig = {
        ...project,
        narrationMode: 'narrated',
        beats: project.beats.map((b) => {
          const track = splitMap[b.id];
          if (!track) return b;
          const syncedDur = Math.max(
            2.2,
            Math.min(15.0, Number((track.measuredDurationSec + 0.35).toFixed(1)))
          );
          return { ...b, durationSec: syncedDur };
        }),
      };
      setProject(updatedProject);

      try {
        const savedId = await onSaveFilm(updatedProject, activeFilmId, splitMap);
        if (savedId) onSelectActiveFilmId(savedId);
      } catch {
        // Keep synthesized tracks in studio even if cloud save fails temporarily
      }

      onNotify('Suara narator selesai dibuat dan otomatis disimpan ke proyek');
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Gagal membuat suara narator.');
    } finally {
      setIsSynthesizingTts(false);
      setTtsProgressLabel('');
    }
  };

  const handleSynthesizeSingleBeat = async (beat: FilmBeat) => {
    stopLiveAudio();
    setIsSynthesizingTts(true);
    setTtsError(null);
    setTtsRateLimited(false);
    setTtsProgressLabel(`Merekam ulang suara Adegan ${beat.index}...`);
    try {
      const resp = await fetch('/api/film/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: beat.say || beat.caption,
          language: project.language,
          voice: project.voiceName,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (resp.status === 429 || data?.code === 'RATE_LIMIT') {
          setTtsRateLimited(true);
        }
        throw new Error(data?.error || 'Gagal merekam suara adegan ini.');
      }
      const track = await decodeBase64AudioToTrack(beat.id, data.audioBase64, data.mimeType);
      const nextAudioMap = { ...beatAudioMap, [beat.id]: track };
      setBeatAudioMap(nextAudioMap);
      setBrowserSpeechEnabled(false);
      const measuredDur = Math.max(
        2.2,
        Math.min(15.0, Number((track.measuredDurationSec + 0.4).toFixed(1)))
      );
      const updatedProject: VideoProjectConfig = {
        ...project,
        narrationMode: 'narrated',
        beats: project.beats.map((b) => (b.id === beat.id ? { ...b, durationSec: measuredDur } : b)),
      };
      setProject(updatedProject);
      try {
        const savedId = await onSaveFilm(updatedProject, activeFilmId, nextAudioMap);
        if (savedId) onSelectActiveFilmId(savedId);
      } catch {
        // Keep synthesized track in studio
      }
      onNotify(`Suara Adegan ${beat.index} siap (${track.measuredDurationSec} dtk) dan disimpan`);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Gagal merekam suara adegan.');
    } finally {
      setIsSynthesizingTts(false);
      setTtsProgressLabel('');
    }
  };

  const handleSubmitRevision = async (customInstruction?: string) => {
    const text = (customInstruction ?? revisionInput).trim();
    if (!text) return;

    if (!project.renderScript && project.renderMode !== '3d') {
      setRevisionError('Klik tombol "Buat Video Sekarang" terlebih dahulu sebelum meminta perubahan.');
      return;
    }

    stopLiveAudio();
    setIsPlaying(false);
    setIsRevising(true);
    setRevisionError(null);

    const snapshot = project;
    try {
      const resp = await fetch('/api/film/revise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: text,
          targetDurationSec: project.targetDurationSec,
          renderMode: project.renderMode ?? '2d',
          scene3dConfig: project.scene3dConfig,
          currentFilm: {
            title: project.title,
            aspect: project.aspect,
            language: project.language,
            renderMode: project.renderMode ?? '2d',
            palette,
            beats: project.beats,
            renderScript: project.renderScript || '',
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Perubahan gagal diterapkan.');
      }

      const revised = applyAiFilmResponse(project, data as AiFilmApiResponse, project.sourcePrompt);
      setRevisionHistory((prev) => [
        {
          id: `${Date.now()}`,
          time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          instruction: text,
          previousProject: snapshot,
        },
        ...prev.slice(0, 9),
      ]);
      setProject(revised);
      setRevisionInput('');
      setStills([]);
      setRuntimeScriptError(null);
      timeRef.current = 0;
      setCurrentTime(0);
      startLiveAudioAt(0, revised, beatAudioMap);
      setIsPlaying(true);
      try {
        const savedId = await onSaveFilm(revised, activeFilmId, beatAudioMap);
        onSelectActiveFilmId(savedId);
      } catch {
        // Keep local revision applied
      }
      onNotify('Perubahan video berhasil diterapkan');
    } catch (err) {
      setRevisionError(err instanceof Error ? err.message : 'Gagal menerapkan perubahan.');
    } finally {
      setIsRevising(false);
    }
  };

  const handleUndoRevision = (record: RevisionRecord) => {
    stopLiveAudio();
    setProject(record.previousProject);
    setRevisionHistory((prev) => prev.filter((r) => r.id !== record.id));
    setRuntimeScriptError(null);
    onNotify('Video dikembalikan ke versi sebelumnya');
  };

  const handleApplyManualCode = () => {
    const check = compileRenderScript(codeDraft, project.renderMode ?? '2d');
    if (check.error) {
      setRuntimeScriptError(check.error);
      return;
    }
    setRuntimeScriptError(null);
    setProject((prev) => ({
      ...prev,
      isAiGenerated: true,
      renderScript: codeDraft,
    }));
    onNotify('Kode animasi berhasil diterapkan');
  };

  const handleScrub = (nextSec: number) => {
    stopLiveAudio();
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(totalDuration, nextSec));
    timeRef.current = clamped;
    setCurrentTime(clamped);
    const loc = locateBeatAtTime(project.beats, clamped);
    setSelectedBeatIdx(loc.beatIdx);
  };

  const jumpToBeat = (beatIdx: number) => {
    stopLiveAudio();
    setIsPlaying(false);
    let acc = 0;
    for (let i = 0; i < beatIdx; i++) {
      acc += project.beats[i]?.durationSec ?? 3;
    }
    setSelectedBeatIdx(beatIdx);
    timeRef.current = acc + 0.08;
    setCurrentTime(acc + 0.08);
  };

  const updateBeat = (idx: number, patch: Partial<FilmBeat>) => {
    setProject((prev) => ({
      ...prev,
      beats: prev.beats.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const addBeat = () => {
    setProject((prev) => {
      const nextNum = prev.beats.length + 1;
      const newBeat: FilmBeat = {
        id: `beat-${Date.now()}`,
        index: nextNum,
        headline: prev.language === 'id' ? `Adegan ${nextNum}` : `Scene ${nextNum}`,
        say:
          prev.language === 'id'
            ? 'Tulis kalimat yang ingin diucapkan narator pada bagian ini.'
            : 'Write the narration sentence for this scene.',
        caption:
          prev.language === 'id'
            ? `Adegan ${nextNum}: Poin penting tambahan.`
            : `Scene ${nextNum}: Additional key point.`,
        callout: `0${nextNum}`,
        visualType: 'evidence-card',
        durationSec: 4.0,
      };
      return { ...prev, beats: [...prev.beats, newBeat] };
    });
    setSelectedBeatIdx(project.beats.length);
  };

  const removeBeat = (idx: number) => {
    if (project.beats.length <= 2) return;
    setProject((prev) => ({
      ...prev,
      beats: prev.beats
        .filter((_, i) => i !== idx)
        .map((b, i) => ({ ...b, index: i + 1 })),
    }));
    setSelectedBeatIdx((prev) => Math.max(0, Math.min(prev, project.beats.length - 2)));
  };

  const moveBeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.beats.length) return;
    setProject((prev) => {
      const copy = [...prev.beats];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return {
        ...prev,
        beats: copy.map((b, i) => ({ ...b, index: i + 1 })),
      };
    });
    setSelectedBeatIdx(target);
  };

  const handleCaptureStills = () => {
    const captured = captureBeatStills(project, compiled.fn);
    setStills(captured);
    onNotify(`${captured.length} gambar cuplikan adegan berhasil diambil`);
  };

  const transcodeWebmToMp4 = async (
    webmBlob: Blob
  ): Promise<{ blobUrl: string; sizeBytes: number }> => {
    setIsTranscodingMp4(true);
    setMp4TranscodeStage('Menyiapkan konversi ke MP4...');
    try {
      // 1. Create server export session (unlimited file size / duration)
      const initResp = await fetch('/api/film/export-mp4/init', {
        method: 'POST',
      });
      const initData = await initResp.json().catch(() => ({}));
      if (!initResp.ok || !initData?.jobId) {
        throw new Error(initData?.error || 'Gagal memulai konversi MP4.');
      }
      const jobId = String(initData.jobId);

      // 2. Upload WebM in 8 MB chunks so proxy/server limits are never hit even for long videos
      const CHUNK_SIZE = 8 * 1024 * 1024;
      const totalChunks = Math.max(1, Math.ceil(webmBlob.size / CHUNK_SIZE));
      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(webmBlob.size, start + CHUNK_SIZE);
        const slice = webmBlob.slice(start, end);
        setMp4TranscodeStage(
          totalChunks > 1
            ? `Mengunggah data video bagian ${i + 1} dari ${totalChunks}...`
            : 'Mengunggah data video untuk konversi MP4...'
        );
        const chunkResp = await fetch(
          `/api/film/export-mp4/chunk?jobId=${encodeURIComponent(jobId)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/octet-stream' },
            body: slice,
          }
        );
        if (!chunkResp.ok) {
          const chunkErr = await chunkResp.json().catch(() => ({}));
          throw new Error(
            chunkErr?.error || `Gagal mengunggah potongan video (${chunkResp.status}).`
          );
        }
      }

      // 3. Kick off background FFmpeg H.264/AAC transcode and poll until ready (no proxy timeout)
      setMp4TranscodeStage('Mengonversi video ke MP4 (H.264/AAC)...');
      const finResp = await fetch('/api/film/export-mp4/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, fps: project.fps || 30 }),
      });
      const finData = await finResp.json().catch(() => ({}));
      if (!finResp.ok) {
        throw new Error(
          finData?.error || `Gagal memulai konversi ke MP4 (kode ${finResp.status}).`
        );
      }

      if (finData?.downloadUrl) {
        return {
          blobUrl: String(finData.downloadUrl),
          sizeBytes: Number(finData.sizeBytes) || 0,
        };
      }

      const statusUrl = String(finData?.statusUrl || `/api/film/export-mp4/status/${jobId}`);
      const startedAt = Date.now();
      while (true) {
        await new Promise((r) => setTimeout(r, 1200));
        const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        setMp4TranscodeStage(`Mengonversi video ke MP4 (H.264/AAC)... (${elapsedSec} dtk)`);

        const stResp = await fetch(statusUrl, { cache: 'no-store' });
        const stData = await stResp.json().catch(() => ({}));
        if (!stResp.ok || stData?.status === 'error') {
          throw new Error(
            stData?.error || `Gagal menyimpan ke MP4 (kode ${stResp.status}).`
          );
        }
        if (stData?.status === 'done' && stData?.downloadUrl) {
          return {
            blobUrl: String(stData.downloadUrl),
            sizeBytes: Number(stData.sizeBytes) || 0,
          };
        }
      }
    } finally {
      setIsTranscodingMp4(false);
      setMp4TranscodeStage('');
    }
  };

  const handleStartRender = async (targetFormat: 'mp4' | 'webm') => {
    stopLiveAudio();
    setRenderError(null);
    setRenderTargetFormat(targetFormat);
    setIsPlaying(false);
    setRenderInfo({ progress: 0, frame: 0, totalFrames: 0, sec: 0 });
    setMp4TranscodeStage('');
    setIsRendering(true);
    setRenderedVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });
    setRenderedMp4((prev) => {
      if (prev && prev.blobUrl.startsWith('blob:')) URL.revokeObjectURL(prev.blobUrl);
      return null;
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (targetFormat === 'mp4') {
        const mp4Res = await renderProjectToHqMp4(
          project,
          beatAudioMap,
          compiled.fn,
          (info) => {
            setRenderInfo(info);
            timeRef.current = info.sec;
            setCurrentTime(info.sec);
          },
          (stage) => {
            setMp4TranscodeStage(stage);
          },
          controller.signal
        );
        setRenderedMp4(mp4Res);
        onNotify('Video MP4 Full HD jernih selesai diproses dan siap diunduh');
      } else {
        const result = await renderProjectToWebM(
          project,
          beatAudioMap,
          compiled.fn,
          (info) => {
            setRenderInfo(info);
            timeRef.current = info.sec;
            setCurrentTime(info.sec);
          },
          controller.signal
        );
        setRenderedVideo({ ...result, format: 'webm' });
        onNotify('Video WebM selesai diproses dan siap diunduh');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses video.';
      setRenderError(msg);
    } finally {
      setIsRendering(false);
      setMp4TranscodeStage('');
      abortRef.current = null;
    }
  };

  const handleConvertExistingToMp4 = async () => {
    if (!renderedVideo) return;
    setRenderError(null);
    try {
      const mp4Res = await transcodeWebmToMp4(renderedVideo.blob);
      setRenderedMp4((prev) => {
        if (prev && prev.blobUrl.startsWith('blob:')) URL.revokeObjectURL(prev.blobUrl);
        return mp4Res;
      });
      onNotify('Video MP4 siap diunduh');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengonversi ke MP4.';
      setRenderError(msg);
    }
  };

  const handleManualSaveLibrary = async () => {
    setIsSavingLibrary(true);
    try {
      const savedId = await onSaveFilm(project, activeFilmId, beatAudioMap);
      onSelectActiveFilmId(savedId);
      onNotify(
        activeFilmId
          ? 'Perubahan, suara narator & musik disimpan ke Library'
          : 'Video & audio disimpan ke Library'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan video.';
      setGenerateError(msg);
    } finally {
      setIsSavingLibrary(false);
    }
  };

  const handleDownloadHtml = () => {
    const html = generateStandaloneHtml(project);
    const slug =
      project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'video';
    downloadTextFile(`${slug}.html`, html, 'text/html;charset=utf-8');
    onNotify('File index.html berhasil diunduh');
  };

  const handleDownloadBeatsJson = () => {
    const { beatsJson } = generateBeatsAndTimelineJson(project);
    downloadTextFile('beats.json', beatsJson, 'application/json;charset=utf-8');
    onNotify('File beats.json berhasil diunduh');
  };

  const handleDownloadTimelineJson = () => {
    const { timelineJson } = generateBeatsAndTimelineJson(project);
    downloadTextFile('timeline.json', timelineJson, 'application/json;charset=utf-8');
    onNotify('File timeline.json berhasil diunduh');
  };

  const busy = isGeneratingFilm || isRevising || isRendering || isTranscodingMp4;
  const activeBeat = project.beats[selectedBeatIdx] ?? project.beats[0];
  const playingBeatLoc = locateBeatAtTime(project.beats, currentTime);
  const allGatesPassed = gates.every((g) => g.status === 'Lolos');
  const slugName =
    project.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'video-pulupulu';

  const is3DMode = project.renderMode === '3d';
  const activeScene3dConfig: Scene3DConfig = project.scene3dConfig ?? DEFAULT_SCENE_3D_CONFIG;

  return (
    <div className="space-y-8 pb-16">
      {/* ================================================================= */}
      {/* LANGKAH 1: TULIS IDE VIDEO (RAMAH PENGGUNA AWAM)                  */}
      {/* ================================================================= */}
      <section className="bg-[#11131A] border border-white/[0.09] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
              {is3DMode
                ? 'Buat Video Animasi 3D dari Ide Anda'
                : 'Buat Video Animasi dari Ide Anda'}
            </h1>
            <p className="text-sm text-[#9AA1B2]">
              {is3DMode
                ? 'Pilih salah satu dari 5 Gaya 3D dan tulis topik apa saja — AI otomatis menyusun animasi 3D yang hidup dengan fisika gerak halus, kamera sinematik, dan subtitle tebal.'
                : 'Cukup jelaskan isi video dengan bahasa sehari-hari, pilih bentuk layar dan durasi, lalu klik tombol buat video.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Segmented Mode Video Switcher: 2D Motion | Video 3D */}
            <div
              role="group"
              aria-label="Pilih mode video"
              className="inline-flex items-center gap-1 p-1 bg-[#090A0E] border border-white/[0.1] rounded-lg"
            >
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchRenderMode('2d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  !is3DMode
                    ? 'bg-[#202432] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>2D Motion</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchRenderMode('3d')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  is3DMode
                    ? 'bg-[#F05A28] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>Video 3D</span>
              </button>
            </div>

            {!is3DMode && (
              <select
                aria-label="Pilih contoh ide lainnya"
                value={selectedPresetPromptId}
                onChange={(e) => handleLoadPresetPrompt(e.target.value)}
                disabled={busy}
                className="bg-[#090A0E] border border-white/[0.12] rounded-lg px-3 py-2 text-xs text-[#D2D6E0] sm:max-w-[220px] focus:outline-none focus:border-[#F05A28]"
              >
                <option value="">Inspirasi lain (41 contoh)...</option>
                {EXAMPLE_PROMPTS.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.titleId}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Quick Indonesian Starter Ideas (switches cleanly between 2D and 3D trending ideas) */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#7F8799] mr-1">
            {is3DMode ? 'Contoh topik 3D:' : 'Coba cepat:'}
          </span>
          {is3DMode
            ? QUICK_IDEAS_3D.map((idea) => (
                <button
                  key={idea.label}
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyQuickIdea3D(idea)}
                  className="px-3 py-1.5 text-xs text-[#D2D6E0] hover:text-white bg-[#171A23] hover:bg-[#222736] border border-white/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {idea.label}
                </button>
              ))
            : QUICK_IDEAS.map((idea) => (
                <button
                  key={idea.label}
                  type="button"
                  disabled={busy}
                  onClick={() => handleApplyQuickIdea(idea)}
                  className="px-3 py-1.5 text-xs text-[#D2D6E0] hover:text-white bg-[#171A23] hover:bg-[#222736] border border-white/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {idea.label}
                </button>
              ))}
        </div>

        {/* Natural Language Prompt Box */}
        <div className="space-y-4">
          {/* Interactive Gaya 3D Selector when in 3D Mode */}
          {is3DMode && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#D2D6E0]">Gaya 3D</span>
                <span className="text-xs text-[#7F8799]">
                  {
                    SCENE_3D_ART_STYLES.find((s) => s.id === activeScene3dConfig.artStyle)
                      ?.description
                  }
                </span>
              </div>
              <div
                role="group"
                aria-label="Pilih Gaya 3D"
                className="flex flex-wrap items-center gap-1.5 p-1 bg-[#090A0E] border border-white/[0.08] rounded-lg w-fit max-w-full"
              >
                {SCENE_3D_ART_STYLES.map((style) => {
                  const active = activeScene3dConfig.artStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      disabled={busy}
                      title={style.description}
                      onClick={() =>
                        updateScene3DConfig({ artStyle: style.id as Scene3DArtStyle })
                      }
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'bg-[#F05A28] text-white'
                          : 'text-[#9AA1B2] hover:text-white hover:bg-[#171A23]'
                      }`}
                    >
                      {style.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            rows={3}
            value={promptInput}
            disabled={busy}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={
              is3DMode
                ? 'Contoh: Buatkan video 3D cerita kucing oranye yang berpetualang di taman kota, atau cara memangkas tunas tanaman, atau miniatur kamar kerja isometrik...'
                : 'Contoh: Buatkan video penjelasan tentang cara kerja panel surya di atap rumah dengan gambar matahari, panel biru, dan lampu menyala...'
            }
            className="w-full bg-[#090A0E] border border-white/[0.14] rounded-lg px-4 py-3.5 text-sm leading-relaxed text-white placeholder:text-[#6E7688] focus:outline-none focus:border-[#F05A28] resize-none"
          />

          {/* Friendly Settings Row: Ukuran Layar · Durasi · Bahasa + 1 Primary Button */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap items-center gap-4">
              {/* Ukuran Layar */}
              <div className="space-y-1.5">
                <span className="block text-xs text-[#9AA1B2]">Ukuran Layar</span>
                <div className="inline-flex items-center gap-1 p-1 bg-[#090A0E] border border-white/[0.08] rounded-lg">
                  {ASPECT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = project.aspect === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busy}
                        title={`${opt.label} (${opt.hint})`}
                        onClick={() => setProject((p) => ({ ...p, aspect: opt.id }))}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                          active
                            ? 'bg-[#202432] text-white'
                            : 'text-[#9AA1B2] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Durasi Video */}
              <div className="space-y-1.5">
                <span className="block text-xs text-[#9AA1B2]">Durasi Video</span>
                <div className="inline-flex items-center gap-1 p-1 bg-[#090A0E] border border-white/[0.08] rounded-lg">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset.sec}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setProject((p) => ({ ...p, targetDurationSec: preset.sec }))
                      }
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                        project.targetDurationSec === preset.sec
                          ? 'bg-[#202432] text-white'
                          : 'text-[#9AA1B2] hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bahasa */}
              <div className="space-y-1.5">
                <span className="block text-xs text-[#9AA1B2]">Bahasa</span>
                <div className="inline-flex items-center gap-1 p-1 bg-[#090A0E] border border-white/[0.08] rounded-lg">
                  {(
                    [
                      { id: 'id', label: 'Indonesia' },
                      { id: 'en', label: 'Inggris' },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      disabled={busy}
                      onClick={() => setProject((p) => ({ ...p, language: lang.id }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                        project.language === lang.id
                          ? 'bg-[#202432] text-white'
                          : 'text-[#9AA1B2] hover:text-white'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Single Dominant Primary CTA */}
            <button
              type="button"
              disabled={busy || !promptInput.trim()}
              onClick={handleGenerateClick}
              className="xl:self-end inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isGeneratingFilm ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{is3DMode ? 'Sedang Membuat Video 3D...' : 'Sedang Membuat Video...'}</span>
                </>
              ) : (
                <>
                  {is3DMode ? <Box className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  <span>{is3DMode ? 'Buat Video 3D Sekarang' : 'Buat Video Sekarang'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Status / Error Feedback */}
        {(isGeneratingFilm || isSynthesizingTts) && (
          <div className="bg-[#090A0E] border border-white/[0.08] rounded-lg px-4 py-3 flex items-center gap-3 text-xs text-[#ECEEF2]">
            <Loader2 className="w-4 h-4 animate-spin text-[#F05A28] shrink-0" />
            <span>{isGeneratingFilm ? generateStage : ttsProgressLabel}</span>
          </div>
        )}

        {generateError && (
          <div className="bg-[#231214] border border-[#DC2626]/40 rounded-lg p-3.5 text-xs text-[#FCA5A5] flex items-start justify-between gap-3">
            <span>{generateError}</span>
            <button
              type="button"
              onClick={handleGenerateClick}
              className="text-white underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* LANGKAH 2 & 3: PRATINJAU VIDEO + SUARA + UNDUH MP4 + EDITOR       */}
      {/* ================================================================= */}
      <div ref={previewSectionRef} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Video Player, Audio Narration & Download MP4 */}
        <div className="xl:col-span-7 space-y-5">
          {/* Video Preview Card (switches seamlessly into Full-Screen Theater Mode) */}
          <div
            ref={previewCardRef}
            className={
              isPreviewFullscreen
                ? 'fixed inset-0 z-50 bg-[#050608] flex flex-col overflow-hidden'
                : 'bg-[#11131A] border border-white/[0.09] rounded-xl overflow-hidden'
            }
          >
            {/* Compact Title Strip */}
            <div
              className={`px-5 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-2 ${
                isPreviewFullscreen ? 'bg-[#0B0C11]/95 shrink-0' : ''
              }`}
            >
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white truncate">{project.title}</h2>
                <p className="text-xs text-[#9AA1B2]">
                  {is3DMode && (
                    <>
                      <span className="text-[#F05A28] font-medium">
                        3D · {getScene3DArtStyleLabel(activeScene3dConfig.artStyle)}
                      </span>{' '}
                      ·{' '}
                    </>
                  )}
                  {project.beats.length} adegan · {formatSec(totalDuration)} ·{' '}
                  {isPreviewFullscreen
                    ? 'Tekan Esc untuk keluar dari layar penuh'
                    : project.isAiGenerated
                      ? 'Siap diputar & diunduh'
                      : is3DMode
                        ? 'Pratinjau 3D aktif · tulis topik Anda lalu klik Buat Video 3D'
                        : 'Klik "Buat Video Sekarang" di atas'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isPreviewFullscreen && (
                  <button
                    type="button"
                    disabled={busy || isSavingLibrary}
                    onClick={() => void handleManualSaveLibrary()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5 text-[#F05A28]" />
                    <span>
                      {isSavingLibrary
                        ? 'Menyimpan...'
                        : activeFilmId
                          ? 'Simpan Perubahan'
                          : 'Simpan ke Library'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleTogglePreviewFullscreen}
                  title={isPreviewFullscreen ? 'Tutup layar penuh (Esc)' : 'Tampilkan layar penuh'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.12] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPreviewFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5 text-[#F05A28]" />
                      <span>Tutup Layar Penuh</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5 text-[#F05A28]" />
                      <span>Layar Penuh</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Canvas Stage */}
            <div
              className={`relative bg-[#07080B] flex items-center justify-center ${
                isPreviewFullscreen
                  ? 'flex-1 min-h-0 p-3 sm:p-6 bg-black'
                  : 'p-4 sm:p-5 min-h-[360px]'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={dims.width}
                height={dims.height}
                onClick={handleTogglePlay}
                className={
                  isPreviewFullscreen
                    ? 'w-full h-full object-contain cursor-pointer'
                    : `rounded-lg border border-white/[0.1] bg-black cursor-pointer ${
                        project.aspect === '16:9'
                          ? 'w-full max-w-[760px] aspect-video'
                          : project.aspect === '9:16'
                            ? 'h-[480px] sm:h-[540px] max-w-full aspect-[9/16]'
                            : 'w-[360px] sm:w-[440px] max-w-full aspect-square'
                      }`
                }
              />

              {/* Centered Play Hint when Paused */}
              {!isPlaying && !isGeneratingFilm && !isRevising && !isRendering && (
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label="Putar pratinjau video"
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-[#090A0E]/80 hover:bg-[#F05A28] border border-white/25 flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  <Play className="w-6 h-6 ml-0.5 fill-current" />
                </button>
              )}

              {/* Quick Corner Fullscreen Toggle on Stage */}
              {!isGeneratingFilm && !isRevising && (
                <button
                  type="button"
                  onClick={handleTogglePreviewFullscreen}
                  aria-label={
                    isPreviewFullscreen ? 'Keluar dari layar penuh' : 'Pratinjau layar penuh'
                  }
                  title={isPreviewFullscreen ? 'Keluar dari layar penuh (Esc)' : 'Layar penuh'}
                  className="absolute bottom-3 right-3 p-2 rounded-md bg-[#090A0E]/80 hover:bg-[#171A23] border border-white/[0.14] text-[#ECEEF2] hover:text-white transition-colors cursor-pointer"
                >
                  {isPreviewFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              )}

              {(isGeneratingFilm || isRevising) && (
                <div className="absolute inset-0 bg-[#090A0E]/85 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Loader2 className="w-8 h-8 animate-spin text-[#F05A28]" />
                  <p className="text-sm font-semibold text-white">
                    {isRevising
                      ? 'Sedang mengubah video sesuai permintaan Anda...'
                      : generateStage || 'Sedang membuat video animasi...'}
                  </p>
                  <p className="text-xs text-[#9AA1B2] max-w-sm">
                    Mohon tunggu sebentar, ilustrasi dan gerakan setiap adegan sedang disiapkan.
                  </p>
                </div>
              )}
            </div>

            {/* Clean Player Controls */}
            <div
              className={`p-4 sm:p-5 space-y-3 border-t border-white/[0.07] ${
                isPreviewFullscreen ? 'bg-[#0B0C11]/95 shrink-0' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleTogglePlay}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRestart}
                    title="Putar dari awal"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#D2D6E0] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ulang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !previewAudioEnabled;
                      setPreviewAudioEnabled(next);
                      if (!next) stopLiveAudio();
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                      previewAudioEnabled
                        ? 'bg-[#171A23] border-white/[0.12] text-white'
                        : 'bg-[#090A0E] border-white/[0.06] text-[#6E7688]'
                    }`}
                  >
                    {previewAudioEnabled ? (
                      <Volume2 className="w-3.5 h-3.5 text-[#F05A28]" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {previewAudioEnabled ? 'Suara Nyala' : 'Bisu'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePreviewFullscreen}
                    title={isPreviewFullscreen ? 'Keluar layar penuh (Esc)' : 'Pratinjau layar penuh'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#D2D6E0] hover:text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPreviewFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5 text-[#F05A28]" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5 text-[#F05A28]" />
                    )}
                    <span className="hidden sm:inline">
                      {isPreviewFullscreen ? 'Keluar' : 'Layar Penuh'}
                    </span>
                  </button>
                </div>

                <div className="font-mono tabular-nums text-xs text-[#ECEEF2]">
                  <span>{formatSec(currentTime)}</span>
                  <span className="text-[#6E7688]"> / {formatSec(totalDuration)}</span>
                  <span className="text-[#9AA1B2] ml-2">
                    · Adegan {playingBeatLoc.beat.index}
                  </span>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.05}
                value={Math.min(totalDuration, currentTime)}
                disabled={busy}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                aria-label="Geser waktu video"
                className="studio-scrubber w-full"
              />

              {/* Scene Jump Bar */}
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {project.beats.map((b, idx) => {
                  const isCurrent = playingBeatLoc.beatIdx === idx;
                  const hasVoice = Boolean(beatAudioMap[b.id]);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      disabled={busy}
                      onClick={() => jumpToBeat(idx)}
                      className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isCurrent
                          ? 'bg-[#202432] border-[#F05A28] text-white font-medium'
                          : 'bg-[#090A0E] border-white/[0.08] text-[#9AA1B2] hover:text-white'
                      }`}
                    >
                      Adegan {b.index}
                      {hasVoice ? ' · Suara' : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Runtime Error Quick-Fix Banner (Simple wording) */}
          {runtimeScriptError && (
            <div className="bg-[#231214] border border-[#DC2626]/40 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <p className="font-medium text-[#FCA5A5]">
                  Ada kendala tampilan pada salah satu adegan.
                </p>
                <p className="text-[#FECACA]/80">
                  Klik tombol di samping agar AI langsung memperbaikinya secara otomatis.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleSubmitRevision(
                    `Perbaiki galat runtime JavaScript Canvas berikut tanpa menghilangkan ilustrasi adegannya: ${runtimeScriptError}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#EF4444] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Perbaiki Otomatis</span>
              </button>
            </div>
          )}

          {/* Audio & Export Action Card (Langkah 2 & 3) */}
          <div className="bg-[#11131A] border border-white/[0.09] rounded-xl p-5 space-y-5">
            {/* Step 2: Tambah Suara Narator */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-white">
                  Suara Narator &amp; Musik Latar
                </h3>
                <p className="text-xs text-[#9AA1B2]">
                  {synthesizedCount > 0
                    ? `Suara narator aktif untuk ${synthesizedCount} adegan dan musik latar otomatis mengecil saat narator berbicara.`
                    : 'Tambahkan suara narator otomatis sesuai naskah video Anda.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const nextEnabled = !project.enableSynthAudio;
                    const updated: VideoProjectConfig = {
                      ...project,
                      enableSynthAudio: nextEnabled,
                    };
                    setProject(updated);
                    if (isPlaying) {
                      startLiveAudioAt(timeRef.current, updated, beatAudioMap);
                    }
                    if (activeFilmId) {
                      void onSaveFilm(updated, activeFilmId, beatAudioMap).catch(() => {});
                    }
                    onNotify(nextEnabled ? 'Musik latar diaktifkan & disimpan' : 'Musik latar dimatikan & disimpan');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    project.enableSynthAudio
                      ? 'bg-[#171A23] hover:bg-[#232836] border-white/[0.14] text-white'
                      : 'bg-[#090A0E] hover:bg-[#171A23] border-white/[0.08] text-[#9AA1B2]'
                  }`}
                >
                  {project.enableSynthAudio ? (
                    <Volume2 className="w-3.5 h-3.5 text-[#16A34A]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-[#6E7688]" />
                  )}
                  <span>{project.enableSynthAudio ? 'Musik Aktif' : 'Musik Mati'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy || isSynthesizingTts}
                  onClick={handleSynthesizeAllVoice}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.14] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {isSynthesizingTts ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F05A28]" />
                      <span>Membuat Suara...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#F05A28]" />
                      <span>
                        {synthesizedCount > 0 ? 'Buat Ulang Suara' : 'Tambahkan Suara Narator'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {ttsError && (
              <div className="bg-[#231214] border border-[#DC2626]/40 rounded-lg p-3.5 text-xs text-[#FCA5A5] space-y-2.5">
                <p className="leading-relaxed">{ttsError}</p>
                {ttsRateLimited && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBrowserSpeechEnabled(true);
                        setPreviewAudioEnabled(true);
                        setTtsError(null);
                        setTtsRateLimited(false);
                        onNotify('Suara Browser gratis diaktifkan — klik Putar untuk mendengarkan');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#171A23] hover:bg-[#222736] border border-white/[0.15] rounded-md whitespace-nowrap cursor-pointer"
                    >
                      Pakai Suara Browser (Gratis)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBrowserSpeechEnabled(false);
                        setProject((p) => ({
                          ...p,
                          narrationMode: 'music-only',
                          enableSynthAudio: true,
                        }));
                        setTtsError(null);
                        setTtsRateLimited(false);
                        onNotify('Mode Musik Latar Saja aktif — video siap diunduh');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#ECEEF2] hover:bg-white/[0.06] border border-white/[0.12] rounded-md whitespace-nowrap cursor-pointer"
                    >
                      Pakai Musik Saja
                    </button>
                  </div>
                )}
              </div>
            )}

            {browserSpeechEnabled && Object.keys(beatAudioMap).length === 0 && (
              <div className="bg-[#090A0E] border border-white/[0.08] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B2B9C8]">
                <span>
                  <strong className="text-white">Suara Browser gratis</strong> sedang aktif untuk
                  pratinjau.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    stopLiveAudio();
                    setBrowserSpeechEnabled(false);
                  }}
                  className="text-xs text-[#9AA1B2] hover:text-white underline cursor-pointer"
                >
                  Matikan
                </button>
              </div>
            )}

            {/* Step 3: Unduh Video MP4 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className="text-sm font-semibold text-white">Unduh Video Siap Pakai</h3>
                <p className="text-xs text-[#9AA1B2]">
                  Format MP4 bisa langsung diputar dan dibagikan ke WhatsApp, Instagram, atau YouTube.
                </p>
              </div>

              {!isRendering && !isTranscodingMp4 ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy || Boolean(compiled.error)}
                    onClick={() => void handleStartRender('mp4')}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    <span>Export MP4</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy || Boolean(compiled.error)}
                    onClick={() => void handleStartRender('webm')}
                    className="inline-flex items-center justify-center px-3.5 py-2.5 text-xs font-medium text-[#D2D6E0] hover:text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <span>WebM</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isTranscodingMp4}
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#EF4444] rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{isTranscodingMp4 ? 'Menyimpan MP4...' : 'Batalkan'}</span>
                </button>
              )}
            </div>

            {(isRendering || isTranscodingMp4) && (
              <div className="bg-[#090A0E] border border-white/[0.08] rounded-lg p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="text-[#ECEEF2] font-medium inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F05A28]" />
                    <span>
                      {mp4TranscodeStage
                        ? mp4TranscodeStage
                        : isTranscodingMp4
                        ? 'Tahap akhir: menyimpan ke format MP4...'
                        : `Merekam video ${renderTargetFormat.toUpperCase()}...`}
                    </span>
                  </span>
                  {!isTranscodingMp4 && (
                    <span className="font-mono tabular-nums text-[#F05A28] shrink-0">
                      {Math.round(renderInfo.progress * 100)}%
                    </span>
                  )}
                </div>
                <div className="h-2 bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#F05A28] transition-[width] duration-150"
                    style={{
                      width: `${isTranscodingMp4 ? 100 : Math.round(renderInfo.progress * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {renderError && (
              <div className="bg-[#231214] border border-[#DC2626]/40 rounded-lg p-3.5 text-xs text-[#FCA5A5]">
                {renderError}
              </div>
            )}

            {(renderedMp4 || renderedVideo) && (
              <div className="bg-[#090A0E] border border-[#16A34A]/40 rounded-lg p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#16A34A] font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {renderedMp4
                        ? `Video MP4 siap (${(renderedMp4.sizeBytes / (1024 * 1024)).toFixed(2)} MB)`
                        : `Video WebM siap (${((renderedVideo?.sizeBytes ?? 0) / (1024 * 1024)).toFixed(2)} MB)`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleOpenExportedFullscreen}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.12] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-[#F05A28]" />
                      <span>Layar Penuh</span>
                    </button>
                    {renderedMp4 ? (
                      <a
                        href={
                          renderedMp4.blobUrl.startsWith('/api/')
                            ? `${renderedMp4.blobUrl}?download=1&name=${encodeURIComponent(slugName)}`
                            : renderedMp4.blobUrl
                        }
                        download={`${slugName}.mp4`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#16A34A] hover:bg-[#15803D] rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Simpan File MP4</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={isTranscodingMp4}
                        onClick={() => void handleConvertExistingToMp4()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Ubah ke MP4</span>
                      </button>
                    )}
                    {renderedVideo && (
                      <a
                        href={renderedVideo.blobUrl}
                        download={`${slugName}.webm`}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.12] rounded-md whitespace-nowrap shrink-0"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>WebM</span>
                      </a>
                    )}
                  </div>
                </div>
                <video
                  ref={exportedVideoRef}
                  src={renderedMp4 ? renderedMp4.blobUrl : renderedVideo?.blobUrl}
                  controls
                  className="w-full max-h-[320px] rounded border border-white/[0.1] bg-black"
                />
              </div>
            )}

            {/* Full-Viewport Fallback Modal for Exported Video */}
            {isExportedFullscreen && (renderedMp4 || renderedVideo) && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Pratinjau layar penuh ${project.title}`}
                className="fixed inset-0 z-50 bg-black/95 flex flex-col"
              >
                <div className="px-5 py-3.5 bg-[#0B0C11] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{project.title}</p>
                    <p className="text-xs text-[#9AA1B2]">
                      Hasil Ekspor {renderedMp4 ? 'MP4' : 'WebM'} · Tekan Esc untuk menutup
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsExportedFullscreen(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.14] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Tutup</span>
                  </button>
                </div>
                <div className="flex-1 min-h-0 p-4 sm:p-6 flex items-center justify-center">
                  <video
                    src={renderedMp4 ? renderedMp4.blobUrl : renderedVideo?.blobUrl}
                    controls
                    autoPlay
                    className="max-w-full max-h-full rounded-lg bg-black"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Friendly 3-Tab Editor */}
        <aside className="xl:col-span-5 bg-[#11131A] border border-white/[0.09] rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#090A0E] border border-white/[0.08] rounded-lg">
            {(
              [
                { id: 'revise', label: 'Ubah via Chat', icon: MessageSquare },
                { id: 'scenes', label: 'Edit Adegan', icon: Layers },
                { id: 'style', label: 'Gaya & Suara', icon: Palette },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEditorTab(tab.id)}
                  className={`inline-flex items-center justify-center gap-1.5 px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    editorTab === tab.id
                      ? 'bg-[#202432] text-white'
                      : 'text-[#9AA1B2] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ====== TAB 1: UBAH VIA CHAT ====== */}
          {editorTab === 'revise' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-white">
                  Minta Perubahan dengan Bahasa Biasa
                </h3>
                <p className="text-xs text-[#9AA1B2] leading-relaxed">
                  Ingin ubah warna, gaya gambar, ukuran tulisan, atau gerakan di adegan tertentu?
                  Tulis saja di bawah ini.
                </p>
              </div>

              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  disabled={busy}
                  value={revisionInput}
                  onChange={(e) => setRevisionInput(e.target.value)}
                  placeholder={
                    is3DMode
                      ? 'Contoh: Dekatkan kamera ke objek 3D utama, ubah latar jadi studio bersih, dan buat karakter melompat lebih ceria...'
                      : 'Contoh: Di Adegan 2 buat gambarnya lebih besar dan ubah warna latarnya jadi biru malam...'
                  }
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-[#6E7688] focus:outline-none focus:border-[#F05A28] resize-none"
                />
                <button
                  type="button"
                  disabled={busy || !revisionInput.trim()}
                  onClick={() => void handleSubmitRevision()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isRevising ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menerapkan Perubahan...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Terapkan Perubahan</span>
                    </>
                  )}
                </button>
              </div>

              {revisionError && (
                <div className="bg-[#231214] border border-[#DC2626]/40 rounded-lg p-3 text-xs text-[#FCA5A5]">
                  {revisionError}
                </div>
              )}

              <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                <p className="text-xs text-[#7F8799]">Contoh perintah cepat</p>
                <div className="space-y-1.5">
                  {(is3DMode ? QUICK_REVISIONS_3D : QUICK_REVISIONS).map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      disabled={busy}
                      onClick={() => setRevisionInput(sug)}
                      className="w-full text-left px-3 py-2 text-xs text-[#C6CCD9] hover:text-white bg-[#090A0E] hover:bg-[#171A23] border border-white/[0.07] rounded-md transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              </div>

              {revisionHistory.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-white/[0.07]">
                  <p className="text-xs text-[#7F8799]">
                    Riwayat perubahan ({revisionHistory.length})
                  </p>
                  <div className="divide-y divide-white/[0.06] max-h-[180px] overflow-y-auto">
                    {revisionHistory.map((rec) => (
                      <div
                        key={rec.id}
                        className="py-2.5 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="text-[#ECEEF2] line-clamp-2">{rec.instruction}</p>
                          <p className="font-mono text-[10px] text-[#7F8799] mt-0.5">{rec.time}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUndoRevision(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-[#D2D6E0] hover:text-white bg-[#171A23] border border-white/[0.08] rounded shrink-0 cursor-pointer"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Kembalikan</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ====== TAB 2: EDIT ADEGAN ====== */}
          {editorTab === 'scenes' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#9AA1B2]">
                  {project.beats.length} adegan · Total {formatSec(totalDuration)}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={addBeat}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Adegan</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
                {project.beats.map((b, idx) => {
                  const isSel = idx === selectedBeatIdx;
                  const track = beatAudioMap[b.id];
                  return (
                    <div
                      key={b.id}
                      onClick={() => jumpToBeat(idx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') jumpToBeat(idx);
                      }}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border text-xs transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#171A23] border-[#F05A28] text-white'
                          : 'bg-[#090A0E] border-white/[0.07] text-[#B2B9C8] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono tabular-nums text-[11px] text-[#F05A28]">
                          {String(b.index).padStart(2, '0')}
                        </span>
                        <span className="truncate font-medium">{b.headline}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-mono tabular-nums text-[11px] text-[#7F8799] mr-1">
                          {b.durationSec} dtk{track ? ' · Suara' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBeat(idx, -1);
                          }}
                          disabled={idx === 0 || busy}
                          title="Naikkan urutan"
                          className="p-1 text-[#7F8799] hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveBeat(idx, 1);
                          }}
                          disabled={idx === project.beats.length - 1 || busy}
                          title="Turunkan urutan"
                          className="p-1 text-[#7F8799] hover:text-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeBeat(idx);
                          }}
                          disabled={project.beats.length <= 2 || busy}
                          title="Hapus adegan"
                          className="p-1 text-[#7F8799] hover:text-[#EF4444] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {activeBeat && (
                <div className="space-y-3.5 pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">
                      Isi Adegan {activeBeat.index}
                    </span>
                    <button
                      type="button"
                      disabled={busy || isSynthesizingTts}
                      onClick={() => void handleSynthesizeSingleBeat(activeBeat)}
                      className="inline-flex items-center gap-1 text-xs text-[#F05A28] hover:text-[#FF6B3B] cursor-pointer disabled:opacity-50"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>
                        {beatAudioMap[activeBeat.id] ? 'Rekam Ulang Suara' : 'Buat Suara Adegan Ini'}
                      </span>
                    </button>
                  </div>

                  {beatAudioMap[activeBeat.id] && (
                    <div className="bg-[#090A0E] border border-white/[0.08] rounded-lg p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[#16A34A]">Suara Narator Aktif</span>
                        <span className="font-mono tabular-nums text-[#D2D6E0]">
                          {beatAudioMap[activeBeat.id].measuredDurationSec} dtk
                        </span>
                      </div>
                      <audio
                        controls
                        src={beatAudioMap[activeBeat.id].blobUrl}
                        className="w-full h-8"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Judul di Layar</label>
                    <input
                      type="text"
                      disabled={busy}
                      value={activeBeat.headline}
                      onChange={(e) => updateBeat(selectedBeatIdx, { headline: e.target.value })}
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Teks Subtitle Bawah</label>
                    <textarea
                      rows={2}
                      disabled={busy}
                      value={activeBeat.caption}
                      onChange={(e) => updateBeat(selectedBeatIdx, { caption: e.target.value })}
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28] resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs text-[#9AA1B2]">
                        Kalimat yang Dibacakan Narator
                      </label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          updateBeat(selectedBeatIdx, {
                            durationSec: estimateSpeechDuration(activeBeat.say),
                          })
                        }
                        className="text-[11px] text-[#9AA1B2] hover:text-white underline cursor-pointer"
                      >
                        Sesuaikan durasi
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      disabled={busy}
                      value={activeBeat.say}
                      onChange={(e) => updateBeat(selectedBeatIdx, { say: e.target.value })}
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28] resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9AA1B2]">Lama Tampil Adegan</span>
                      <span className="font-mono tabular-nums text-white">
                        {activeBeat.durationSec.toFixed(1)} detik
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.8}
                      max={15.0}
                      step={0.1}
                      disabled={busy}
                      value={activeBeat.durationSec}
                      onChange={(e) =>
                        updateBeat(selectedBeatIdx, { durationSec: parseFloat(e.target.value) })
                      }
                      className="studio-scrubber w-full"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ====== TAB 3: GAYA & SUARA ====== */}
          {editorTab === 'style' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs text-[#9AA1B2]">Judul Video</label>
                <input
                  type="text"
                  disabled={busy}
                  value={project.title}
                  onChange={(e) => setProject((p) => ({ ...p, title: e.target.value }))}
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs text-[#9AA1B2]">Pilihan Suara Narator</label>
                <select
                  disabled={busy}
                  value={project.voiceName}
                  onChange={(e) =>
                    setProject((p) => ({ ...p, voiceName: e.target.value as TtsVoiceName }))
                  }
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              {is3DMode ? (
                <div className="space-y-3.5 pt-2 border-t border-white/[0.07]">
                  <div className="space-y-1.5">
                    <label className="block text-xs text-[#9AA1B2]">Gaya Visual 3D</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {SCENE_3D_ART_STYLES.map((style) => {
                        const active = activeScene3dConfig.artStyle === style.id;
                        return (
                          <button
                            key={style.id}
                            type="button"
                            disabled={busy}
                            title={style.description}
                            onClick={() =>
                              updateScene3DConfig({ artStyle: style.id as Scene3DArtStyle })
                            }
                            className={`px-2.5 py-2 text-xs font-medium rounded-md border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'bg-[#F05A28]/15 border-[#F05A28] text-white'
                                : 'bg-[#090A0E] border-white/[0.1] text-[#B2B9C8] hover:text-white hover:border-white/[0.2]'
                            }`}
                          >
                            {style.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-[#7F8799] leading-relaxed">
                      {
                        SCENE_3D_ART_STYLES.find((s) => s.id === activeScene3dConfig.artStyle)
                          ?.description
                      }
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Lingkungan Dunia 3D</label>
                    <select
                      disabled={busy}
                      value={activeScene3dConfig.worldPreset}
                      onChange={(e) =>
                        updateScene3DConfig({
                          worldPreset: e.target.value as Scene3DWorldPreset,
                        })
                      }
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      <option value="auto">Otomatis sesuai topik video</option>
                      <option value="nature-farm">Alam &amp; Kebun Low-Poly</option>
                      <option value="clean-studio">Studio Bersih &amp; Cerah</option>
                      <option value="lowpoly-city">Kota Low-Poly</option>
                      <option value="cosmos">Luar Angkasa &amp; Bintang</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Gerakan Kamera 3D</label>
                    <select
                      disabled={busy}
                      value={activeScene3dConfig.cameraMotion}
                      onChange={(e) =>
                        updateScene3DConfig({
                          cameraMotion: e.target.value as Scene3DConfig['cameraMotion'],
                        })
                      }
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      <option value="dynamic">Dinamis (Orbit, Zoom &amp; Geser Otomatis)</option>
                      <option value="gentle">Halus (Gerakan Kamera Pelan)</option>
                      <option value="static">Tetap (Kamera Diam)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Gaya Subtitle Video</label>
                    <select
                      disabled={busy}
                      value={activeScene3dConfig.subtitleStyle}
                      onChange={(e) =>
                        updateScene3DConfig({
                          subtitleStyle: e.target.value as Scene3DConfig['subtitleStyle'],
                        })
                      }
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      <option value="shorts-bold">Tebal Putih + Garis Tepi Hitam (Shorts/Reels)</option>
                      <option value="editorial-bar">Bar Subtitle Editorial Bawah</option>
                    </select>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={activeScene3dConfig.showStepBadge}
                        onChange={(e) =>
                          updateScene3DConfig({ showStepBadge: e.target.checked })
                        }
                        className="mt-0.5 accent-[#F05A28]"
                      />
                      <span className="text-xs text-[#C6CCD9] leading-relaxed">
                        Tampilkan lencana langkah otomatis di sudut atas (LANGKAH 1/{project.beats.length})
                      </span>
                    </label>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <label className="block text-xs text-[#9AA1B2]">Gaya Penceritaan</label>
                    <select
                      disabled={busy}
                      value={project.grammarId}
                      onChange={(e) => setProject((p) => ({ ...p, grammarId: e.target.value }))}
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      {ANIMATION_GRAMMARS.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs text-[#9AA1B2]">Tema Warna Video</label>
                    <select
                      disabled={busy}
                      value={project.styleId ?? ''}
                      onChange={(e) =>
                        setProject((p) => ({ ...p, styleId: e.target.value || null }))
                      }
                      className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      <option value="">Otomatis sesuai topik video</option>
                      {STYLE_RECIPES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {palette.map((hex, i) => (
                        <div
                          key={`${hex}-${i}`}
                          className="h-5 rounded-sm border border-white/15"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="block text-xs text-[#9AA1B2]">
                  Teks Watermark (opsional)
                </label>
                <input
                  type="text"
                  disabled={busy}
                  value={project.watermarkText}
                  onChange={(e) => setProject((p) => ({ ...p, watermarkText: e.target.value }))}
                  placeholder="Kosongkan jika tidak ingin ada tulisan pojok bawah"
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                />
              </div>

              <div className="pt-2 border-t border-white/[0.07]">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={project.enableSynthAudio}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      const updated: VideoProjectConfig = {
                        ...project,
                        enableSynthAudio: nextEnabled,
                      };
                      setProject(updated);
                      if (isPlaying) {
                        startLiveAudioAt(timeRef.current, updated, beatAudioMap);
                      }
                      if (activeFilmId) {
                        void onSaveFilm(updated, activeFilmId, beatAudioMap).catch(() => {});
                      }
                    }}
                    className="mt-0.5 accent-[#F05A28]"
                  />
                  <span className="text-xs text-[#C6CCD9] leading-relaxed">
                    Putar musik latar lembut (otomatis mengecil saat narator berbicara)
                  </span>
                </label>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ================================================================= */}
      {/* OPSI LANJUTAN (TERLIPAT RAPI AGAR TIDAK MEMBINGUNGKAN AWAM)        */}
      {/* ================================================================= */}
      <section className="bg-[#11131A] border border-white/[0.08] rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#9AA1B2]" />
            <div>
              <span className="text-sm font-medium text-white">Opsi Lanjutan</span>
              <span className="text-xs text-[#7F8799] ml-2 hidden sm:inline">
                Cuplikan semua adegan, pemeriksaan otomatis, editor kode animasi, dan ekspor HTML
              </span>
            </div>
          </div>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4 text-[#9AA1B2] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#9AA1B2] shrink-0" />
          )}
        </button>

        {showAdvanced && (
          <div className="px-5 pb-6 pt-4 border-t border-white/[0.07] space-y-6">
            {/* 1. Cuplikan Frame + Ekspor File */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCaptureStills}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5 text-[#F05A28]" />
                  <span>Ambil Cuplikan Semua Adegan</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md whitespace-nowrap cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#F05A28]" />
                  <span>Unduh HTML</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBeatsJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md whitespace-nowrap cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5 text-[#9AA1B2]" />
                  <span>beats.json</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTimelineJson}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md whitespace-nowrap cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5 text-[#9AA1B2]" />
                  <span>timeline.json</span>
                </button>
              </div>
            </div>

            {stills.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">Cuplikan Setiap Adegan</span>
                  <button
                    type="button"
                    onClick={() => setStills([])}
                    className="text-[#9AA1B2] hover:text-white cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {stills.map((st, idx) => (
                    <button
                      key={st.beatId}
                      type="button"
                      onClick={() => jumpToBeat(idx)}
                      className="text-left bg-[#090A0E] border border-white/[0.08] hover:border-[#F05A28] rounded-md overflow-hidden transition-colors cursor-pointer"
                    >
                      <img
                        src={st.dataUrl}
                        alt={`Adegan ${st.index}: ${st.headline}`}
                        className="w-full h-24 object-contain bg-black"
                      />
                      <div className="p-2 space-y-0.5">
                        <div className="font-mono tabular-nums text-[10px] text-[#F05A28]">
                          Adegan {st.index} · {st.timeSec}s
                        </div>
                        <div className="text-[11px] text-[#ECEEF2] truncate">{st.headline}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Pemeriksaan Kualitas Otomatis */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white">Pemeriksaan Kualitas Otomatis</span>
                <span className={allGatesPassed ? 'text-[#16A34A]' : 'text-[#F59E0B]'}>
                  {allGatesPassed ? 'Semua pemeriksaan lolos' : 'Ada saran perbaikan'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {gates.map((g) => (
                  <div
                    key={g.id}
                    className="bg-[#090A0E] border border-white/[0.07] rounded-md p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#ECEEF2] truncate">{g.gateName}</span>
                      <span
                        className={`inline-flex items-center gap-1 shrink-0 font-medium ${
                          g.status === 'Lolos' ? 'text-[#16A34A]' : 'text-[#F59E0B]'
                        }`}
                      >
                        {g.status === 'Lolos' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9AA1B2] leading-relaxed">{g.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Editor Kode Animasi */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-white">
                    {is3DMode
                      ? 'Editor Kode Adegan 3D (Three.js)'
                      : 'Editor Kode Animasi Canvas 2D'}
                  </h4>
                  <p className="text-[11px] text-[#9AA1B2]">
                    Khusus pengguna teknis yang ingin menyunting kode animasi secara langsung.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!codeDraft}
                  onClick={() => {
                    navigator.clipboard.writeText(codeDraft).catch(() => {});
                    setCopiedCode(true);
                    onNotify('Kode animasi disalin');
                    setTimeout(() => setCopiedCode(false), 1600);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#ECEEF2] bg-[#171A23] border border-white/[0.1] rounded-md cursor-pointer disabled:opacity-40"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                rows={10}
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                spellCheck={false}
                placeholder="// Klik 'Buat Video Sekarang' agar AI menulis kode animasi di sini..."
                className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md p-3 font-mono text-[11px] leading-relaxed text-[#D8DCE6] focus:outline-none focus:border-[#F05A28] resize-y"
              />

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCodeDraft(project.renderScript ?? '');
                    setRuntimeScriptError(null);
                  }}
                  className="px-3 py-2 text-xs text-[#9AA1B2] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md cursor-pointer"
                >
                  Kembalikan
                </button>
                <button
                  type="button"
                  disabled={!codeDraft.trim() || busy}
                  onClick={handleApplyManualCode}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md cursor-pointer disabled:opacity-50"
                >
                  Terapkan Kode
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
