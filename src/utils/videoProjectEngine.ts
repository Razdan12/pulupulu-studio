import { ANIMATION_GRAMMARS, STYLE_RECIPES } from '../data/stylesAndGrammars';

export type BeatVisualType =
  | 'kinetic-opener'
  | 'bar-chart'
  | 'diagram-flow'
  | 'orbital-concept'
  | 'evidence-card'
  | 'closing-card';

export type VideoAspect = '16:9' | '9:16' | '1:1';
export type TtsVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type RenderMode = '2d' | '3d';
export type Scene3DWorldPreset = 'auto' | 'nature-farm' | 'clean-studio' | 'lowpoly-city' | 'cosmos';
export type Scene3DArtStyle =
  | 'realistic'
  | 'low-poly'
  | 'claymation'
  | 'cel-shaded'
  | 'isometric-diorama'
  | 'puffy-cute';

export const SCENE_3D_ART_STYLES: Array<{
  id: Scene3DArtStyle;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'realistic',
    label: 'Realistis PBR 3D',
    shortLabel: 'Realistis',
    description: 'Tekstur nyata (kayu, logam, tanah, dedaunan), pencahayaan sinematik & bentuk halus natural',
  },
  {
    id: 'low-poly',
    label: 'Low-Poly Cerah',
    shortLabel: 'Low-Poly',
    description: 'Permukaan bersudut tajam & warna cerah bergaya Shorts edukasi',
  },
  {
    id: 'claymation',
    label: 'Claymation / Plastisin',
    shortLabel: 'Claymation',
    description: 'Tekstur plastisin lembut doff dengan ritme gerak stop-motion',
  },
  {
    id: 'cel-shaded',
    label: 'Kartun 3D / Cel-Shaded',
    shortLabel: 'Kartun 3D',
    description: 'Pewarnaan toon bertingkat dengan garis tepi tinta hitam tegas',
  },
  {
    id: 'isometric-diorama',
    label: 'Diorama Isometrik',
    shortLabel: 'Diorama',
    description: 'Miniatur 3D rapi di atas alas potongan kotak dengan kamera isometrik',
  },
  {
    id: 'puffy-cute',
    label: 'Puffy / Imut',
    shortLabel: 'Puffy Imut',
    description: 'Proporsi membulat lembut, kilau mainan halus, dan pantulan elastis',
  },
];

export function getScene3DArtStyleLabel(style?: Scene3DArtStyle): string {
  const found = SCENE_3D_ART_STYLES.find((s) => s.id === style);
  return found ? found.shortLabel : 'Realistis';
}

export interface Scene3DConfig {
  worldPreset: Scene3DWorldPreset;
  artStyle: Scene3DArtStyle;
  showStepBadge: boolean;
  subtitleStyle: 'shorts-bold' | 'editorial-bar';
  showVisualAids: boolean;
  cameraMotion: 'dynamic' | 'gentle' | 'static';
}

export const DEFAULT_SCENE_3D_CONFIG: Scene3DConfig = {
  worldPreset: 'auto',
  artStyle: 'realistic',
  showStepBadge: true,
  subtitleStyle: 'shorts-bold',
  showVisualAids: false,
  cameraMotion: 'dynamic',
};

export interface FilmBeat {
  id: string;
  index: number;
  headline: string;
  say: string;
  caption: string;
  callout: string;
  visualType: BeatVisualType;
  durationSec: number;
}

export interface BeatAudioTrack {
  beatId: string;
  audioBase64: string;
  mimeType: string;
  blobUrl: string;
  measuredDurationSec: number;
  audioBuffer: AudioBuffer;
}

export interface VideoProjectConfig {
  title: string;
  sourcePrompt: string;
  visualConcept: string;
  aspect: VideoAspect;
  fps: number;
  language: 'id' | 'en';
  grammarId: string;
  styleId: string | null;
  customPalette?: [string, string, string, string];
  narrationMode: 'narrated' | 'music-only';
  voiceName: TtsVoiceName;
  enableSynthAudio: boolean;
  watermarkText: string;
  signatureOff: boolean;
  isAiGenerated: boolean;
  renderMode?: RenderMode;
  scene3dConfig?: Scene3DConfig;
  renderScript: string | null;
  targetDurationSec: number;
  beats: FilmBeat[];
}

export interface AiFilmApiResponse {
  title: string;
  aspect: VideoAspect;
  language: 'id' | 'en';
  visualConcept: string;
  palette: string[];
  beats: Array<{
    id: string;
    index: number;
    headline: string;
    say: string;
    caption: string;
    callout: string;
    durationSec: number;
  }>;
  renderScript: string;
  renderMode?: RenderMode;
  worldPreset?: Scene3DWorldPreset;
  artStyle?: Scene3DArtStyle;
}

export interface GateCheckResult {
  id: string;
  gateName: string;
  command: string;
  status: 'Lolos' | 'Peringatan';
  detail: string;
}

export function getProjectDimensions(aspect: VideoAspect): { width: number; height: number } {
  if (aspect === '9:16') return { width: 1080, height: 1920 };
  if (aspect === '1:1') return { width: 1080, height: 1080 };
  return { width: 1920, height: 1080 };
}

