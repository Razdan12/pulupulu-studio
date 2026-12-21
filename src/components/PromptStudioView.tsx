import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Copy,
  Check,
  Bookmark,
  Trash2,
  AlertTriangle,
  Play,
  RotateCcw,
  Film,
} from 'lucide-react';
import {
  EXAMPLE_PROMPTS,
  FAILED_PROMPTS,
  PROMPT_CATEGORIES,
  type PromptCategory,
} from '../data/promptsData';
import { ANIMATION_GRAMMARS, STYLE_RECIPES } from '../data/stylesAndGrammars';

interface SavedBrief {
  id: string;
  createdAt: string;
  subject: string;
  grammarId: string;
  styleId: string;
  promptText: string;
}

interface PromptStudioViewProps {
  initialGrammarId: string;
  initialStyleId: string | null;
  onOpenGrammarInSandbox: (grammarId: string) => void;
  onBuildVideo: (seed: {
    prompt: string;
    title?: string;
    grammarId?: string;
    styleId?: string | null;
    aspect?: '16:9' | '9:16' | '1:1';
  }) => void;
  onCopyFeedback: (label: string) => void;
}

const STORAGE_BRIEFS_KEY = 'pulupulu_saved_briefs_v1';
const STORAGE_FAVS_KEY = 'pulupulu_fav_prompts_v1';

type SubTab = 'builder' | 'library' | 'antipatterns';

