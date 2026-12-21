import { useState } from 'react';
import {
  Check,
  Copy,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Terminal,
  ArrowRight,
  Play,
} from 'lucide-react';
import {
  REPO_META,
  CAPABILITIES,
  WORKFLOW_STEPS,
  HARD_RULES,
  QUALITY_GATES,
  RENDER_TRAPS,
  AGENT_SETUP,
  type QualityGate,
} from '../data/repoOverview';

interface OverviewViewProps {
  onOpenSandbox: () => void;
  onOpenStyles: () => void;
  onOpenPrompts: () => void;
  onCopyFeedback: (label: string) => void;
}

type DetailTab = 'scope' | 'gates' | 'traps' | 'setup';

export function OverviewView({
  onOpenSandbox,
  onOpenStyles,
  onOpenPrompts,
  onCopyFeedback,
}: OverviewViewProps) {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<DetailTab>('scope');
  const [gateCategory, setGateCategory] = useState<'Semua' | QualityGate['category']>('Semua');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeStep = WORKFLOW_STEPS[activeStepIndex];
  const supportedCaps = CAPABILITIES.filter((c) => c.supported);
  const unsupportedCaps = CAPABILITIES.filter((c) => !c.supported);

  const filteredGates =
    gateCategory === 'Semua'
      ? QUALITY_GATES
      : QUALITY_GATES.filter((g) => g.category === gateCategory);

  const handleCopy = (text: string, id: string, label: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedId(id);
    onCopyFeedback(label);
    setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Editorial Hero Section */}
      <section className="space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA1B2]">
                <span>Analisa Repositori</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#D2D6E0]">{REPO_META.repoName}</span>
                <span aria-hidden="true">·</span>
                <span>Lisensi {REPO_META.license}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] text-white max-w-2xl">
                Film motion graphics sebagai kode HTML dan GSAP, dirender lokal tanpa editor timeline.
              </h1>

              <p className="text-[15px] leading-relaxed text-[#A7AEBF] max-w-2xl">
                <strong className="text-[#ECEEF2] font-medium">pulupulu-motion</strong> adalah
                repositori <em>agent skill</em> yang melatih AI coding agent membangun video MP4
                deterministik dari satu halaman web. Proyek ini menyatukan renderer lokal{' '}
                <code className="text-[#ECEEF2] text-[13px] bg-white/[0.05] px-1.5 py-0.5 rounded">
                  huashu-motion
                </code>{' '}
                (CLI <code className="text-[#ECEEF2] text-[13px]">om</code>), 57 resep arahan seni,
                9 kartu grammar animasi, narasi DeepSeek TTS, serta 29 skrip QA Python yang ketat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenSandbox}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Jalankan Sandbox GSAP</span>
              </button>
              <button
                type="button"
                onClick={onOpenStyles}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#1E222E] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Jelajahi 57 Resep Gaya</span>
                <ArrowRight className="w-4 h-4 text-[#9AA1B2]" />
              </button>
              <button
                type="button"
                onClick={onOpenPrompts}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#B8BFCE] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Buka Prompt Builder</span>
              </button>
            </div>
          </div>

          {/* Right Architecture Stack Summary Card */}
          <div className="lg:col-span-4 bg-[#11131A] border border-white/[0.08] rounded-lg p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-1">
              <p className="text-xs text-[#9AA1B2]">Tumpukan Teknologi Lokal</p>
              <h2 className="text-lg font-semibold text-white">Tanpa Cloud Render Farm</h2>
            </div>

            <dl className="space-y-3.5 text-sm border-t border-white/[0.07] pt-4">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#9AA1B2]">Komposisi</dt>
                <dd className="font-mono text-xs text-[#ECEEF2] text-right">HTML5 + SVG + GSAP</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#9AA1B2]">Renderer CLI</dt>
                <dd className="font-mono text-xs text-[#ECEEF2] text-right">huashu-motion@0.5.1</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#9AA1B2]">Mesin Frame</dt>
                <dd className="font-mono text-xs text-[#ECEEF2] text-right">Google Chrome Lokal</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#9AA1B2]">Mux &amp; Loudness</dt>
                <dd className="font-mono text-xs text-[#ECEEF2] text-right">FFmpeg (-16 LUFS)</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#9AA1B2]">Narasi &amp; Audit</dt>
                <dd className="font-mono text-xs text-[#ECEEF2] text-right">Python 3.9+ &amp; DeepSeek</dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-white/[0.07] text-xs text-[#9AA1B2] leading-relaxed">
              Temuan audit repo: dari 57 resep gaya yang diklaim README, terdapat 36 produksi terukur
              (20 bintang tiga, 15 bintang dua, 1 bintang satu), 18 resep riset prototipe, dan 3 gaya ekstensi.
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-white/[0.08] divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
          {REPO_META.stats.map((item) => (
            <div key={item.label} className="py-5 px-4 first:pl-0 last:pr-0 space-y-1">
              <p className="text-xs text-[#9AA1B2]">{item.label}</p>
              <p className="text-3xl font-semibold font-mono tabular-nums text-white tracking-tight">
                {item.value}
              </p>
              <p className="text-xs text-[#7F8799]">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 9-Step Production Pipeline */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs text-[#9AA1B2]">Alur Kerja Deterministik</p>
            <h2 className="text-2xl font-semibold text-white">
              01. Pipeline Produksi 9 Langkah
            </h2>
          </div>
          <p className="text-sm text-[#9AA1B2] max-w-md">
            Satu beat = satu kalimat = satu shot. Klik setiap tahap untuk memeriksa perintah CLI,
            artefak input-output, dan gerbang verifikasinya.
          </p>
        </div>

        {/* Stepper Row */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
          {WORKFLOW_STEPS.map((step, idx) => {
            const isSelected = idx === activeStepIndex;
            return (
              <button
                key={step.step}
                type="button"
                onClick={() => setActiveStepIndex(idx)}
                className={`text-left px-3 py-2.5 rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#171A23] border-[#F05A28] text-white'
                    : 'bg-[#11131A] border-white/[0.07] text-[#9AA1B2] hover:text-white hover:border-white/[0.16]'
                }`}
              >
                <div className="font-mono tabular-nums text-[11px] text-[#7F8799]">
                  {String(step.step).padStart(2, '0')}
                </div>
                <div className="text-xs font-medium mt-0.5 truncate">{step.shortTitle}</div>
              </button>
            );
          })}
        </div>

        {/* Active Step Inspector Panel */}
        <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-6 lg:p-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
                <span className="font-mono tabular-nums text-[#F05A28]">
                  Tahap {String(activeStep.step).padStart(2, '0')} / 09
                </span>
                <span aria-hidden="true">·</span>
                <span>Alur Kerja SKILL.md</span>
              </div>
              <h3 className="text-xl font-semibold text-white">{activeStep.title}</h3>
              <p className="text-sm leading-relaxed text-[#B2B9C8]">{activeStep.summary}</p>
            </div>

            <div className="lg:w-[400px] shrink-0 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9AA1B2]">
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Perintah Utama</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(activeStep.command, `step-${activeStep.step}`, 'Perintah CLI')
                  }
                  className="inline-flex items-center gap-1 text-xs text-[#B8BFCE] hover:text-white transition-colors cursor-pointer"
                >
                  {copiedId === `step-${activeStep.step}` ? (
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
              <pre className="bg-[#090A0E] border border-white/[0.08] rounded-md p-3.5 text-xs font-mono text-[#ECEEF2] overflow-x-auto whitespace-pre-wrap break-all">
                {activeStep.command}
              </pre>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5 border-t border-white/[0.07] text-sm">
            <div className="space-y-1">
              <p className="text-xs text-[#7F8799]">Input Tahap</p>
              <p className="text-[#ECEEF2]">{activeStep.artifactIn}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#7F8799]">Output Artefak</p>
              <p className="text-[#ECEEF2]">{activeStep.artifactOut}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#7F8799]">Gerbang Verifikasi</p>
              <p className="text-[#D2D6E0]">{activeStep.gateNote}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Technical Analysis Segmented Tabs */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h2 className="text-2xl font-semibold text-white">02. Bedah Teknis &amp; Audit Mutu</h2>
            <p className="text-sm text-[#9AA1B2] mt-1">
              Batasan kapabilitas, aturan keras produksi, skrip gerbang QA, dan jebakan render nyata.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg overflow-x-auto">
            {(
              [
                { id: 'scope', label: 'Kapabilitas & Aturan' },
                { id: 'gates', label: '9 Gerbang QA' },
                { id: 'traps', label: '7 Jebakan Render' },
                { id: 'setup', label: 'Instalasi Agen' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#202432] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: Scope & 6 Hard Rules */}
        {activeTab === 'scope' && (
          <div className="space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">Yang Unggul Dibuat</h3>
                  <span className="text-xs text-[#16A34A] font-medium">Didukung Penuh</span>
                </div>
                <div className="divide-y divide-white/[0.07] border-t border-b border-white/[0.07]">
                  {supportedCaps.map((item) => (
                    <div key={item.title} className="py-3.5 flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-[#ECEEF2]">{item.title}</p>
                        <p className="text-xs leading-relaxed text-[#9AA1B2]">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white">Yang Wajib Ditolak</h3>
                  <span className="text-xs text-[#DC2626] font-medium">Di Luar Cakupan</span>
                </div>
                <div className="divide-y divide-white/[0.07] border-t border-b border-white/[0.07]">
                  {unsupportedCaps.map((item) => (
                    <div key={item.title} className="py-3.5 flex items-start gap-3">
                      <XCircle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-[#ECEEF2]">{item.title}</p>
                        <p className="text-xs leading-relaxed text-[#9AA1B2]">{item.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[#7F8799] leading-relaxed pt-1">
                  Filosofi repo ini jujur di awal: menggambar ulang rekaman arsip atau wajah asli
                  bukanlah pilihan gaya, melainkan cacat keaslian sumber.
                </p>
              </div>
            </div>

            {/* 6 Hard Rules */}
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-semibold text-white">
                  6 Aturan Keras dari Pengalaman Produksi
                </h3>
                <p className="text-sm text-[#9AA1B2]">
                  Pelajaran teknis yang dibakukan langsung menjadi skrip pemblokir di dalam repositori.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {HARD_RULES.map((hr) => (
                  <div
                    key={hr.index}
                    className="bg-[#11131A] border border-white/[0.08] rounded-lg p-5 space-y-2.5"
                  >
                    <span className="font-mono tabular-nums text-xs text-[#F05A28]">
                      Aturan {hr.index}
                    </span>
                    <h4 className="text-sm font-semibold text-white leading-snug">{hr.rule}</h4>
                    <p className="text-xs leading-relaxed text-[#9AA1B2]">{hr.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Quality Gates */}
        {activeTab === 'gates' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
                {(['Semua', 'Preflight', 'Konten', 'Audio', 'Delivery'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGateCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      gateCategory === cat
                        ? 'bg-[#202432] text-white'
                        : 'text-[#9AA1B2] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#9AA1B2] font-mono tabular-nums">
                Menampilkan {filteredGates.length} dari {QUALITY_GATES.length} gerbang pemblokir
              </p>
            </div>

            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-xs text-[#9AA1B2]">
                      <th className="py-3 px-4 font-medium">Gerbang</th>
                      <th className="py-3 px-4 font-medium">Perintah</th>
                      <th className="py-3 px-4 font-medium">Yang Dibuktikan</th>
                      <th className="py-3 px-4 font-medium">Tindakan Jika Gagal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs">
                    {filteredGates.map((gate) => (
                      <tr key={gate.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-[#ECEEF2] whitespace-nowrap">
                            {gate.name}
                          </div>
                          <div className="text-[11px] text-[#7F8799] mt-0.5">{gate.category}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-start gap-2">
                            <code className="font-mono text-[11px] text-[#D8DCE6] bg-[#090A0E] px-2 py-1 rounded border border-white/[0.06]">
                              {gate.command}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopy(gate.command, gate.id, gate.name)}
                              title="Salin perintah"
                              className="p-1 text-[#7F8799] hover:text-white transition-colors shrink-0 cursor-pointer"
                            >
                              {copiedId === gate.id ? (
                                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-[#B2B9C8] leading-relaxed max-w-xs">
                          {gate.proves}
                        </td>
                        <td className="py-3.5 px-4 align-top text-[#9AA1B2] leading-relaxed max-w-xs">
                          {gate.onFailure}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Render Traps */}
        {activeTab === 'traps' && (
          <div className="space-y-4">
            <p className="text-sm text-[#9AA1B2]">
              Dirangkum dari <code className="text-[#ECEEF2] text-xs">references/render-traps.md</code>{' '}
              — daftar kegagalan nyata yang pernah menghasilkan frame hitam, render macet di frame 1,
              atau video 0 byte.
            </p>
            <div className="divide-y divide-white/[0.08] border border-white/[0.08] rounded-lg bg-[#11131A]">
              {RENDER_TRAPS.map((trap) => (
                <div
                  key={trap.id}
                  className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
                >
                  <div className="lg:col-span-4 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 ${
                          trap.impact === 'Kritis' ? 'text-[#DC2626]' : 'text-[#D97706]'
                        }`}
                      />
                      <span
                        className={trap.impact === 'Kritis' ? 'text-[#EF4444]' : 'text-[#F59E0B]'}
                      >
                        Dampak {trap.impact}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white leading-snug">{trap.symptom}</p>
                  </div>
                  <div className="lg:col-span-4 space-y-1">
                    <p className="text-[11px] text-[#7F8799]">Akar Penyebab</p>
                    <p className="text-xs leading-relaxed text-[#B2B9C8]">{trap.cause}</p>
                  </div>
                  <div className="lg:col-span-4 space-y-1">
                    <p className="text-[11px] text-[#7F8799]">Perbaikan Wajib</p>
                    <p className="text-xs leading-relaxed text-[#ECEEF2]">{trap.fix}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: Agent Setup */}
        {activeTab === 'setup' && (
          <div className="space-y-6">
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Langkah Awal: Pasang Renderer &amp; Kloning Skill
                  </h3>
                  <p className="text-xs text-[#9AA1B2] mt-0.5">
                    Jangan pernah menjalankan npx berulang kali per perintah karena memperlambat
                    om check dan om still puluhan kali.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      'npm install -g huashu-motion@0.5.1\ngit clone https://github.com/Alucard0x1/pulupulu-motion.git\npython scripts/doctor.py',
                      'setup-cmd',
                      'Perintah instalasi'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#222736] border border-white/[0.1] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedId === 'setup-cmd' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Perintah</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="bg-[#090A0E] border border-white/[0.08] rounded-md p-4 text-xs font-mono text-[#ECEEF2] overflow-x-auto">
{`npm install -g huashu-motion@0.5.1
git clone https://github.com/Alucard0x1/pulupulu-motion.git
python scripts/doctor.py`}
              </pre>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {AGENT_SETUP.map((item) => (
                <div
                  key={item.agent}
                  className="bg-[#11131A] border border-white/[0.08] rounded-lg p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-white">{item.agent}</h4>
                    <code className="text-[11px] font-mono text-[#F05A28]">{item.path}</code>
                  </div>
                  <p className="text-xs leading-relaxed text-[#9AA1B2]">{item.trigger}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
