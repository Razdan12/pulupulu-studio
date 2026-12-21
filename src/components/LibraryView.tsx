import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Search,
  Trash2,
  Play,
  Cloud,
  HardDrive,
  LogIn,
  Clock,
  Layers,
  Plus,
  Mic,
  Volume2,
  Box,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  savedFilmToProjectConfig,
  type SavedFilmRecord,
} from '../utils/filmLibraryStore';
import {
  compileRenderScript,
  drawFilmFrame,
} from '../utils/canvasMotionRenderer';
import {
  getProjectDimensions,
  getScene3DArtStyleLabel,
  type VideoAspect,
} from '../utils/videoProjectEngine';

interface LibraryViewProps {
  films: SavedFilmRecord[];
  loading: boolean;
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onOpenFilm: (record: SavedFilmRecord) => void;
  onDeleteFilm: (record: SavedFilmRecord) => Promise<void>;
  onCreateNew: () => void;
}

function formatDuration(sec: number): string {
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${m}m ${String(s).padStart(2, '0')}d`;
  }
  return `${sec.toFixed(1)} dtk`;
}

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function FilmCardThumbnail({ record }: { record: SavedFilmRecord }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const project = savedFilmToProjectConfig(record);
    const { width, height } = getProjectDimensions(project.aspect);
    const scale = 0.36;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    const compiled = compileRenderScript(project.renderScript, project.renderMode ?? '2d');
    const firstDur = project.beats[0]?.durationSec ?? 3.5;
    const sampleT = Math.min(project.beats.length > 1 ? firstDur * 0.65 : firstDur * 0.5, 2.4);

    ctx.save();
    ctx.scale(scale, scale);
    drawFilmFrame(ctx, width, height, project, sampleT, compiled.fn);
    ctx.restore();
  }, [record]);

  return (
    <div className="relative w-full h-44 bg-[#07080B] border-b border-white/[0.07] flex items-center justify-center overflow-hidden">
      <canvas
        ref={canvasRef}
        className="max-w-full max-h-full object-contain"
        aria-label={`Pratinjau ${record.title}`}
      />
      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 text-[10px] font-mono bg-[#090A0E]/85 border border-white/[0.12] rounded text-[#ECEEF2]">
        {record.aspect}
      </span>
    </div>
  );
}

export function LibraryView({
  films,
  loading,
  user,
  authReady,
  onSignIn,
  onOpenFilm,
  onDeleteFilm,
  onCreateNew,
}: LibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [aspectFilter, setAspectFilter] = useState<'all' | VideoAspect>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredFilms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return films.filter((f) => {
      if (aspectFilter !== 'all' && f.aspect !== aspectFilter) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.sourcePrompt.toLowerCase().includes(q) ||
        f.visualConcept.toLowerCase().includes(q)
      );
    });
  }, [films, searchQuery, aspectFilter]);

  const handleConfirmDelete = async (record: SavedFilmRecord) => {
    setDeletingId(record.id);
    try {
      await onDeleteFilm(record);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#9AA1B2]">
            {user ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Cloud Library aktif · {user.email || user.displayName}</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-[#F05A28]" />
                <span>Mode penyimpanan lokal browser</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#ECEEF2]">
              {films.length} video tersimpan
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-white">
            Library Hasil Generate
          </h1>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Buat Video Baru</span>
        </button>
      </div>

      {/* Cloud Sign-In Prompt when signed out */}
      {authReady && !user && (
        <div className="bg-[#11131A] border border-white/[0.1] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <p className="font-medium text-white">
              Simpan permanen ke Firebase Cloud Library
            </p>
            <p className="text-[#9AA1B2]">
              Masuk dengan akun Google agar semua video yang Anda buat tetap aman dan bisa dibuka dari perangkat mana saja.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.14] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5 text-[#F05A28]" />
            <span>Masuk dengan Google</span>
          </button>
        </div>
      )}

      {/* Search & Aspect Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E7688] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul, prompt, atau konsep visual..."
            className="w-full bg-[#11131A] border border-white/[0.1] rounded-md pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-[#6E7688] focus:outline-none focus:border-[#F05A28]"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#11131A] border border-white/[0.08] rounded-lg self-start">
          {(['all', '16:9', '9:16', '1:1'] as const).map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => setAspectFilter(ratio)}
              className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                aspectFilter === ratio
                  ? 'bg-[#202432] text-white'
                  : 'text-[#9AA1B2] hover:text-white'
              }`}
            >
              {ratio === 'all' ? 'Semua' : ratio}
            </button>
          ))}
        </div>
      </div>

      {/* Film Grid / Empty State */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="bg-[#11131A] border border-white/[0.08] rounded-lg overflow-hidden animate-pulse"
            >
              <div className="h-44 bg-white/[0.04]" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-2/3 bg-white/[0.08] rounded" />
                <div className="h-3 w-full bg-white/[0.05] rounded" />
                <div className="h-3 w-1/2 bg-white/[0.05] rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredFilms.length === 0 ? (
        <div className="bg-[#11131A] border border-white/[0.08] rounded-lg p-12 text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-lg bg-[#171A23] border border-white/[0.08] flex items-center justify-center text-[#F05A28]">
            <Film className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-white">
              {films.length === 0
                ? 'Belum ada video di Library'
                : 'Tidak ada video yang cocok dengan pencarian'}
            </h2>
            <p className="text-xs text-[#9AA1B2] max-w-md mx-auto">
              {films.length === 0
                ? 'Setiap film yang Anda hasilkan di menu Build Video akan otomatis tersimpan di sini agar dapat dibuka ulang, direvisi, atau diekspor ke MP4 kapan saja.'
                : 'Coba ubah kata kunci pencarian atau filter rasio aspek.'}
            </p>
          </div>
          {films.length === 0 && (
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Mulai Build Video</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredFilms.map((record) => {
            const isConfirming = confirmDeleteId === record.id;
            const isDeleting = deletingId === record.id;

            return (
              <article
                key={record.id}
                className="bg-[#11131A] border border-white/[0.08] hover:border-white/[0.16] rounded-lg overflow-hidden flex flex-col transition-colors"
              >
                <FilmCardThumbnail record={record} />

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white leading-snug line-clamp-1">
                        {record.title}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        {record.palette.map((hex, idx) => (
                          <span
                            key={`${record.id}-${idx}`}
                            title={hex}
                            className="w-3 h-3 rounded-[2px] border border-white/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs text-[#9AA1B2] line-clamp-2 leading-relaxed">
                      {record.sourcePrompt || record.visualConcept}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#7F8799] pt-1">
                      {record.renderMode === '3d' && (
                        <span className="inline-flex items-center gap-1 text-[#F05A28] font-medium">
                          <Box className="w-3 h-3" />
                          3D · {getScene3DArtStyleLabel(record.scene3dConfig?.artStyle)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDuration(record.totalDurationSec)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="w-3 h-3" />
                        {record.beatCount} adegan
                      </span>
                      {record.hasNarrationAudio && (
                        <span className="inline-flex items-center gap-1 text-[#16A34A]">
                          <Mic className="w-3 h-3" />
                          Suara
                        </span>
                      )}
                      {record.enableSynthAudio !== false && (
                        <span className="inline-flex items-center gap-1 text-[#B2B9C8]">
                          <Volume2 className="w-3 h-3" />
                          Musik
                        </span>
                      )}
                      <span>{record.language === 'id' ? 'ID' : 'EN'}</span>
                      <span>{formatDate(record.updatedAtMs)}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenFilm(record)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#F05A28] hover:bg-[#FF6B3B] rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Buka &amp; Edit</span>
                    </button>

                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleConfirmDelete(record)}
                          className="px-2.5 py-2 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#EF4444] rounded-md whitespace-nowrap cursor-pointer disabled:opacity-50"
                        >
                          {isDeleting ? '...' : 'Hapus'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-2 text-xs text-[#9AA1B2] hover:text-white rounded-md cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(record.id)}
                        title="Hapus dari Library"
                        className="p-2 text-[#7F8799] hover:text-[#FCA5A5] bg-[#171A23] border border-white/[0.08] rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