export function PromptStudioView({
  initialGrammarId,
  initialStyleId,
  onOpenGrammarInSandbox,
  onBuildVideo,
  onCopyFeedback,
}: PromptStudioViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('builder');

  // 7-element Prompt Builder state
  const [subject, setSubject] = useState('Cara kerja enkripsi end-to-end pada aplikasi pesan');
  const [audience, setAudience] = useState('Pengguna umum non-teknis usia 20–35 tahun');
  const [aspect, setAspect] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [platform, setPlatform] = useState('Instagram Reels / YouTube Shorts');
  const [duration, setDuration] = useState('sekitar 30 detik');
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [narration, setNarration] = useState<'narrated' | 'music-only'>('narrated');
  const [savePath, setSavePath] = useState('~/films/enkripsi-e2e');
  const [grammarId, setGrammarId] = useState<string>(initialGrammarId);
  const [styleId, setStyleId] = useState<string>(initialStyleId ?? '');
  const [requireStillsAndQa, setRequireStillsAndQa] = useState<boolean>(true);
  const [outputLang, setOutputLang] = useState<'en' | 'id'>('en');

  // Library filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | 'Favorit' | PromptCategory>('Semua');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Persisted favorites & briefs
  const [savedBriefs, setSavedBriefs] = useState<SavedBrief[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BRIEFS_KEY);
      return raw ? (JSON.parse(raw) as SavedBrief[]) : [];
    } catch {
      return [];
    }
  });

  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FAVS_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [1, 9, 10, 21];
    } catch {
      return [1, 9, 10, 21];
    }
  });

  useEffect(() => {
    setGrammarId(initialGrammarId);
  }, [initialGrammarId]);

  useEffect(() => {
    if (initialStyleId) {
      setStyleId(initialStyleId);
      setSubTab('builder');
    }
  }, [initialStyleId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BRIEFS_KEY, JSON.stringify(savedBriefs));
    } catch {
      // ignore quota errors
    }
  }, [savedBriefs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAVS_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore quota errors
    }
  }, [favoriteIds]);

  const selectedGrammar = ANIMATION_GRAMMARS.find((g) => g.id === grammarId);
  const selectedStyle = STYLE_RECIPES.find((s) => s.id === styleId);

  // Real-time anti-failure prompt linter grounded in README §8 & §9
  const warnings = useMemo(() => {
    const list: string[] = [];
    const combined = `${subject} ${duration} ${audience}`.toLowerCase();

    if (subject.trim().length < 8) {
      list.push('Subjek terlalu singkat — agen tidak bisa menebak inti cerita tanpa topik spesifik.');
    }
    if (
      narration === 'narrated' &&
      /(tepat|exact|persis|padatkan|squeeze)/i.test(duration)
    ) {
      list.push(
        'Aturan keras #3: Jangan memaksa durasi kaku pada film bernarasi. Gunakan "sekitar N detik" agar suara mengikuti durasi terukur.'
      );
    }
    if (/(wajah asli|foto orang|real face|lip-sync|stock footage|video nyata)/i.test(combined)) {
      list.push(
        'Di luar cakupan: pulupulu-motion menolak animasi wajah asli, lip-sync, dan stock footage. Ganti ke diagram vektor atau overlay talking-head.'
      );
    }
    if (/(viral|keren saja|profesional saja)/i.test(combined)) {
      list.push(
        'Hindari kata sifat kabur seperti "viral". Sebutkan grammar, palet, atau gerbang verifikasi om qa.'
      );
    }
    if (!requireStillsAndQa) {
      list.push(
        'Sangat disarankan tetap menyertakan pos cek om still & om qa sebelum render penuh agar kesalahan tertangkap dalam detik.'
      );
    }
    return list;
  }, [subject, duration, audience, narration, requireStillsAndQa]);

  const generatedPrompt = useMemo(() => {
    const dims =
      aspect === '9:16'
        ? 'vertical 1080x1920 (9:16)'
        : aspect === '16:9'
          ? 'landscape 1920x1080 (16:9)'
          : 'square 1080x1080 (1:1)';

    if (outputLang === 'en') {
      const lines = [
        `Build a ${duration} ${dims} film for ${platform} about: ${subject || '[state your subject]'}.`,
        `Target audience: ${audience || 'general viewers'}.`,
        `Language: ${
          language === 'id'
            ? 'Indonesian on screen and Indonesian narration (verify with scripts/lang-audit.py --lang id)'
            : 'English on screen and English narration (verify with scripts/lang-audit.py --lang en)'
        }.`,
        narration === 'narrated'
          ? 'Narration: measured speech first via timeline.json — caption must match spoken words verbatim while keeping digits on screen. Do not compress speech to force an exact second count.'
          : 'Audio: music and sound effects only, no voice narration.',
        selectedGrammar
          ? `Animation grammar: follow ${selectedGrammar.code} (${selectedGrammar.name}).`
          : '',
        selectedStyle
          ? `Visual style: follow references/art-motion/style-recipes/${selectedStyle.id}.md (${selectedStyle.name}, palette ${selectedStyle.palette.join(', ')}).`
          : '',
        requireStillsAndQa
          ? 'Checkpoints: show om still frames on key beats before rendering, run om qa and scripts/deliver_check.py, and stamp data-om-signature="off".'
          : '',
        `Save project and final MP4 to ${savePath || '~/films/project'}.`,
      ];
      return lines.filter(Boolean).join('\n');
    }

    const linesId = [
      `Buatkan film ${dims} berdurasi ${duration} untuk ${platform} tentang: ${subject || '[isi subjek]'}.`,
      `Target audiens: ${audience || 'penonton umum'}.`,
      `Bahasa: ${
        language === 'id'
          ? 'Bahasa Indonesia pada teks layar dan narasi (audit dengan scripts/lang-audit.py --lang id)'
          : 'Bahasa Inggris pada teks layar dan narasi (audit dengan scripts/lang-audit.py --lang en)'
      }.`,
      narration === 'narrated'
        ? 'Narasi: ukur audio terlebih dahulu lewat timeline.json — caption layar wajib persis sama dengan ucapan sambil memakai angka digit, jangan memadatkan tempo suara.'
        : 'Audio: musik latar dan efek suara saja, tanpa narasi suara.',
      selectedGrammar
        ? `Grammar animasi: ikuti kartu ${selectedGrammar.code} (${selectedGrammar.name}).`
        : '',
      selectedStyle
        ? `Arahan gaya seni: ikuti references/art-motion/style-recipes/${selectedStyle.id}.md (${selectedStyle.name}, palet ${selectedStyle.palette.join(', ')}).`
        : '',
      requireStillsAndQa
        ? 'Pos verifikasi: tampilkan pratinjau om still sebelum render penuh, jalankan om qa serta scripts/deliver_check.py, dan pasang data-om-signature="off".'
        : '',
      `Simpan proyek dan MP4 akhir ke ${savePath || '~/films/proyek'}.`,
    ];
    return linesId.filter(Boolean).join('\n');
  }, [
    aspect,
    duration,
    platform,
    subject,
    audience,
    language,
    narration,
    selectedGrammar,
    selectedStyle,
    requireStillsAndQa,
    savePath,
    outputLang,
  ]);

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    onCopyFeedback(label);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleSaveBrief = () => {
    const next: SavedBrief = {
      id: `${Date.now()}`,
      createdAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      subject: subject.trim() || 'Brief Tanpa Judul',
      grammarId,
      styleId,
      promptText: generatedPrompt,
    };
    setSavedBriefs((prev) => [next, ...prev].slice(0, 12));
    onCopyFeedback('Brief tersimpan di browser');
  };

  const toggleFavorite = (id: number) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredPrompts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EXAMPLE_PROMPTS.filter((p) => {
      if (categoryFilter === 'Favorit' && !favoriteIds.includes(p.id)) return false;
      if (
        categoryFilter !== 'Semua' &&
        categoryFilter !== 'Favorit' &&
        p.category !== categoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.titleId.toLowerCase().includes(q) ||
        p.promptEn.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.whyItWorksId.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, categoryFilter, favoriteIds]);

  return (
    <div className="space-y-6 pb-16">
      {/* Header & Sub-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
            <span>Rekayasa Brief Film</span>
            <span aria-hidden="true">·</span>
            <span>README §7–§9</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Prompt Builder &amp; 41 Contoh Prompt Asli
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
          {(
            [
              { id: 'builder', label: 'Prompt Builder (7 Elemen)' },
              { id: 'library', label: '41 Contoh Prompt' },
              { id: 'antipatterns', label: '6 Prompt Gagal' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id ? 'bg-[#202432] text-white' : 'text-[#9AA1B2] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ====== SUBTAB 1: 7-Element Prompt Builder ====== */}
      {subTab === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <div className="xl:col-span-7 bg-[#11131A] border border-white/[0.08] rounded-lg p-6 space-y-5">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-white">
                7 Komponen Wajib Brief pulupulu-motion
              </h2>
              <p className="text-xs text-[#9AA1B2]">
                Agen bekerja optimal bila tujuh komponen inti di bawah ini ditetapkan secara
                eksplisit sebelum menulis kode HTML.
              </p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pb-subject" className="block text-xs text-[#D2D6E0]">
                  1. Subjek Film
                </label>
                <input
                  id="pb-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Contoh: Penemuan barcode di supermarket 1974"
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pb-audience" className="block text-xs text-[#D2D6E0]">
                    2. Audiens Target
                  </label>
                  <input
                    id="pb-audience"
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    placeholder="Contoh: Manajer gudang, bukan anak-anak"
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pb-platform" className="block text-xs text-[#D2D6E0]">
                    3. Platform &amp; Rasio Aspek
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="pb-platform"
                      value={aspect}
                      onChange={(e) => {
                        const val = e.target.value as '9:16' | '16:9' | '1:1';
                        setAspect(val);
                        setPlatform(
                          val === '9:16'
                            ? 'Instagram Reels / YouTube Shorts'
                            : val === '16:9'
                              ? 'YouTube / Presentasi Lanskap'
                              : 'LinkedIn / Feed Persegi'
                        );
                      }}
                      className="bg-[#090A0E] border border-white/[0.12] rounded-md px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F05A28]"
                    >
                      <option value="9:16">9:16</option>
                      <option value="16:9">16:9</option>
                      <option value="1:1">1:1</option>
                    </select>
                    <input
                      type="text"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      className="flex-1 bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pb-duration" className="block text-xs text-[#D2D6E0]">
                    4. Perkiraan Durasi
                  </label>
                  <input
                    id="pb-duration"
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pb-lang" className="block text-xs text-[#D2D6E0]">
                    5. Bahasa Film
                  </label>
                  <select
                    id="pb-lang"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'id' | 'en')}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  >
                    <option value="id">Bahasa Indonesia</option>
                    <option value="en">Bahasa Inggris</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pb-narration" className="block text-xs text-[#D2D6E0]">
                    6. Narasi / Suara
                  </label>
                  <select
                    id="pb-narration"
                    value={narration}
                    onChange={(e) => setNarration(e.target.value as 'narrated' | 'music-only')}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  >
                    <option value="narrated">Dengan Narasi Terukur</option>
                    <option value="music-only">Musik &amp; SFX Saja</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="pb-save" className="block text-xs text-[#D2D6E0]">
                    7. Direktori Simpan
                  </label>
                  <input
                    id="pb-save"
                    type="text"
                    value={savePath}
                    onChange={(e) => setSavePath(e.target.value)}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F05A28]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pb-grammar" className="block text-xs text-[#D2D6E0]">
                    Grammar (Opsional)
                  </label>
                  <select
                    id="pb-grammar"
                    value={grammarId}
                    onChange={(e) => setGrammarId(e.target.value)}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  >
                    {ANIMATION_GRAMMARS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.code} · {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="pb-style" className="block text-xs text-[#D2D6E0]">
                    Resep Gaya (Opsional)
                  </label>
                  <select
                    id="pb-style"
                    value={styleId}
                    onChange={(e) => setStyleId(e.target.value)}
                    className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
                  >
                    <option value="">Otomatis ikuti grammar</option>
                    {STYLE_RECIPES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} · {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireStillsAndQa}
                  onChange={(e) => setRequireStillsAndQa(e.target.checked)}
                  className="mt-0.5 accent-[#F05A28]"
                />
                <span className="text-xs text-[#B2B9C8] leading-relaxed">
                  Sertakan kewajiban inspeksi still frame (<code className="text-[#ECEEF2]">om still</code>),
                  gerbang mutu (<code className="text-[#ECEEF2]">om qa</code> &amp;{' '}
                  <code className="text-[#ECEEF2]">deliver_check.py</code>), dan{' '}
                  <code className="text-[#ECEEF2]">data-om-signature=&quot;off&quot;</code>.
                </span>
              </label>
            </div>
          </div>

          {/* Right Live Output + Validator + Saved History */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">Pratinjau Prompt Siap Kirim</h3>
                <div className="inline-flex items-center gap-1 p-0.5 bg-[#090A0E] border border-white/[0.08] rounded-md">
                  <button
                    type="button"
                    onClick={() => setOutputLang('en')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      outputLang === 'en' ? 'bg-[#202432] text-white' : 'text-[#7F8799]'
                    }`}
                  >
                    EN (Agen)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutputLang('id')}
                    className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                      outputLang === 'id' ? 'bg-[#202432] text-white' : 'text-[#7F8799]'
                    }`}
                  >
                    ID
                  </button>
                </div>
              </div>

              <pre className="bg-[#090A0E] border border-white/[0.08] rounded-md p-4 text-xs font-mono text-[#ECEEF2] whitespace-pre-wrap leading-relaxed">
                {generatedPrompt}
              </pre>

              {/* Validation Feedback */}
              {warnings.length > 0 ? (
                <div className="bg-[#1C1410] border border-[#D97706]/35 rounded-md p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#F59E0B]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Peringatan Validasi Brief ({warnings.length})</span>
                  </div>
                  <ul className="space-y-1 text-xs text-[#E5C9A8] leading-relaxed">
                    {warnings.map((w) => (
                      <li key={w}>— {w}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="text-xs text-[#16A34A] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>Lolos pemeriksaan 7 elemen wajib &amp; anti-pola repositori.</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onBuildVideo({
                      prompt: generatedPrompt,
                      title: subject,
                      grammarId,
                      styleId: styleId || null,
                      aspect,
                    })
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Bangun Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(generatedPrompt, 'builder-out', 'Prompt Brief')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'builder-out' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSaveBrief}
                  className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>
              </div>
            </div>

            {/* Saved Briefs in localStorage */}
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-white">
                  Riwayat Brief Tersimpan ({savedBriefs.length})
                </h3>
                <span className="text-[11px] text-[#7F8799]">Penyimpanan lokal browser</span>
              </div>

              {savedBriefs.length === 0 ? (
                <p className="text-xs text-[#7F8799] leading-relaxed">
                  Belum ada brief tersimpan. Klik tombol <strong>Simpan</strong> di atas untuk
                  menyimpan racikan brief Anda.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.07]">
                  {savedBriefs.map((brief) => (
                    <div
                      key={brief.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="text-[#ECEEF2] font-medium truncate">{brief.subject}</p>
                        <p className="text-[11px] text-[#7F8799] font-mono">
                          {brief.grammarId} · {brief.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(brief.promptText, brief.id, 'Brief tersimpan')}
                          className="p-1.5 text-[#9AA1B2] hover:text-white cursor-pointer"
                          title="Salin brief"
                        >
                          {copiedKey === brief.id ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSavedBriefs((prev) => prev.filter((item) => item.id !== brief.id))
                          }
                          className="p-1.5 text-[#9AA1B2] hover:text-[#EF4444] cursor-pointer"
                          title="Hapus brief"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====== SUBTAB 2: 41 Real Example Prompts ====== */}
      {subTab === 'library' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#7F8799] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari dari 41 contoh prompt (mis. kurzgesagt, om qa, CSV, Bauhaus)..."
                className="w-full bg-[#11131A] border border-white/[0.1] rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#6E7688] focus:outline-none focus:border-[#F05A28]"
              />
            </div>
            <p className="text-xs font-mono tabular-nums text-[#9AA1B2]">
              Menampilkan {filteredPrompts.length} dari {EXAMPLE_PROMPTS.length} prompt
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
            {(['Semua', 'Favorit', ...PROMPT_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#202432] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                {cat === 'Favorit' ? `Favorit (${favoriteIds.length})` : cat}
              </button>
            ))}
          </div>

          {filteredPrompts.length === 0 ? (
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-10 text-center space-y-3">
              <p className="text-sm font-medium text-white">
                Tidak ada contoh prompt yang sesuai dengan filter Anda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('Semua');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tampilkan Semua 41 Prompt</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredPrompts.map((item) => {
                const isFav = favoriteIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    className="bg-[#11131A] border border-white/[0.08] rounded-lg p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7F8799]">
                            <span className="font-mono tabular-nums text-[#F05A28]">
                              #{String(item.id).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{item.aspect}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.duration}</span>
                          </div>
                          <h3 className="text-sm font-semibold text-white">{item.titleId}</h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavorite(item.id)}
                          title={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                          className={`p-1.5 rounded transition-colors cursor-pointer ${
                            isFav ? 'text-[#F05A28]' : 'text-[#6E7688] hover:text-white'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <blockquote className="bg-[#090A0E] border border-white/[0.07] rounded-md p-3.5 text-xs font-mono text-[#D8DCE6] leading-relaxed">
                        {item.promptEn}
                      </blockquote>

                      <p className="text-xs text-[#9AA1B2] leading-relaxed">
                        <span className="text-[#D2D6E0] font-medium">Mengapa efektif: </span>
                        {item.whyItWorksId}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.07]">
                      {item.templateTag ? (
                        <button
                          type="button"
                          onClick={() => onOpenGrammarInSandbox(item.templateTag!)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#B8BFCE] hover:text-white transition-colors cursor-pointer"
                        >
                          <Play className="w-3 h-3 text-[#F05A28]" />
                          <span>Sandbox {item.templateTag}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#6E7688]">Alur Tooling &amp; Audit</span>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onBuildVideo({
                              prompt: item.promptEn,
                              title: item.titleId,
                              grammarId: item.templateTag,
                              aspect:
                                item.aspect === '16:9' || item.aspect === '9:16'
                                  ? item.aspect
                                  : undefined,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>Bangun Video</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(item.promptEn, `ex-${item.id}`, `Prompt #${item.id}`)
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {copiedKey === `ex-${item.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                              <span>Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====== SUBTAB 3: 6 Anti-Pattern Failed Prompts ====== */}
      {subTab === 'antipatterns' && (
        <div className="space-y-4">
          <p className="text-sm text-[#9AA1B2] max-w-2xl">
            Enam contoh prompt yang didokumentasikan pada <code className="text-[#ECEEF2]">README §9</code>{' '}
            sebagai pola kegagalan paling umum beserta koreksi teknisnya.
          </p>
          <div className="bg-[#11131A] border border-white/[0.08] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-[#9AA1B2]">
                    <th className="py-3 px-4 font-medium">Prompt Bermasalah</th>
                    <th className="py-3 px-4 font-medium">Mengapa Gagal</th>
                    <th className="py-3 px-4 font-medium">Perbaikan yang Disarankan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-xs">
                  {FAILED_PROMPTS.map((row) => (
                    <tr key={row.badPrompt} className="hover:bg-white/[0.02]">
                      <td className="py-4 px-4 align-top font-medium text-[#EF4444] max-w-xs">
                        &ldquo;{row.badPrompt}&rdquo;
                      </td>
                      <td className="py-4 px-4 align-top text-[#B2B9C8] leading-relaxed max-w-sm">
                        {row.whyItFails}
                      </td>
                      <td className="py-4 px-4 align-top text-[#ECEEF2] leading-relaxed max-w-sm">
                        {row.betterAlternative}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
