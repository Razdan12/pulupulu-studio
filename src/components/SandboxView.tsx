import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
  Code2,
  SlidersHorizontal,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import {
  ANIMATION_GRAMMARS,
  STYLE_RECIPES,
  type AnimationGrammar,
  type StyleRecipe,
} from '../data/stylesAndGrammars';

type AspectRatio = '16:9' | '9:16' | '1:1';

interface SandboxViewProps {
  selectedGrammarId: string;
  selectedStyleId: string | null;
  onSelectGrammar: (id: string) => void;
  onSelectStyle: (id: string | null) => void;
  onCopyFeedback: (label: string) => void;
}

const TOTAL_DURATION = 6.0;
const FPS = 30;

function formatTimecode(sec: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION, sec));
  const whole = Math.floor(clamped);
  const hundredths = Math.floor((clamped - whole) * 100);
  return `00:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function SandboxView({
  selectedGrammarId,
  selectedStyleId,
  onSelectGrammar,
  onSelectStyle,
  onCopyFeedback,
}: SandboxViewProps) {
  const grammar: AnimationGrammar = useMemo(
    () => ANIMATION_GRAMMARS.find((g) => g.id === selectedGrammarId) ?? ANIMATION_GRAMMARS[7],
    [selectedGrammarId]
  );

  const activeStyle: StyleRecipe | null = useMemo(
    () => (selectedStyleId ? STYLE_RECIPES.find((s) => s.id === selectedStyleId) ?? null : null),
    [selectedStyleId]
  );

  const [aspect, setAspect] = useState<AspectRatio>('16:9');
  const [headline, setHeadline] = useState(grammar.defaultHeadline);
  const [subline, setSubline] = useState(grammar.defaultSubline);
  const [metric, setMetric] = useState(grammar.defaultMetric);
  const [customAccent, setCustomAccent] = useState<string>('');
  const [speed, setSpeed] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);
  const [showCode, setShowCode] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  // Sync default copy when switching grammar
  useEffect(() => {
    setHeadline(grammar.defaultHeadline);
    setSubline(grammar.defaultSubline);
    setMetric(grammar.defaultMetric);
  }, [grammar]);

  // Resolve active 4-color palette (Style overrides grammar palette; custom accent overrides slot 2)
  const palette = useMemo<[string, string, string, string]>(() => {
    const base = activeStyle ? activeStyle.palette : grammar.defaultPalette;
    return [base[0], base[1], customAccent || base[2], base[3]];
  }, [activeStyle, grammar, customAccent]);

  // Build deterministic GSAP timeline whenever grammar, aspect, palette, or copy changes
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        repeat: 0,
        onUpdate: () => {
          setProgress(tl.progress());
        },
        onComplete: () => {
          setIsPlaying(false);
        },
      });

      // Shared quiet progress rail on the right edge (if present)
      const rail = container.querySelector('.gs-rail-fill');
      if (rail) {
        tl.fromTo(
          rail,
          { scaleY: 0, transformOrigin: 'top center' },
          { scaleY: 1, duration: TOTAL_DURATION, ease: 'none' },
          0
        );
      }

      if (grammar.id === 'y5_kinetic_type') {
        tl.from('.gs-kt-kicker', { y: 18, opacity: 0, duration: 0.35, ease: 'power3.out' }, 0.15)
          .from(
            '.gs-kt-word',
            { yPercent: 115, opacity: 0, stagger: 0.14, duration: 0.42, ease: 'power4.out' },
            0.4
          )
          .fromTo(
            '.gs-kt-highlight',
            { scaleX: 0, transformOrigin: 'left center' },
            { scaleX: 1, duration: 0.38, ease: 'power3.out' },
            1.15
          )
          .from('.gs-kt-sub', { y: 16, opacity: 0, duration: 0.45, ease: 'power2.out' }, 1.55)
          .from('.gs-kt-metric', { y: 20, opacity: 0, duration: 0.4, ease: 'power3.out' }, 2.15)
          .to('.gs-kt-grid', { y: -14, duration: 3.2, ease: 'none' }, 2.4)
          .to({}, { duration: 0.4 }, 5.6);
      } else if (grammar.id === 't1_3b1b') {
        const path = container.querySelector('.gs-math-curve') as SVGPathElement | null;
        if (path) {
          const len = path.getTotalLength();
          gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
          tl.to(path, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }, 0.6);
        }
        tl.from('.gs-math-axis', { scaleX: 0, opacity: 0, stagger: 0.12, duration: 0.5, ease: 'power2.out' }, 0.15)
          .from('.gs-math-title', { y: 14, opacity: 0, duration: 0.45, ease: 'power2.out' }, 0.3)
          .from('.gs-math-vector', { scale: 0, opacity: 0, transformOrigin: 'left bottom', duration: 0.75, ease: 'power3.out' }, 1.55)
          .from('.gs-math-eq', { y: 14, opacity: 0, duration: 0.5, ease: 'power2.out' }, 2.35)
          .to('.gs-math-vector', { rotation: -14, duration: 1.4, ease: 'power2.inOut' }, 3.1)
          .to({}, { duration: 1.5 }, 4.5);
      } else if (grammar.id === 't2_keynote_ui') {
        tl.from('.gs-ui-card', { y: 36, opacity: 0, scale: 0.96, duration: 0.55, ease: 'back.out(1.15)' }, 0.2)
          .from('.gs-ui-row', { x: -16, opacity: 0, stagger: 0.11, duration: 0.38, ease: 'power3.out' }, 0.75)
          .from('.gs-ui-focus', { scale: 0.92, opacity: 0, duration: 0.4, ease: 'power3.out' }, 1.55)
          .from('.gs-ui-metric', { y: 20, opacity: 0, duration: 0.45, ease: 'power3.out' }, 2.05)
          .to('.gs-ui-focus', { y: -4, duration: 0.8, ease: 'power2.inOut' }, 2.8)
          .to({}, { duration: 2.4 }, 3.6);
      } else if (grammar.id === 't3_finance_chart') {
        tl.from('.gs-chart-axis', { scaleX: 0, transformOrigin: 'left center', duration: 0.4, ease: 'power2.out' }, 0.15)
          .from('.gs-chart-title', { y: 12, opacity: 0, duration: 0.4, ease: 'power2.out' }, 0.25)
          .from(
            '.gs-chart-bar',
            { scaleY: 0, transformOrigin: 'bottom center', stagger: 0.12, duration: 0.55, ease: 'power3.out' },
            0.65
          )
          .from('.gs-chart-callout', { y: -12, opacity: 0, duration: 0.45, ease: 'power3.out' }, 1.95)
          .from('.gs-chart-source', { opacity: 0, duration: 0.35 }, 2.4)
          .to({}, { duration: 3.2 }, 2.8);
      } else if (grammar.id === 'y1_kurzgesagt') {
        tl.from('.gs-kz-planet', { scale: 0.45, opacity: 0, duration: 0.8, ease: 'back.out(1.25)' }, 0.2)
          .from('.gs-kz-ring', { scale: 0.7, opacity: 0, stagger: 0.15, duration: 0.65, ease: 'power2.out' }, 0.65)
          .from('.gs-kz-node', { scale: 0, opacity: 0, stagger: 0.14, duration: 0.45, ease: 'back.out(1.4)' }, 1.15)
          .from('.gs-kz-copy', { y: 18, opacity: 0, duration: 0.45, ease: 'power3.out' }, 1.7)
          .to('.gs-kz-orbit', { rotation: 28, transformOrigin: 'center center', duration: 3.8, ease: 'power1.inOut' }, 1.9)
          .to({}, { duration: 0.3 }, 5.7);
      } else if (grammar.id === 'y2_vox') {
        tl.from('.gs-vox-card-1', { y: 34, rotation: -8, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.2)
          .from('.gs-vox-card-2', { y: 30, rotation: 6, opacity: 0, duration: 0.5, ease: 'power3.out' }, 0.65)
          .fromTo(
            '.gs-vox-marker',
            { scaleX: 0, transformOrigin: 'left center' },
            { scaleX: 1, duration: 0.55, ease: 'power2.inOut' },
            1.35
          )
          .from('.gs-vox-string', { scaleX: 0, transformOrigin: 'left center', duration: 0.5, ease: 'power2.out' }, 1.95)
          .to('.gs-vox-desk', { scale: 1.04, x: -8, duration: 2.6, ease: 'power1.inOut' }, 2.5)
          .to({}, { duration: 0.9 }, 5.1);
      } else if (grammar.id === 'y3_whiteboard') {
        const strokes = container.querySelectorAll('.gs-wb-stroke');
        strokes.forEach((el) => {
          const path = el as SVGGeometryElement;
          const len = typeof path.getTotalLength === 'function' ? path.getTotalLength() : 280;
          gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
        });
        tl.from('.gs-wb-title', { opacity: 0, y: 8, duration: 0.35 }, 0.15)
          .to(strokes, { strokeDashoffset: 0, stagger: 0.35, duration: 0.85, ease: 'power1.inOut' }, 0.45)
          .from('.gs-wb-label', { opacity: 0, y: 8, stagger: 0.25, duration: 0.35 }, 1.2)
          .to('.gs-wb-board', { scale: 0.92, duration: 1.2, ease: 'power2.inOut' }, 3.8)
          .to({}, { duration: 1.0 }, 5.0);
      } else if (grammar.id === 'y4_storytime') {
        tl.from('.gs-st-char', { scale: 0.85, y: 20, opacity: 0, duration: 0.18, ease: 'expo.out' }, 0.2)
          .from('.gs-st-bubble-1', { scale: 0.8, opacity: 0, duration: 0.12, ease: 'expo.out' }, 0.75)
          .to('.gs-st-char', { rotation: -4, y: -6, duration: 0.1, ease: 'steps(1)' }, 1.9)
          .from('.gs-st-bubble-2', { scale: 0.8, opacity: 0, duration: 0.12, ease: 'expo.out' }, 2.05)
          .to('.gs-st-stage', { scale: 1.12, y: -8, duration: 0.14, ease: 'expo.out' }, 3.4)
          .from('.gs-st-punch', { scale: 0.75, opacity: 0, duration: 0.14, ease: 'expo.out' }, 3.55)
          .to({}, { duration: 2.3 }, 3.7);
      } else {
        // y6_presenter_explainer
        tl.from('.gs-pr-chapter', { x: -24, opacity: 0, duration: 0.45, ease: 'power3.out' }, 0.2)
          .from('.gs-pr-sheet', { y: 32, opacity: 0, duration: 0.55, ease: 'power3.out' }, 0.65)
          .from('.gs-pr-point', { x: 16, opacity: 0, stagger: 0.18, duration: 0.38, ease: 'power2.out' }, 1.35)
          .from('.gs-pr-callout', { scale: 0.9, opacity: 0, duration: 0.4, ease: 'back.out(1.2)' }, 2.35)
          .to({}, { duration: 3.25 }, 2.75);
      }

      tl.timeScale(speed);
      tlRef.current = tl;
      tl.play(0);
      setIsPlaying(true);
    }, container);

    return () => {
      ctx.revert();
      tlRef.current = null;
    };
  }, [grammar.id, aspect, palette, headline, subline, metric]);

  useEffect(() => {
    if (tlRef.current) {
      tlRef.current.timeScale(speed);
    }
  }, [speed]);

  const togglePlay = () => {
    const tl = tlRef.current;
    if (!tl) return;
    if (tl.isActive()) {
      tl.pause();
      setIsPlaying(false);
    } else {
      if (tl.progress() >= 0.995) {
        tl.play(0);
      } else {
        tl.play();
      }
      setIsPlaying(true);
    }
  };

  const handleRestart = () => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.play(0);
    setIsPlaying(true);
  };

  const handleScrub = (nextProgress: number) => {
    const tl = tlRef.current;
    if (!tl) return;
    tl.pause();
    tl.progress(nextProgress);
    setProgress(nextProgress);
    setIsPlaying(false);
  };

  const handleStep = (deltaSec: number) => {
    const currentSec = progress * TOTAL_DURATION;
    const nextProgress = Math.max(0, Math.min(1, (currentSec + deltaSec) / TOTAL_DURATION));
    handleScrub(nextProgress);
  };

  const generatedCode = useMemo(() => {
    const dims =
      aspect === '16:9'
        ? { w: 1920, h: 1080 }
        : aspect === '9:16'
          ? { w: 1080, h: 1920 }
          : { w: 1080, h: 1080 };
    return `<!-- Kontrak Halaman pulupulu-motion (${grammar.code}${activeStyle ? ` + ${activeStyle.id}` : ''}) -->
