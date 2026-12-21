import { useMemo, useState } from 'react';
import { Search, Play, Sparkles, Copy, Check, RotateCcw } from 'lucide-react';
import {
  STYLE_RECIPES,
  type StyleQuality,
  type StyleRecipe,
  type StyleTier,
} from '../data/stylesAndGrammars';

interface StylesCatalogViewProps {
  onTestInSandbox: (style: StyleRecipe) => void;
  onUseInPrompt: (style: StyleRecipe) => void;
  onCopyFeedback: (label: string) => void;
}

export function StylesCatalogView({
  onTestInSandbox,
  onUseInPrompt,
  onCopyFeedback,
}: StylesCatalogViewProps) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'Semua' | StyleTier>('Semua');
  const [qualityFilter, setQualityFilter] = useState<'Semua' | StyleQuality>('Semua');
  const [selectedId, setSelectedId] = useState<string>(STYLE_RECIPES[0].id);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const filteredStyles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STYLE_RECIPES.filter((s) => {
      if (tierFilter !== 'Semua' && s.tier !== tierFilter) return false;
      if (qualityFilter !== 'Semua' && s.quality !== qualityFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.era.toLowerCase().includes(q) ||
        s.technique.toLowerCase().includes(q)
      );
    });
  }, [query, tierFilter, qualityFilter]);

  const selectedStyle = useMemo(() => {
    return (
      filteredStyles.find((s) => s.id === selectedId) ??
      STYLE_RECIPES.find((s) => s.id === selectedId) ??
      filteredStyles[0] ??
      STYLE_RECIPES[0]
    );
  }, [filteredStyles, selectedId]);

  const resetFilters = () => {
    setQuery('');
    setTierFilter('Semua');
    setQualityFilter('Semua');
  };

  const handleCopyHex = (hex: string) => {
    navigator.clipboard.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    onCopyFeedback(`Warna ${hex}`);
    setTimeout(() => setCopiedHex(null), 1500);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
            <span>Pustaka Arahan Seni</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#D2D6E0]">
              references/art-motion/style-recipes/
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            57 Resep Gaya Seni &amp; Audit Kualitas
          </h1>
        </div>
        <p className="text-xs text-[#9AA1B2] font-mono tabular-nums">
          Menampilkan {filteredStyles.length} dari {STYLE_RECIPES.length} resep
        </p>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between border-y border-white/[0.08] py-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7F8799] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari gaya, era, atau teknik (mis. Bauhaus, halftone, Ghibli)..."
            className="w-full bg-[#11131A] border border-white/[0.1] rounded-md pl-9 pr-3 py-2 text-xs text-white placeholder:text-[#6E7688] focus:outline-none focus:border-[#F05A28]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg overflow-x-auto">
            {(['Semua', 'Lapisan Material', 'Spesimen Era', 'Riset Prototipe'] as const).map(
              (tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === tier
                      ? 'bg-[#202432] text-white'
                      : 'text-[#9AA1B2] hover:text-white'
                  }`}
                >
                  {tier}
                </button>
              )
            )}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
            {(['Semua', '★★★', '★★', '★', 'Prototipe'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQualityFilter(q)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  qualityFilter === q
                    ? 'bg-[#202432] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Catalog Grid */}
        <div className="xl:col-span-7">
          {filteredStyles.length === 0 ? (
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-10 text-center space-y-3">
              <p className="text-sm font-medium text-white">
                Tidak ada resep gaya yang cocok dengan filter saat ini.
              </p>
              <p className="text-xs text-[#9AA1B2]">
                Coba ubah kata kunci pencarian atau kembalikan semua kategori era.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filter</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredStyles.map((style) => {
                const isActive = selectedStyle.id === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setSelectedId(style.id)}
                    className={`text-left bg-[#11131A] border rounded-lg p-4 transition-colors space-y-3 cursor-pointer ${
                      isActive
                        ? 'border-[#F05A28] bg-[#151822]'
                        : 'border-white/[0.08] hover:border-white/[0.18]'
                    }`}
                  >
                    {/* 4-color palette ribbon */}
                    <div className="grid grid-cols-4 h-2 rounded-sm overflow-hidden">
                      {style.palette.map((hex, i) => (
                        <span key={`${style.id}-${i}`} style={{ backgroundColor: hex }} />
                      ))}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#7F8799]">
                        <span className="font-mono tabular-nums">
                          {style.id} · {style.era}
                        </span>
                        <span
                          className={
                            style.quality === '★★★'
                              ? 'text-[#F59E0B]'
                              : style.quality === '★'
                                ? 'text-[#EF4444]'
                                : 'text-[#9AA1B2]'
                          }
                        >
                          {style.quality}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-white leading-snug">
                        {style.name}
                      </h3>
                      <p className="text-xs text-[#9AA1B2] line-clamp-2 leading-relaxed">
                        {style.technique}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sticky Style Inspector */}
        <aside className="xl:col-span-5 xl:sticky xl:top-6 bg-[#11131A] border border-white/[0.08] rounded-lg p-6 space-y-5">
          {/* Palette Banner */}
          <div className="grid grid-cols-4 gap-2">
            {selectedStyle.palette.map((hex, idx) => (
              <button
                key={`${selectedStyle.id}-swatch-${idx}`}
                type="button"
                onClick={() => handleCopyHex(hex)}
                title={`Salin ${hex}`}
                className="group text-left space-y-1.5 cursor-pointer"
              >
                <div
                  className="h-14 rounded-md border border-white/15 transition-transform group-hover:-translate-y-0.5"
                  style={{ backgroundColor: hex }}
                />
                <div className="flex items-center justify-between font-mono text-[10px] text-[#9AA1B2] group-hover:text-white">
                  <span>{hex}</span>
                  {copiedHex === hex ? (
                    <Check className="w-3 h-3 text-[#16A34A]" />
                  ) : (
                    <Copy className="w-2.5 h-2.5 opacity-60" />
                  )}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-1.5 border-b border-white/[0.07] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA1B2]">
              <span className="font-mono text-[#F05A28]">{selectedStyle.id}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedStyle.tier}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedStyle.era}</span>
              <span aria-hidden="true">·</span>
              <span className="text-white">
                {selectedStyle.quality}
                {selectedStyle.isBenchmark ? ' (Benchmark)' : ''}
              </span>
            </div>
            <h2 className="text-xl font-semibold text-white">{selectedStyle.name}</h2>
          </div>

          <dl className="space-y-4 text-xs">
            <div className="space-y-1">
              <dt className="text-[#7F8799] font-medium">Teknik Renderer Inti</dt>
              <dd className="text-[#ECEEF2] leading-relaxed">{selectedStyle.technique}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#7F8799] font-medium">Pola Gerak Motif</dt>
              <dd className="text-[#D2D6E0] leading-relaxed">{selectedStyle.motifMotion}</dd>
            </div>
            <div className="space-y-1">
              <dt className="text-[#7F8799] font-medium">Transisi Masuk Khas</dt>
              <dd className="text-[#D2D6E0] leading-relaxed">{selectedStyle.transition}</dd>
            </div>
            <div className="space-y-1 pt-2 border-t border-white/[0.07]">
              <dt className="text-[#D97706] font-medium">Catatan Kelemahan Audit Repo</dt>
              <dd className="text-[#B2B9C8] leading-relaxed">{selectedStyle.weakness}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onTestInSandbox(selectedStyle)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Uji Palet di Sandbox</span>
            </button>
            <button
              type="button"
              onClick={() => onUseInPrompt(selectedStyle)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#ECEEF2] bg-[#171A23] hover:bg-[#212634] border border-white/[0.1] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#9AA1B2]" />
              <span>Pakai di Prompt Builder</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