export function getExportContractDimensions(aspect: VideoAspect): { width: number; height: number } {
  if (aspect === '9:16') return { width: 1080, height: 1920 };
  if (aspect === '1:1') return { width: 1080, height: 1080 };
  return { width: 1920, height: 1080 };
}

export function getTotalDuration(beats: FilmBeat[]): number {
  return Number(beats.reduce((sum, b) => sum + Math.max(1.5, b.durationSec), 0).toFixed(2));
}

export function estimateSpeechDuration(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2.4, Math.min(15.0, Number((words / 2.5 + 0.7).toFixed(1))));
}

export function detectTargetDurationFromPrompt(prompt: string, fallback = 20): number {
  const lower = prompt.toLowerCase();

  // Match e.g. "1 menit 30 detik" or "1m 30s"
  const minSecMatch = lower.match(/(\d+)\s*(?:menit|minute|minutes|min|m)\s*(\d+)\s*(?:detik|dtk|second|seconds|sec|s)\b/);
  if (minSecMatch) {
    const total = parseInt(minSecMatch[1], 10) * 60 + parseInt(minSecMatch[2], 10);
    return Math.max(15, Math.min(115, total));
  }

  // Match e.g. "1.5 menit", "2 menit", "1-minute", "2 minutes"
  const minMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*[-]?\s*(?:menit|minute|minutes|min)\b/);
  if (minMatch) {
    const mins = parseFloat(minMatch[1].replace(',', '.'));
    if (Number.isFinite(mins)) {
      const secs = Math.round(mins * 60);
      return Math.max(15, Math.min(115, secs >= 120 ? 115 : secs));
    }
  }

  // Match e.g. "90 detik", "60-second", "45 seconds", "30s"
  const secMatch = lower.match(/(\d+)\s*[-]?\s*(?:detik|dtk|second|seconds|sec|s)\b/);
  if (secMatch) {
    const secs = parseInt(secMatch[1], 10);
    if (Number.isFinite(secs) && secs >= 10) {
      return Math.max(15, Math.min(115, secs));
    }
  }

  return Math.max(15, Math.min(115, Math.round(fallback)));
}

function isValidHex(color: unknown): color is string {
  return typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color.trim());
}

export function resolveProjectPalette(project: VideoProjectConfig): [string, string, string, string] {
  if (project.styleId) {
    const found = STYLE_RECIPES.find((s) => s.id === project.styleId);
    if (found) return found.palette;
  }
  if (
    project.customPalette &&
    project.customPalette.length === 4 &&
    project.customPalette.every(isValidHex)
  ) {
    return project.customPalette;
  }
  const grammar = ANIMATION_GRAMMARS.find((g) => g.id === project.grammarId);
  return grammar ? grammar.defaultPalette : ['#090A0E', '#161922', '#F05A28', '#ECEEF2'];
}

function detectGrammarFromPrompt(prompt: string, fallbackGrammarId?: string): string {
  const p = prompt.toLowerCase();
  if (p.includes('kurzgesagt')) return 'y1_kurzgesagt';
  if (p.includes('vox') || p.includes('collage') || p.includes('kliping') || p.includes('editorial print')) {
    return 'y2_vox';
  }
  if (p.includes('whiteboard') || p.includes('photosynthesis') || p.includes('fotosintesis') || p.includes('diagram')) {
    return 'y3_whiteboard';
  }
  if (p.includes('3b1b') || p.includes('neural') || p.includes('equation') || p.includes('matematika')) {
    return 't1_3b1b';
  }
  if (p.includes('finance') || p.includes('chart') || p.includes('csv') || p.includes('bar') || p.includes('population') || p.includes('grafik')) {
    return 't3_finance_chart';
  }
  if (p.includes('keynote') || p.includes('dashboard') || p.includes('ui-space') || p.includes('launch') || p.includes('produk')) {
    return 't2_keynote_ui';
  }
  if (p.includes('storytime') || p.includes('character') || p.includes('karakter')) {
    return 'y4_storytime';
  }
  if (p.includes('kinetic') || p.includes('quote') || p.includes('kutipan') || p.includes('bold type')) {
    return 'y5_kinetic_type';
  }
  if (p.includes('talking-head') || p.includes('presenter') || p.includes('barcode') || p.includes('history')) {
    return 'y6_presenter_explainer';
  }
  return fallbackGrammarId || 'y5_kinetic_type';
}

function detectStyleFromPrompt(prompt: string, fallbackStyleId?: string | null): string | null {
  if (fallbackStyleId) return fallbackStyleId;
  const p = prompt.toLowerCase();
  if (p.includes('bauhaus')) return '12_bauhaus';
  if (p.includes('ukiyo')) return '07_ukiyo';
  if (p.includes('vaporwave')) return '26_vaporwave';
  if (p.includes('ghibli')) return '25_ghibli';
  if (p.includes('1960s') || p.includes('editorial print')) return '56_editorial_print';
  if (p.includes('8-bit') || p.includes('pixel')) return '14_8bit';
  if (p.includes('van gogh')) return '09_postimp';
  if (p.includes('matisse')) return '30_matisse';
  if (p.includes('haring')) return '31_haring';
  if (p.includes('constructivis')) return '22_constructivism';
  if (p.includes('swiss')) return '57_swiss_grid';
  return null;
}

