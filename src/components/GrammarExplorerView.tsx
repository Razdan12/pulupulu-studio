import { useState } from 'react';
import { Play, ArrowUpRight } from 'lucide-react';
import { ANIMATION_GRAMMARS, type AnimationGrammar } from '../data/stylesAndGrammars';

interface GrammarExplorerViewProps {
  onOpenGrammarInSandbox: (grammarId: string) => void;
  onUseGrammarInPrompt: (grammarId: string) => void;
}

export function GrammarExplorerView({
  onOpenGrammarInSandbox,
  onUseGrammarInPrompt,
}: GrammarExplorerViewProps) {
  const [groupFilter, setGroupFilter] = useState<'Semua' | AnimationGrammar['group']>('Semua');

  const items =
    groupFilter === 'Semua'
      ? ANIMATION_GRAMMARS
      : ANIMATION_GRAMMARS.filter((g) => g.group === groupFilter);

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
            <span>Struktur Narasi Visual</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#D2D6E0]">
              references/art-motion/animation-grammar/
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            9 Kartu Grammar Animasi Film
          </h1>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
          {(['Semua', 'Teknis & Produk', 'Editorial & Cerita'] as const).map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setGroupFilter(group)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                groupFilter === group
                  ? 'bg-[#202432] text-white'
                  : 'text-[#9AA1B2] hover:text-white'
              }`}
            >
              {group}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {items.map((grammar) => (
          <article
            key={grammar.id}
            className="bg-[#11131A] border border-white/[0.08] rounded-lg p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-4">
              {/* Top line metadata & palette strip */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
                  <span className="font-mono text-[#F05A28] font-medium">{grammar.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{grammar.group}</span>
                </div>
                <div className="flex items-center gap-1">
                  {grammar.defaultPalette.map((hex, i) => (
                    <span
                      key={`${grammar.id}-c-${i}`}
                      className="w-4 h-2.5 rounded-[2px] border border-white/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-lg font-semibold text-white">{grammar.name}</h2>
                <p className="text-sm leading-relaxed text-[#D2D6E0]">{grammar.oneLiner}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/[0.07] text-xs">
                <div className="space-y-1.5">
                  <p className="text-[#7F8799] font-medium">Elemen Visual Inti</p>
                  <ul className="space-y-1 text-[#B2B9C8]">
                    {grammar.visualElements.map((el) => (
                      <li key={el}>— {el}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[#7F8799] font-medium">Cocok Untuk</p>
                  <p className="text-[#B2B9C8] leading-relaxed">{grammar.idealFor.join(' · ')}</p>
                  <p className="text-[#7F8799] font-medium pt-2">Ritme Gerak</p>
                  <p className="text-[#B2B9C8] leading-relaxed">{grammar.rhythm}</p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.07] text-xs space-y-1">
                <span className="text-[#D97706] font-medium">Hindari: </span>
                <span className="text-[#9AA1B2]">{grammar.avoid}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
              <code className="text-[11px] font-mono text-[#7F8799] truncate max-w-[230px]">
                {grammar.demoRef}
              </code>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUseGrammarInPrompt(grammar.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#B8BFCE] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Jadikan Brief</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenGrammarInSandbox(grammar.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Simulasikan</span>
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