<div id="film"
  data-om-width="${dims.w}"
  data-om-height="${dims.h}"
  data-om-fps="${FPS}"
  data-om-duration="${TOTAL_DURATION.toFixed(1)}"
  data-om-signature="off"
  style="background:${palette[0]}; color:#FFFFFF; position:relative; overflow:hidden;">

  <section class="scene" data-beat="01">
    <h1 class="headline">${headline}</h1>
    <p class="subline">${subline}</p>
    <div class="metric" style="color:${palette[2]}">${metric}</div>
  </section>
</div>

<script>
  // Timeline deterministik (tanpa repeat: -1 agar renderer Chrome selesai tepat waktu)
  const tl = gsap.timeline({ paused: true });
  tl.from('.headline', { y: 48, opacity: 0, duration: 0.45, ease: 'power4.out' }, 0.25)
    .from('.subline',  { y: 20, opacity: 0, duration: 0.40, ease: 'power2.out' }, 0.90)
    .from('.metric',   { scale: 0.92, opacity: 0, duration: 0.45, ease: 'back.out(1.2)' }, 1.50);

  // Kontrak sinkronisasi frame untuk huashu-motion / om render
  window.__OM_SEEK__ = (t) => tl.time(t, false);
</script>`;
  }, [aspect, grammar.code, activeStyle, palette, headline, subline, metric]);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(generatedCode).catch(() => {});
    setCopiedCode(true);
    onCopyFeedback('Kode HTML + GSAP');
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const currentSec = progress * TOTAL_DURATION;
  const currentFrame = Math.round(currentSec * FPS);
  const totalFrames = TOTAL_DURATION * FPS;
  const words = headline.trim().split(/\s+/).filter(Boolean);

  return (
    <div className="space-y-6 pb-16">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA1B2]">
            <span>Sandbox Motion Langsung</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#ECEEF2]">{grammar.code}</span>
            {activeStyle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F05A28]">Palet {activeStyle.name}</span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Simulasi HTML + GSAP Deterministik
          </h1>
        </div>

        {/* Aspect Ratio & Code Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg">
            {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspect(ratio)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  aspect === ratio
                    ? 'bg-[#202432] text-white'
                    : 'text-[#9AA1B2] hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showCode
                ? 'bg-[#F05A28] border-[#F05A28] text-white'
                : 'bg-[#11131A] border-white/[0.1] text-[#ECEEF2] hover:bg-[#171A23]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>{showCode ? 'Tutup Kode' : 'Lihat Kode HTML + GSAP'}</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Split: Left Stage + Timeline, Right Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Stage + Transport Column */}
        <div className="xl:col-span-8 space-y-4">
          {/* Preview Stage Outer Frame */}
          <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-4 sm:p-6 flex items-center justify-center min-h-[420px] sm:min-h-[470px]">
            <div
              ref={stageRef}
              style={{ backgroundColor: palette[0] }}
              className={`relative overflow-hidden rounded-md border border-white/[0.12] transition-[width,height] duration-200 select-none ${
                aspect === '16:9'
                  ? 'w-full max-w-[760px] aspect-video'
                  : aspect === '9:16'
                    ? 'w-[250px] sm:w-[275px] aspect-[9/16]'
                    : 'w-[340px] sm:w-[410px] aspect-square'
              }`}
            >
              {/* Right Progress Track (Standard pulupulu kinetic rail) */}
              <div className="absolute right-2.5 top-4 bottom-4 w-[2px] bg-white/10 z-20 pointer-events-none">
                <div
                  className="gs-rail-fill w-full h-full"
                  style={{ backgroundColor: palette[2] }}
                />
              </div>

              {/* Quiet Composition Metadata Overlay */}
              <div className="absolute top-3 left-4 right-8 flex items-center justify-between text-[10px] font-mono text-white/45 z-20 pointer-events-none">
                <span>{grammar.code}</span>
                <span className="tabular-nums">
                  {aspect === '16:9'
                    ? '1920×1080'
                    : aspect === '9:16'
                      ? '1080×1920'
                      : '1080×1080'}
                </span>
              </div>

              {/* ====== COMPOSITION 1: Kinetic Typography (y5_kinetic_type) ====== */}
              {grammar.id === 'y5_kinetic_type' && (
                <div className="w-full h-full p-7 sm:p-10 flex flex-col justify-between relative">
                  <div
                    className="gs-kt-grid absolute inset-0 opacity-[0.07] pointer-events-none"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
                      backgroundSize: '36px 36px',
                    }}
                  />
                  <div className="gs-kt-kicker text-[11px] font-mono text-white/60 pt-3">
                    Tipografi Kinetik · Satu Fokus per Layar
                  </div>
                  <div className="space-y-3 z-10">
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      {words.map((w, idx) => {
                        const isPunch = idx === words.length - 1;
                        return (
                          <span key={`${w}-${idx}`} className="overflow-hidden inline-block relative">
                            {isPunch && (
                              <span
                                className="gs-kt-highlight absolute inset-x-0 bottom-1 h-[36%] -z-10"
                                style={{ backgroundColor: palette[2] }}
                              />
                            )}
                            <span
                              className={`gs-kt-word inline-block font-display font-bold tracking-tight leading-[1.05] text-white ${
                                aspect === '9:16' ? 'text-2xl' : 'text-4xl sm:text-5xl'
                              }`}
                            >
                              {w}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                    <p className="gs-kt-sub text-xs sm:text-sm text-white/75 max-w-md leading-relaxed">
                      {subline}
                    </p>
                  </div>
                  <div className="gs-kt-metric flex items-baseline justify-between border-t border-white/15 pt-3 z-10">
                    <span className="text-[11px] text-white/55">Durasi Target</span>
                    <span
                      className="font-mono tabular-nums text-lg sm:text-xl font-semibold"
                      style={{ color: palette[2] }}
                    >
                      {metric}
                    </span>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 2: 3Blue1Brown Math (t1_3b1b) ====== */}
              {grammar.id === 't1_3b1b' && (
                <div className="w-full h-full p-6 sm:p-9 flex flex-col justify-between relative">
                  <div className="gs-math-title pt-3">
                    <h3 className="text-lg sm:text-2xl font-semibold text-white">{headline}</h3>
                    <p className="text-xs text-white/65 mt-0.5">{subline}</p>
                  </div>
                  <svg
                    viewBox="0 0 420 180"
                    className="w-full h-40 sm:h-48 overflow-visible"
                    aria-label="Visualisasi koordinat transformasi"
                  >
                    <line
                      x1="20"
                      y1="145"
                      x2="400"
                      y2="145"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="1.5"
                      className="gs-math-axis"
                    />
                    <line
                      x1="80"
                      y1="165"
                      x2="80"
                      y2="15"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="1.5"
                      className="gs-math-axis"
                    />
                    <path
                      d="M 40 135 Q 150 130 220 82 T 385 32"
                      fill="none"
                      stroke={palette[2]}
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="gs-math-curve"
                    />
                    <g className="gs-math-vector">
                      <line
                        x1="80"
                        y1="145"
                        x2="235"
                        y2="58"
                        stroke={palette[3]}
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="235" cy="58" r="5" fill={palette[3]} />
                    </g>
                  </svg>
                  <div className="gs-math-eq flex items-center justify-between text-xs font-mono border-t border-white/10 pt-2.5">
                    <span className="text-white/60">T(v) = A · v</span>
                    <span className="tabular-nums font-semibold" style={{ color: palette[2] }}>
                      {metric}
                    </span>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 3: Keynote UI (t2_keynote_ui) ====== */}
              {grammar.id === 't2_keynote_ui' && (
                <div className="w-full h-full p-6 sm:p-9 flex flex-col justify-center gap-4">
                  <div
                    className="gs-ui-card rounded-lg border border-white/15 p-4 sm:p-5 space-y-3"
                    style={{ backgroundColor: palette[1] }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white">{headline}</span>
                      <span
                        className="gs-ui-metric font-mono tabular-nums text-sm sm:text-base font-semibold"
                        style={{ color: palette[2] }}
                      >
                        {metric}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-white/65">{subline}</p>
                    <div className="space-y-2 pt-1">
                      <div className="gs-ui-row flex items-center justify-between text-[11px] bg-black/25 px-3 py-2 rounded">
                        <span className="text-white/80">1. Kontrak Halaman om check</span>
                        <span className="font-mono text-[#16A34A]">Lolos</span>
                      </div>
                      <div
                        className="gs-ui-focus flex items-center justify-between text-[11px] px-3 py-2 rounded border"
                        style={{
                          borderColor: palette[2],
                          backgroundColor: `${palette[2]}22`,
                        }}
                      >
                        <span className="text-white font-medium">2. Render 2 Worker Paralel</span>
                        <span className="font-mono text-white tabular-nums">4.3× Cepat</span>
                      </div>
                      <div className="gs-ui-row flex items-center justify-between text-[11px] bg-black/25 px-3 py-2 rounded">
                        <span className="text-white/80">3. Loudness Audio Final</span>
                        <span className="font-mono text-white/75 tabular-nums">-16 LUFS</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 4: Finance Chart (t3_finance_chart) ====== */}
              {grammar.id === 't3_finance_chart' && (
                <div className="w-full h-full p-6 sm:p-9 flex flex-col justify-between">
                  <div className="gs-chart-title pt-3 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base sm:text-xl font-semibold text-white">{headline}</h3>
                      <p className="text-[11px] sm:text-xs text-white/60 mt-0.5">{subline}</p>
                    </div>
                    <div
                      className="gs-chart-callout text-right font-mono tabular-nums"
                      style={{ color: palette[2] }}
                    >
                      <div className="text-lg sm:text-2xl font-bold">{metric}</div>
                      <div className="text-[10px] text-white/55">Fokus Tunggal</div>
                    </div>
                  </div>

                  <div className="flex-1 flex items-end gap-3 sm:gap-5 pt-6 pb-2 border-b border-white/25 gs-chart-axis">
                    {[
                      { label: '1 Thread', h: '28%', val: '3.98', highlight: false },
                      { label: 'Chunk 8', h: '42%', val: '6.40', highlight: false },
                      { label: 'Software', h: '64%', val: '11.2', highlight: false },
                      { label: '2 Worker', h: '94%', val: '17.0', highlight: true },
                    ].map((bar) => (
                      <div key={bar.label} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5">
                        <span className="text-[10px] font-mono tabular-nums text-white/70">
                          {bar.val}
                        </span>
                        <div
                          className="gs-chart-bar w-full rounded-t-sm"
                          style={{
                            height: bar.h,
                            backgroundColor: bar.highlight ? palette[2] : 'rgba(255,255,255,0.22)',
                          }}
                        />
                        <span className="text-[10px] text-white/60 truncate max-w-full">
                          {bar.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="gs-chart-source flex items-center justify-between text-[10px] font-mono text-white/45 pt-2">
                    <span>Sumbu mulai dari 0 fps</span>
                    <span>Sumber: SKILL.md §3.6</span>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 5: Kurzgesagt Flat Science (y1_kurzgesagt) ====== */}
              {grammar.id === 'y1_kurzgesagt' && (
                <div className="w-full h-full p-6 sm:p-8 flex flex-col justify-between items-center text-center relative">
                  <div className="pt-3" />
                  <div className="relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
                    <div
                      className="gs-kz-ring absolute inset-0 rounded-full border border-dashed"
                      style={{ borderColor: `${palette[2]}55` }}
                    />
                    <div
                      className="gs-kz-ring absolute inset-5 rounded-full border"
                      style={{ borderColor: `${palette[3]}44` }}
                    />
                    <div
                      className="gs-kz-planet w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center shadow-lg"
                      style={{ backgroundColor: palette[2] }}
                    >
                      <span className="font-mono tabular-nums text-sm sm:text-base font-bold text-[#090A0E]">
                        {metric}
                      </span>
                    </div>
                    <div className="gs-kz-orbit absolute inset-0">
                      <div
                        className="gs-kz-node absolute -top-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full"
                        style={{ backgroundColor: palette[3] }}
                      />
                      <div
                        className="gs-kz-node absolute bottom-5 -right-1 w-4 h-4 rounded-full bg-white"
                      />
                      <div
                        className="gs-kz-node absolute bottom-6 -left-1 w-3.5 h-3.5 rounded-full"
                        style={{ backgroundColor: palette[1], border: `2px solid ${palette[2]}` }}
                      />
                    </div>
                  </div>
                  <div className="gs-kz-copy space-y-1 max-w-md pb-1">
                    <h3 className="text-lg sm:text-2xl font-semibold text-white">{headline}</h3>
                    <p className="text-xs text-white/70">{subline}</p>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 6: Vox Desk Collage (y2_vox) ====== */}
              {grammar.id === 'y2_vox' && (
                <div className="gs-vox-desk w-full h-full p-6 sm:p-9 flex flex-col justify-center gap-4 relative">
                  <div
                    className="gs-vox-card-1 rounded border border-white/15 p-4 max-w-md -rotate-1"
                    style={{ backgroundColor: palette[1] }}
                  >
                    <p className="text-[10px] font-mono text-white/50">ARSIP REDAKSI · BUKTI 01</p>
                    <h3 className="text-base sm:text-xl font-semibold text-white mt-1 relative inline-block">
                      <span
                        className="gs-vox-marker absolute inset-x-0 bottom-0.5 h-2.5 -z-0 opacity-45"
                        style={{ backgroundColor: palette[2] }}
                      />
                      <span className="relative z-10">{headline}</span>
                    </h3>
                    <p className="text-xs text-white/75 mt-1.5">{subline}</p>
                  </div>

                  <div
                    className="gs-vox-string h-[2px] w-28 ml-12"
                    style={{ backgroundColor: palette[3] }}
                  />

                  <div className="gs-vox-card-2 self-end rounded border border-white/15 bg-[#0E1016] p-4 max-w-xs rotate-1">
                    <p className="text-[10px] font-mono text-white/50">TEMUAN UTAMA</p>
                    <p
                      className="text-2xl sm:text-3xl font-mono tabular-nums font-bold mt-1"
                      style={{ color: palette[2] }}
                    >
                      {metric}
                    </p>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 7: Whiteboard Hand-Drawn (y3_whiteboard) ====== */}
              {grammar.id === 'y3_whiteboard' && (
                <div className="gs-wb-board w-full h-full p-6 sm:p-9 flex flex-col justify-between">
                  <div className="gs-wb-title pt-3 flex items-baseline justify-between gap-2">
                    <h3 className="text-base sm:text-xl font-semibold text-white">{headline}</h3>
                    <span className="font-mono text-xs" style={{ color: palette[3] }}>
                      {metric}
                    </span>
                  </div>

                  <svg viewBox="0 0 420 165" className="w-full h-36 sm:h-44">
                    <rect
                      x="24"
                      y="45"
                      width="96"
                      height="64"
                      rx="8"
                      fill="none"
                      stroke={palette[2]}
                      strokeWidth="2.5"
                      className="gs-wb-stroke"
                    />
                    <path
                      d="M 124 77 L 172 77 M 162 69 L 172 77 L 162 85"
                      fill="none"
                      stroke={palette[3]}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      className="gs-wb-stroke"
                    />
                    <circle
                      cx="222"
                      cy="77"
                      r="36"
                      fill="none"
                      stroke={palette[2]}
                      strokeWidth="2.5"
                      className="gs-wb-stroke"
                    />
                    <path
                      d="M 262 77 L 306 77 M 296 69 L 306 77 L 296 85"
                      fill="none"
                      stroke={palette[3]}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      className="gs-wb-stroke"
                    />
                    <rect
                      x="312"
                      y="45"
                      width="88"
                      height="64"
                      rx="8"
                      fill="none"
                      stroke={palette[3]}
                      strokeWidth="2.5"
                      className="gs-wb-stroke"
                    />
                  </svg>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-white/75">
                    <span className="gs-wb-label">1. Input</span>
                    <span className="gs-wb-label">2. Proses</span>
                    <span className="gs-wb-label font-medium text-white">3. Hasil Akhir</span>
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 8: Storytime Snap-and-Hold (y4_storytime) ====== */}
              {grammar.id === 'y4_storytime' && (
                <div className="gs-st-stage w-full h-full p-6 sm:p-8 flex flex-col justify-between items-center">
                  <div className="pt-3 text-center">
                    <h3 className="text-base sm:text-xl font-semibold text-white">{headline}</h3>
                    <p className="text-[11px] text-white/60 mt-0.5">{subline}</p>
                  </div>

                  <div className="flex items-center justify-center gap-5 sm:gap-8">
                    <div
                      className="gs-st-char w-24 h-28 rounded-2xl border-2 flex flex-col items-center justify-center gap-3"
                      style={{ backgroundColor: palette[1], borderColor: palette[2] }}
                    >
                      <div className="flex items-center gap-4">
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                        <span className="w-2.5 h-2.5 rounded-full bg-white" />
                      </div>
                      <div
                        className="w-8 h-1.5 rounded-full"
                        style={{ backgroundColor: palette[2] }}
                      />
                    </div>

                    <div className="space-y-2.5 max-w-[180px]">
                      <div className="gs-st-bubble-1 bg-white/10 border border-white/15 rounded-lg px-3 py-2 text-xs text-white">
                        Pose 1 · Hold stabil
                      </div>
                      <div
                        className="gs-st-bubble-2 rounded-lg px-3 py-2 text-xs font-medium text-[#090A0E]"
                        style={{ backgroundColor: palette[2] }}
                      >
                        Snap {metric} &rarr; Reaksi!
                      </div>
                    </div>
                  </div>

                  <div
                    className="gs-st-punch text-xs font-mono font-semibold"
                    style={{ color: palette[3] }}
                  >
                    Close-up Punchline · Tanpa Lip-Sync
                  </div>
                </div>
              )}

              {/* ====== COMPOSITION 9: Presenter Explainer (y6_presenter_explainer) ====== */}
              {grammar.id === 'y6_presenter_explainer' && (
                <div className="w-full h-full p-6 sm:p-8 grid grid-cols-12 gap-4 items-center">
                  <div className="col-span-5 space-y-2 pt-3">
                    <p
                      className="gs-pr-chapter font-mono text-xs font-semibold"
                      style={{ color: palette[2] }}
                    >
                      {metric}
                    </p>
                    <h3 className="gs-pr-chapter text-base sm:text-xl font-semibold text-white leading-snug">
                      {headline}
                    </h3>
                    <p className="gs-pr-chapter text-[11px] text-white/65 leading-relaxed">
                      {subline}
                    </p>
                  </div>
                  <div
                    className="gs-pr-sheet col-span-7 rounded-lg border border-white/15 p-4 space-y-2.5"
                    style={{ backgroundColor: palette[1] }}
                  >
                    <p className="text-[10px] font-mono text-white/50">LEMBAR KEPUTUSAN</p>
                    <div className="gs-pr-point text-xs text-white/85 border-b border-white/10 pb-2">
                      01. Masalah biaya peluncuran awal
                    </div>
                    <div className="gs-pr-point text-xs text-white/85 border-b border-white/10 pb-2">
                      02. Keputusan desain ulang internal
                    </div>
                    <div
                      className="gs-pr-callout rounded px-3 py-2 text-xs font-semibold text-[#090A0E]"
                      style={{ backgroundColor: palette[2] }}
                    >
                      Konsekuensi terukur di layar
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Deterministic Timeline Transport Deck */}
          <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Jeda' : 'Putar'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  title="Putar ulang dari frame 0"
                  className="p-2 text-[#B8BFCE] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(-0.25)}
                  title="Mundur 0,25 detik"
                  className="p-2 text-[#B8BFCE] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md transition-colors cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(0.25)}
                  title="Maju 0,25 detik"
                  className="p-2 text-[#B8BFCE] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md transition-colors cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="inline-flex items-center gap-1 p-0.5 bg-[#090A0E] border border-white/[0.08] rounded-md">
                  {[0.5, 1, 1.5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded transition-colors cursor-pointer ${
                        speed === s ? 'bg-[#202432] text-white' : 'text-[#7F8799] hover:text-white'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>

                <div className="font-mono tabular-nums text-xs text-[#ECEEF2] whitespace-nowrap">
                  <span>{formatTimecode(currentSec)}</span>
                  <span className="text-[#6E7688]"> / 00:06.00</span>
                  <span className="text-[#6E7688] hidden sm:inline">
                    {' '}
                    · Frame {String(currentFrame).padStart(3, '0')}/{totalFrames}
                  </span>
                </div>
              </div>
            </div>

            {/* Scrubber Slider */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={1}
                step={0.002}
                value={progress}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                aria-label="Scrubber timeline animasi GSAP"
                className="studio-scrubber w-full"
              />
              <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#6E7688]">
                <span>0.0s · Masuk</span>
                <span>1.5s · Aksi Beat</span>
                <span>3.0s · Fokus</span>
                <span>4.5s · Hold</span>
                <span>6.0s · Akhir</span>
              </div>
            </div>
          </div>

          {/* Code Inspector Panel */}
          {showCode && (
            <div className="bg-[#11131A] border border-white/[0.08] rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
                <div className="text-xs text-[#9AA1B2]">
                  Kode Kontrak HTML + GSAP ({grammar.code})
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-[#ECEEF2] bg-[#171A23] hover:bg-[#232836] border border-white/[0.1] rounded transition-colors cursor-pointer"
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
              <pre className="p-4 text-xs font-mono text-[#D6DAE4] bg-[#090A0E] overflow-x-auto leading-relaxed">
                {generatedCode}
              </pre>
            </div>
          )}
        </div>

        {/* Right Studio Inspector Column */}
        <aside className="xl:col-span-4 bg-[#11131A] border border-white/[0.08] rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.07] pb-3.5">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal className="w-4 h-4 text-[#F05A28]" />
              <span>Inspektor Adegan</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectStyle(null);
                setCustomAccent('');
                setHeadline(grammar.defaultHeadline);
                setSubline(grammar.defaultSubline);
                setMetric(grammar.defaultMetric);
              }}
              className="text-xs text-[#9AA1B2] hover:text-white transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>

          {/* Grammar Select */}
          <div className="space-y-1.5">
            <label htmlFor="sandbox-grammar" className="block text-xs text-[#9AA1B2]">
              Grammar Animasi (9 Preset Asli)
            </label>
            <select
              id="sandbox-grammar"
              value={grammar.id}
              onChange={(e) => onSelectGrammar(e.target.value)}
              className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
            >
              {ANIMATION_GRAMMARS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code} — {g.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-relaxed text-[#7F8799]">{grammar.oneLiner}</p>
          </div>

          {/* Style Palette Select */}
          <div className="space-y-1.5">
            <label htmlFor="sandbox-style" className="block text-xs text-[#9AA1B2]">
              Terapkan Palet dari 57 Resep Gaya
            </label>
            <select
              id="sandbox-style"
              value={selectedStyleId ?? ''}
              onChange={(e) => {
                onSelectStyle(e.target.value || null);
                setCustomAccent('');
              }}
              className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
            >
              <option value="">Bawaan Grammar ({grammar.code})</option>
              {STYLE_RECIPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name} ({s.quality})
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 pt-1">
              {palette.map((hex, i) => (
                <div key={`${hex}-${i}`} className="flex-1 space-y-1">
                  <div
                    className="h-5 rounded-sm border border-white/15"
                    style={{ backgroundColor: hex }}
                  />
                  <div className="font-mono text-[10px] text-[#7F8799] text-center">{hex}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Editable Text Controls */}
          <div className="space-y-3 pt-2 border-t border-white/[0.07]">
            <div className="space-y-1">
              <label htmlFor="sandbox-headline" className="block text-xs text-[#9AA1B2]">
                Judul Utama Adegan
              </label>
              <input
                id="sandbox-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sandbox-subline" className="block text-xs text-[#9AA1B2]">
                Subjudul / Caption Verbatim
              </label>
              <input
                id="sandbox-subline"
                type="text"
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F05A28]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="sandbox-metric" className="block text-xs text-[#9AA1B2]">
                  Angka / Label Kunci
                </label>
                <input
                  id="sandbox-metric"
                  type="text"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value)}
                  className="w-full bg-[#090A0E] border border-white/[0.12] rounded-md px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F05A28]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="sandbox-accent" className="block text-xs text-[#9AA1B2]">
                  Aksen Kustom
                </label>
                <div className="flex items-center gap-2 bg-[#090A0E] border border-white/[0.12] rounded-md px-2 py-1.5">
                  <input
                    id="sandbox-accent"
                    type="color"
                    value={palette[2]}
                    onChange={(e) => setCustomAccent(e.target.value)}
                    className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                  />
                  <span className="font-mono text-[11px] text-[#D2D6E0]">{palette[2]}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Active Grammar Rhythm Note */}
          <div className="pt-3 border-t border-white/[0.07] space-y-1.5 text-xs">
            <p className="text-[#9AA1B2] font-medium">Catatan Ritme Gerak</p>
            <p className="text-[#7F8799] leading-relaxed">{grammar.rhythm}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