function extractSubjectLine(prompt: string, fallbackTitle?: string): string {
  if (fallbackTitle && fallbackTitle.trim().length > 3) return fallbackTitle.trim();
  const aboutMatch = prompt.match(/(?:about|tentang|announcing|mengenai)\s+([^.,\n;]+)/i);
  if (aboutMatch && aboutMatch[1]) {
    const clean = aboutMatch[1].trim().replace(/^["']|["']$/g, '');
    return clean.charAt(0).toUpperCase() + clean.slice(1, 58);
  }
  const firstSentence = prompt.split(/[.\n]/)[0].trim();
  return firstSentence.length > 52 ? `${firstSentence.slice(0, 52)}...` : firstSentence || 'Film Motion Graphics';
}

function defaultVisualSequence(grammarId: string): BeatVisualType[] {
  switch (grammarId) {
    case 't3_finance_chart':
      return ['kinetic-opener', 'bar-chart', 'evidence-card', 'bar-chart', 'closing-card'];
    case 'y1_kurzgesagt':
      return ['kinetic-opener', 'orbital-concept', 'diagram-flow', 'orbital-concept', 'closing-card'];
    case 'y2_vox':
      return ['kinetic-opener', 'evidence-card', 'bar-chart', 'evidence-card', 'closing-card'];
    case 'y3_whiteboard':
    case 't1_3b1b':
      return ['kinetic-opener', 'diagram-flow', 'orbital-concept', 'diagram-flow', 'closing-card'];
    case 't2_keynote_ui':
      return ['kinetic-opener', 'evidence-card', 'bar-chart', 'diagram-flow', 'closing-card'];
    default:
      return ['kinetic-opener', 'diagram-flow', 'bar-chart', 'evidence-card', 'closing-card'];
  }
}

export function parsePromptToProject(
  promptText: string,
  overrides?: {
    grammarId?: string;
    styleId?: string | null;
    title?: string;
    aspect?: VideoAspect;
    targetDurationSec?: number;
  }
): VideoProjectConfig {
  const lower = promptText.toLowerCase();
  const aspect: VideoAspect =
    overrides?.aspect ??
    (lower.includes('16:9') || lower.includes('landscape') || lower.includes('lanskap')
      ? '16:9'
      : lower.includes('1:1') || lower.includes('square') || lower.includes('persegi')
        ? '1:1'
        : lower.includes('9:16') || lower.includes('vertical') || lower.includes('instagram') || lower.includes('vertikal')
          ? '9:16'
          : '16:9');

  const language: 'id' | 'en' =
    lower.includes('indonesian') ||
    lower.includes('bahasa indonesia') ||
    /\b(buatkan|tentang|durasi|layar|narasi)\b/i.test(promptText)
      ? 'id'
      : 'en';

  const narrationMode: 'narrated' | 'music-only' =
    lower.includes('no narration') ||
    lower.includes('music only') ||
    lower.includes('tanpa narasi') ||
    lower.includes('musik saja')
      ? 'music-only'
      : 'narrated';

  const grammarId = detectGrammarFromPrompt(promptText, overrides?.grammarId);
  const styleId = detectStyleFromPrompt(promptText, overrides?.styleId);
  const subject = extractSubjectLine(promptText, overrides?.title);
  const sequence = defaultVisualSequence(grammarId);
  const isId = language === 'id';

  const beats: FilmBeat[] = [
    {
      id: 'beat-1',
      index: 1,
      headline: subject,
      say: isId
        ? `Mari kita bedah ${subject} dalam satu alur visual yang jernih dan terukur.`
        : `Let us break down ${subject} in one clear, measured visual sequence.`,
      caption: isId
        ? `Bedah visual: ${subject} dalam 4 beat terukur.`
        : `Visual breakdown: ${subject} in 4 measured beats.`,
      callout: '01 · PEMBUKA',
      visualType: sequence[0],
      durationSec: 3.4,
    },
    {
      id: 'beat-2',
      index: 2,
      headline: isId ? 'Mekanisme Inti Sistem' : 'How the Core System Works',
      say: isId
        ? 'Klik tombol Generate Film Kustom AI di atas untuk menghasilkan ilustrasi adegan unik yang digambar khusus bagi topik ini.'
        : 'Click Generate Custom AI Film above to generate bespoke custom artwork drawn specifically for this subject.',
      caption: isId
        ? 'Mode draf cepat — jalankan Generate AI untuk ilustrasi kustom.'
        : 'Quick draft mode — run AI Generate for bespoke custom scenes.',
      callout: 'DRAF CEPAT',
      visualType: sequence[1],
      durationSec: 3.6,
    },
    {
      id: 'beat-3',
      index: 3,
      headline: isId ? 'Data & Ritme Gerak' : 'Data & Motion Rhythm',
      say: isId
        ? 'Setiap beat dapat disintesis ke narasi suara AI asli dengan pengukuran durasi otomatis.'
        : 'Every beat can be synthesized into real AI voice narration with automatic duration measurement.',
      caption: isId
        ? 'Sinkronisasi 30 fps deterministik · audio terukur.'
        : '30 fps deterministic sync · measured audio timing.',
      callout: '30 FPS',
      visualType: sequence[2],
      durationSec: 3.6,
    },
    {
      id: 'beat-4',
      index: 4,
      headline: isId ? 'Siap Render & Kirim' : 'Ready to Render & Ship',
      say: isId
        ? 'Ekspor langsung ke video WebM dengan narasi dan musik, atau unduh file HTML standalone.'
        : 'Export directly to WebM video with narration and music, or download standalone HTML.',
      caption: isId
        ? `${subject} · Siap dirender.`
        : `${subject} · Ready to render.`,
      callout: 'HOLD 2.0s',
      visualType: sequence[4],
      durationSec: 3.0,
    },
  ];

  return {
    title: subject,
    sourcePrompt: promptText,
    visualConcept:
      'Draf cepat sebelum generasi AI. Klik "Generate Film Kustom AI" untuk membuat ilustrasi dan kode animasi Canvas 2D unik sesuai isi prompt Anda.',
    aspect,
    fps: 30,
    language,
    grammarId,
    styleId,
    narrationMode,
    voiceName: 'Kore',
    enableSynthAudio: true,
    watermarkText: 'by pulupulu-studio',
    signatureOff: true,
    isAiGenerated: false,
    renderScript: null,
    targetDurationSec:
      overrides?.targetDurationSec !== undefined
        ? Math.max(15, Math.min(115, Math.round(overrides.targetDurationSec)))
        : detectTargetDurationFromPrompt(promptText, 20),
    beats,
  };
}

export function applyAiFilmResponse(
  base: VideoProjectConfig,
  aiData: AiFilmApiResponse,
  sourcePrompt: string
): VideoProjectConfig {
  const validPalette: [string, string, string, string] | undefined =
    Array.isArray(aiData.palette) && aiData.palette.length >= 4 && aiData.palette.slice(0, 4).every(isValidHex)
      ? [aiData.palette[0], aiData.palette[1], aiData.palette[2], aiData.palette[3]]
      : base.customPalette;

  const beats: FilmBeat[] = (aiData.beats || []).map((b, idx) => ({
    id: b.id || `beat-${idx + 1}`,
    index: idx + 1,
    headline: String(b.headline || `Beat ${idx + 1}`),
    say: String(b.say || b.caption || ''),
    caption: String(b.caption || b.headline || ''),
    callout: String(b.callout || `0${idx + 1}`),
    visualType: 'kinetic-opener',
    durationSec: Math.max(2.0, Math.min(15.0, Number(b.durationSec) || 4.0)),
  }));

  const resolvedMode: RenderMode = aiData.renderMode === '3d' ? '3d' : base.renderMode === '3d' ? '3d' : '2d';
  const resolved3dConfig: Scene3DConfig | undefined =
    resolvedMode === '3d'
      ? {
          ...DEFAULT_SCENE_3D_CONFIG,
          ...(base.scene3dConfig ?? {}),
          ...(aiData.worldPreset ? { worldPreset: aiData.worldPreset } : {}),
          ...(aiData.artStyle ? { artStyle: aiData.artStyle } : {}),
        }
      : base.scene3dConfig;

  return {
    ...base,
    title: aiData.title || base.title,
    sourcePrompt,
    visualConcept: aiData.visualConcept || base.visualConcept,
    aspect:
      aiData.aspect === '16:9' || aiData.aspect === '9:16' || aiData.aspect === '1:1'
        ? aiData.aspect
        : base.aspect,
    language: aiData.language === 'id' || aiData.language === 'en' ? aiData.language : base.language,
    customPalette: validPalette,
    styleId: null, // Use the bespoke palette generated for the film unless user explicitly overrides later
    isAiGenerated: true,
    renderMode: resolvedMode,
    scene3dConfig: resolved3dConfig,
    renderScript: aiData.renderScript,
    beats: beats.length >= 2 ? beats : base.beats,
  };
}

export function buildDefault3DProject(): VideoProjectConfig {
  return {
    title: 'Cara Merawat Tunas Pohon Agar Cepat Lebat',
    sourcePrompt:
      'Buat video edukasi 3D vertikal 9:16 tentang cara merawat dan memangkas tunas pohon muda agar cepat bercabang kuat dan subur dengan gerakan kamera sinematik, lencana langkah, dan subtitle tebal.',
    visualConcept:
      'Dunia 3D kebun terbuka yang cerah dengan tanah cokelat, padang rumput hijau, pegunungan biru di cakrawala, tanaman muda yang tumbuh rimbun secara bertahap, lencana LANGKAH 1/6, dan subtitle tebal bergaya Shorts.',
    aspect: '9:16',
    fps: 30,
    language: 'id',
    grammarId: 'y3_whiteboard',
    styleId: null,
    customPalette: ['#EEF2F5', '#3B6E38', '#9B4730', '#6E4B32'],
    narrationMode: 'narrated',
    voiceName: 'Kore',
    enableSynthAudio: true,
    watermarkText: '',
    signatureOff: true,
    isAiGenerated: false,
    renderMode: '3d',
    scene3dConfig: {
      worldPreset: 'nature-farm',
      artStyle: 'realistic',
      showStepBadge: true,
      subtitleStyle: 'shorts-bold',
      showVisualAids: false,
      cameraMotion: 'dynamic',
    },
    renderScript: null,
    targetDurationSec: 22,
    beats: [
      {
        id: 'beat-1',
        index: 1,
        headline: 'Pilih Batang Sehat',
        say: 'Dari batang utama yang sehat akan tumbuh cabang produktif jika dirawat sejak dini.',
        caption: 'Dari batang sehat tumbuh cabang produktif',
        callout: 'LANGKAH 1/6',
        visualType: 'kinetic-opener',
        durationSec: 3.6,
      },
      {
        id: 'beat-2',
        index: 2,
        headline: 'Bersihkan Tunas Bawah',
        say: 'Bersihkan tunas air di bagian bawah supaya nutrisi fokus naik ke batang inti.',
        caption: 'Bersihkan tunas air di bagian bawah',
        callout: 'NUTRISI FOKUS',
        visualType: 'diagram-flow',
        durationSec: 3.6,
      },
      {
        id: 'beat-3',
        index: 3,
        headline: 'Jaga Pertumbuhan Batang',
        say: 'Pastikan batang utama mendapat sinar matahari penuh agar tumbuh kokoh.',
        caption: 'Pastikan batang mendapat sinar matahari penuh',
        callout: 'BATANG KOKOH',
        visualType: 'bar-chart',
        durationSec: 3.8,
      },
      {
        id: 'beat-4',
        index: 4,
        headline: 'Arahkan Cabang Sekunder',
        say: 'Sisakan 3 sampai 4 arah daun yang seimbang agar sinar matahari merata.',
        caption: 'Sisakan 4 arah daun seimbang',
        callout: '4 ARAH',
        visualType: 'orbital-concept',
        durationSec: 3.6,
      },
      {
        id: 'beat-5',
        index: 5,
        headline: 'Potong Pucuk Atas',
        say: 'Pemangkasan tepat di 120 cm memicu batang membesar dan cepat berbuah.',
        caption: 'Potong di 120 cm agar cepat berbuah',
        callout: '120 CM',
        visualType: 'evidence-card',
        durationSec: 3.8,
      },
      {
        id: 'beat-6',
        index: 6,
        headline: 'Siap Panen Optimal',
        say: 'Dengan 6 langkah ini, tajuk tanaman terbentuk rapi dan hasil panen meningkat.',
        caption: 'Tajuk rapi dan panen lebih lebat',
        callout: 'SELESAI',
        visualType: 'closing-card',
        durationSec: 3.6,
      },
    ],
  };
}

export function runProjectGates(
  project: VideoProjectConfig,
  options?: { scriptError?: string | null; synthesizedBeatsCount?: number }
): GateCheckResult[] {
  const dims = getProjectDimensions(project.aspect);
  const evenDims = dims.width % 2 === 0 && dims.height % 2 === 0;
  const totalSec = getTotalDuration(project.beats);
  const hasScriptError = Boolean(options?.scriptError);

  const contractOk =
    evenDims && project.beats.length >= 2 && project.signatureOff && totalSec > 0 && !hasScriptError;

  const spelledPattern =
    /\b(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|seratus|seribu|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|january|february|march|april|june|july|august|october|december)\b/i;
  const badCaptionBeats = project.beats.filter((b) => spelledPattern.test(b.caption));

  const rushedBeats = project.beats.filter((b) => {
    const words = b.say.trim().split(/\s+/).filter(Boolean).length;
    return words / Math.max(1, b.durationSec) > 3.6;
  });

  const mixedLangBeats = project.beats.filter((b) => {
    const text = `${b.headline} ${b.caption}`;
    if (project.language === 'en') {
      return /\b(yang|dengan|untuk|adalah|dalam|pada|dari)\b/i.test(text);
    }
    return /\b(the|with|about|through|without|every)\b/i.test(text);
  });

  return [
    {
      id: 'om-check',
      gateName: 'Kontrak Halaman & Kode Animasi',
      command: 'om check .',
      status: contractOk ? 'Lolos' : 'Peringatan',
      detail: hasScriptError
        ? `Galat eksekusi renderScript: ${options?.scriptError}`
        : contractOk
          ? `${project.isAiGenerated ? 'Animasi Canvas Kustom AI aktif' : 'Mode draf cepat'} · ${dims.width}×${dims.height} genap · ${totalSec.toFixed(1)} dtk.`
          : 'Pastikan minimal 2 beat dan data-om-signature="off" aktif.',
    },
    {
      id: 'audit-numbers',
      gateName: 'Audit Notasi Angka di Layar',
      command: 'python scripts/audit_numbers.py beats.json',
      status: badCaptionBeats.length === 0 ? 'Lolos' : 'Peringatan',
      detail:
        badCaptionBeats.length === 0
          ? 'Semua caption layar memakai angka digit ringkas sesuai kontrak.'
          : `Beat ${badCaptionBeats.map((b) => `#${b.index}`).join(', ')} mengandung angka/bulan dieja huruf di caption.`,
    },
    {
      id: 'pacing-gate',
      gateName: 'Narasi Suara & Tempo Beat',
      command: 'python scripts/deepseek_voice.py gate beats.json',
      status: rushedBeats.length === 0 ? 'Lolos' : 'Peringatan',
      detail:
        rushedBeats.length === 0
          ? `${options?.synthesizedBeatsCount ? `${options.synthesizedBeatsCount}/${project.beats.length} beat memiliki suara AI terukur · ` : ''}Tempo alami (<= 3,5 kata/detik).`
          : `Beat ${rushedBeats.map((b) => `#${b.index}`).join(', ')} terlalu padat (> 3,6 kata/detik).`,
    },
    {
      id: 'lang-audit',
      gateName: 'Gerbang Satu Bahasa',
      command: `python scripts/lang-audit.py film/index.html --lang ${project.language}`,
      status: mixedLangBeats.length === 0 ? 'Lolos' : 'Peringatan',
      detail:
        mixedLangBeats.length === 0
          ? `Seluruh judul & caption konsisten berbahasa ${project.language === 'id' ? 'Indonesia' : 'Inggris'}.`
          : `Terdeteksi kata campuran bahasa lain pada Beat ${mixedLangBeats.map((b) => `#${b.index}`).join(', ')}.`,
    },
  ];
}

export function generateBeatsAndTimelineJson(project: VideoProjectConfig): {
  beatsJson: string;
  timelineJson: string;
} {
  let cursor = 0;
  const beatsPayload = project.beats.map((b) => ({
    id: b.id,
    headline: b.headline,
    say: b.say,
    caption: b.caption,
    callout: b.callout,
    visual: project.isAiGenerated ? 'custom-ai-canvas' : b.visualType,
  }));

  const timelinePayload = {
    title: project.title,
    fps: project.fps,
    totalDuration: getTotalDuration(project.beats),
    beats: project.beats.map((b) => {
      const start = Number(cursor.toFixed(2));
      cursor += b.durationSec;
      const end = Number(cursor.toFixed(2));
      return { id: b.id, start, end, duration: b.durationSec };
    }),
  };

  return {
    beatsJson: JSON.stringify(beatsPayload, null, 2),
    timelineJson: JSON.stringify(timelinePayload, null, 2),
  };
}

export function generateStandaloneHtml(project: VideoProjectConfig): string {
  const dims = getExportContractDimensions(project.aspect);
  const palette = resolveProjectPalette(project);
  const totalSec = getTotalDuration(project.beats);

  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // If AI generated a bespoke Canvas renderScript, export the EXACT custom canvas film!
  if (project.renderScript) {
    let cursor = 0;
    const timelineBeats = project.beats.map((b) => {
      const start = Number(cursor.toFixed(3));
      cursor += b.durationSec;
      return {
        index: b.index,
        headline: b.headline,
        caption: b.caption,
        callout: b.callout,
        start,
        end: Number(cursor.toFixed(3)),
        durationSec: b.durationSec,
      };
    });

    const safeScript = project.renderScript.replace(/<\/script>/gi, '<\\/script>');

    return `<!doctype html>
<html lang="${project.language}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(project.title)} — pulupulu-motion bespoke film</title>
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #000; display: grid; place-items: center; min-height: 100vh; overflow: hidden; }
    #film { width: ${dims.width}px; height: ${dims.height}px; position: relative; }
    canvas { width: 100%; height: 100%; display: block; }
  </style>
</head>
<body>
  <div id="film"
    data-om-width="${dims.width}"
    data-om-height="${dims.height}"
    data-om-fps="${project.fps}"
    data-om-duration="${totalSec.toFixed(2)}"
    data-om-signature="${project.signatureOff ? 'off' : 'on'}">
    <canvas id="stage" width="${dims.width}" height="${dims.height}"></canvas>
  </div>
  <script>
    const canvas = document.getElementById('stage');
    const ctx = canvas.getContext('2d');
    const W = ${dims.width}, H = ${dims.height}, totalDur = ${totalSec.toFixed(2)};
    const palette = ${JSON.stringify(palette)};
    const beats = ${JSON.stringify(timelineBeats)};
    const watermark = ${JSON.stringify(project.watermarkText || '')};

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const lerp = (a, b, k) => a + (b - a) * k;
    const seg = (lt, start, dur) => clamp((lt - start) / Math.max(0.001, dur), 0, 1);
    const easeOutCubic = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
    const easeOutQuart = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 4);
    const easeInOutCubic = (k) => { const c = clamp(k, 0, 1); return c < 0.5 ? 4*c*c*c : 1 - Math.pow(-2*c+2, 3)/2; };
    const easeOutBack = (k) => { const c = clamp(k, 0, 1), c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2); };
    const rand = (seed) => { const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
    const roundRect = (c, x, y, w, h, r) => {
      const rr = Math.min(Math.max(0, r), Math.abs(w)/2, Math.abs(h)/2);
      c.beginPath(); c.moveTo(x+rr, y); c.arcTo(x+w, y, x+w, y+h, rr); c.arcTo(x+w, y+h, x, y+h, rr); c.arcTo(x, y+h, x, y, rr); c.arcTo(x, y, x+w, y, rr); c.closePath();
    };
    const wrapText = (c, text, x, y, maxW, lh, align = 'left', maxLines = 3) => {
      const words = String(text || '').trim().split(/\\s+/);
      const lines = []; let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; if (lines.length >= maxLines - 1) break; }
        else cur = test;
      }
      if (cur) lines.push(cur);
      c.save(); c.textAlign = align;
      lines.forEach((l, i) => c.fillText(l, x, y + i * lh));
      c.restore(); return lines.length * lh;
    };
    const drawArrow = (c, x1, y1, x2, y2, head = 12) => {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.beginPath(); c.moveTo(x2, y2);
      c.lineTo(x2 - head * Math.cos(ang - Math.PI/6), y2 - head * Math.sin(ang - Math.PI/6));
      c.lineTo(x2 - head * Math.cos(ang + Math.PI/6), y2 - head * Math.sin(ang + Math.PI/6));
      c.closePath(); c.fill();
    };
    const drawCaptionBar = (c, text, accentColor) => {
      if (!text) return;
      const padX = Math.round(W * 0.075), padY = Math.round(H * 0.065), boxW = W - padX * 2 - 20;
      const fs = Math.round(Math.min(W, H) * 0.029);
      c.save(); c.font = '500 ' + fs + 'px "Plus Jakarta Sans", sans-serif'; c.textBaseline = 'top';
      const lh = Math.round(fs * 1.38);
      const words = String(text).split(/\\s+/); const lines = []; let cur = '';
      for (const w of words) { const test = cur ? cur + ' ' + w : w; if (c.measureText(test).width > boxW - 36 && cur) { lines.push(cur); cur = w; if (lines.length >= 1) break; } else cur = test; }
      if (cur) lines.push(cur);
      const boxH = lines.length * lh + 26, boxY = H - padY - boxH;
      c.fillStyle = 'rgba(9,10,14,0.82)'; c.strokeStyle = accentColor ? accentColor + '55' : 'rgba(255,255,255,0.16)'; c.lineWidth = 1.5;
      roundRect(c, padX, boxY, boxW, boxH, 10); c.fill(); c.stroke();
      c.fillStyle = '#F5F7FA'; lines.forEach((l, i) => c.fillText(l, padX + 18, boxY + 13 + i * lh));
      c.restore();
    };
    const drawProgressRail = (c, prog, accentColor) => {
      const rx = W - Math.round(W * 0.03), top = Math.round(H * 0.065), rh = H - top * 2;
      c.save(); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(rx, top, 3, rh);
      c.fillStyle = accentColor || palette[2]; c.fillRect(rx, top, 3, rh * clamp(prog, 0, 1)); c.restore();
    };
    const drawWatermark = (c, text) => {
      if (!text) return;
      c.save(); c.globalAlpha = 0.45; c.fillStyle = '#fff'; c.font = '500 ' + Math.round(Math.min(W, H) * 0.018) + 'px "JetBrains Mono", monospace';
      const mw = c.measureText(text).width; c.fillText(text, W - Math.round(W * 0.075) - mw, H - Math.round(H * 0.04)); c.restore();
    };

    const Easing = {
      linear: (k) => k,
      quad: (k) => k * k,
      cubic: (k) => k * k * k,
      quart: (k) => k * k * k * k,
      sin: (k) => 1 - Math.cos((k * Math.PI) / 2),
      out: (fn) => (k) => 1 - fn(1 - k),
      inOut: (fn) => (k) => (k < 0.5 ? fn(k * 2) / 2 : 1 - fn((1 - k) * 2) / 2),
      back: (s = 1.70158) => (k) => k * k * ((s + 1) * k - s),
    };
    const SPRING_PRESETS = {
      smooth: { damping: 200, stiffness: 100, mass: 1, overshootClamping: false },
      snappy: { damping: 20, stiffness: 200, mass: 1, overshootClamping: false },
      bouncy: { damping: 8, stiffness: 150, mass: 1, overshootClamping: false },
      heavy: { damping: 15, stiffness: 80, mass: 2, overshootClamping: false },
      gentle: { damping: 24, stiffness: 120, mass: 1, overshootClamping: false },
    };
    const interpolate = (input, inR, outR, opts = {}) => {
      const len = Math.min(inR.length, outR.length);
      if (len === 0) return input;
      if (len === 1) return outR[0];
      const exL = opts.extrapolateLeft || 'extend', exR = opts.extrapolateRight || 'extend';
      const ease = opts.easing || ((x) => x);
      if (input <= inR[0] && exL === 'clamp') return outR[0];
      if (input >= inR[len - 1] && exR === 'clamp') return outR[len - 1];
      let idx = 0;
      for (let i = 0; i < len - 1; i++) {
        if (input >= inR[i] && input <= inR[i + 1]) { idx = i; break; }
        if (i === len - 2 && input > inR[len - 1]) idx = len - 2;
      }
      const span = inR[idx + 1] - inR[idx];
      if (Math.abs(span) < 1e-9) return outR[idx + 1];
      let p = (input - inR[idx]) / span;
      if (p >= 0 && p <= 1) p = ease(p);
      return outR[idx] + (outR[idx + 1] - outR[idx]) * p;
    };
    const spring = (args, legacyDamp = 6.5) => {
      if (typeof args === 'number') {
        const p = clamp(args, 0, 1);
        return p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-legacyDamp * p) * Math.cos(p * Math.PI * 2.5);
      }
      const fpsVal = Math.max(1, args.fps || 30);
      const lf = (args.frame || 0) - (args.delay || 0);
      const from = args.from ?? 0, to = args.to ?? 1;
      if (lf <= 0) return from;
      const cfg = args.config || {};
      const m = Math.max(0.01, cfg.mass ?? 1), k = Math.max(0.01, cfg.stiffness ?? 100), c = Math.max(0.01, cfg.damping ?? 10);
      const tSec = lf / fpsVal;
      const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
      let v;
      if (z < 1) {
        const wd = w0 * Math.sqrt(1 - z * z);
        v = 1 - Math.exp(-z * w0 * tSec) * (Math.cos(wd * tSec) + (z * w0 / wd) * Math.sin(wd * tSec));
      } else {
        v = 1 - Math.exp(-w0 * tSec) * (1 + w0 * tSec);
      }
      return from + (to - from) * (cfg.overshootClamping ? clamp(v, 0, 1) : v);
    };
    const sequence = (fr, fromFr, durFr) => {
      const sd = Math.max(1, durFr), lf = fr - fromFr;
      return { active: lf >= 0 && lf <= sd, localFrame: Math.max(0, lf), progress: clamp(lf / sd, 0, 1), durationInFrames: sd };
    };

    const customRender = new Function('ctx', 'W', 'H', 't', 'totalDur', 'helpers', ${JSON.stringify(safeScript)});

    function renderAt(t) {
      const safeT = clamp(t, 0, totalDur);
      const fpsVal = ${project.fps || 30};
      const frame = Math.round(safeT * fpsVal);
      let beatIdx = 0;
      for (let i = 0; i < beats.length; i++) {
        if (safeT < beats[i].end || i === beats.length - 1) { beatIdx = i; break; }
      }
      const beat = beats[beatIdx];
      const localTime = clamp(safeT - beat.start, 0, beat.durationSec);
      const localFrame = Math.round(localTime * fpsVal);
      customRender(ctx, W, H, safeT, totalDur, {
        fps: fpsVal, frame, localFrame,
        palette, beats,
        activeBeat: { beat, beatIdx, localTime, localFrame, localProgress: localTime / Math.max(0.001, beat.durationSec) },
        clamp, lerp, seg, easeOutCubic, easeOutQuart, easeInOutCubic, easeOutBack,
        interpolate, spring, sequence, Easing, SPRING_PRESETS,
        rand, roundRect, wrapText, drawArrow, drawCaptionBar, drawProgressRail, drawWatermark
      });
      if (watermark) drawWatermark(ctx, watermark);
    }

    window.__OM_SEEK__ = (t) => renderAt(t);
    if (!window.__OM_HEADLESS__) {
      const t0 = performance.now();
      const loop = (now) => { renderAt(((now - t0) / 1000) % totalDur); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  </script>
</body>
</html>`;
  }

  // Fallback for non-AI quick draft
  const scenesMarkup = project.beats
    .map(
      (b) => `    <section class="scene" id="${b.id}">
      <div class="callout">${escapeHtml(b.callout)}</div>
      <h1 class="headline">${escapeHtml(b.headline)}</h1>
      <p class="caption">${escapeHtml(b.caption)}</p>
    </section>`
    )
    .join('\n');

  let cursor = 0;
  const tlSteps = project.beats
    .map((b) => {
      const start = cursor.toFixed(2);
      const endFade = (cursor + b.durationSec - 0.35).toFixed(2);
      cursor += b.durationSec;
      return `  tl.set('#${b.id}', { autoAlpha: 1 }, ${start})
    .from('#${b.id} .headline', { y: 42, opacity: 0, duration: 0.45, ease: 'power4.out' }, ${start})
    .to('#${b.id}', { autoAlpha: 0, duration: 0.32, ease: 'power2.in' }, ${endFade});`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${project.language}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(project.title)} — pulupulu-motion</title>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.7/dist/gsap.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #000; display: grid; place-items: center; min-height: 100vh; font-family: system-ui, sans-serif; }
    #film { width: ${dims.width}px; height: ${dims.height}px; background: ${palette[0]}; color: #fff; position: relative; overflow: hidden; }
    .scene { position: absolute; inset: 0; padding: 8%; display: flex; flex-direction: column; justify-content: center; gap: 24px; opacity: 0; visibility: hidden; }
    .callout { font-family: monospace; font-size: 32px; color: ${palette[2]}; }
    .headline { font-size: 88px; line-height: 1.08; font-weight: 700; }
    .caption { font-size: 36px; color: rgba(255,255,255,0.82); }
  </style>
</head>
<body>
  <div id="film" data-om-width="${dims.width}" data-om-height="${dims.height}" data-om-fps="${project.fps}" data-om-duration="${totalSec.toFixed(2)}" data-om-signature="${project.signatureOff ? 'off' : 'on'}">
${scenesMarkup}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${tlSteps}
    window.__OM_SEEK__ = (t) => tl.time(t, false);
    if (!window.__OM_HEADLESS__) tl.play(0);
  </script>
</body>
</html>`;
}
