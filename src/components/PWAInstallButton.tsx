import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  onInstalled?: () => void;
}

export function PWAInstallButton({ compact = false, onInstalled }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onInstalled) {
        onInstalled();
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Install Pulupulu Studio ke perangkat Anda"
        className={`inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isInstallable
            ? 'px-3.5 py-2 text-white bg-[#F05A28] hover:bg-[#FF6B3B]'
            : 'px-3 py-2 text-[#ECEEF2] hover:text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.12]'
        }`}
      >
        <Download className={`w-3.5 h-3.5 shrink-0 ${isInstallable ? 'text-white' : 'text-[#F05A28]'}`} />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {isIOS ? 'Install iOS' : 'Install Aplikasi'}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Install Pulupulu Studio"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#11131A] border border-white/[0.12] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#171A23] border border-white/[0.1] flex items-center justify-center text-[#F05A28] shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">Install Pulupulu Studio</h3>
                  <p className="text-xs text-[#9AA1B2]">Jalankan seperti aplikasi penuh</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan install"
                className="p-1 text-[#9AA1B2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-[#D2D6E0] leading-relaxed list-decimal list-inside">
                <li>
                  Buka aplikasi ini di browser <strong>Safari</strong>.
                </li>
                <li>
                  Ketuk tombol <strong className="inline-flex items-center gap-1 text-white"><Share className="w-3.5 h-3.5 text-[#F05A28]" /> Bagikan (Share)</strong> di bagian bawah layar.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>, kemudian ketuk <strong>Tambah</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-[#D2D6E0] leading-relaxed list-decimal list-inside">
                <li>
                  Pastikan aplikasi dibuka di <strong>tab browser penuh</strong> (Chrome, Edge, atau Brave), bukan di dalam frame pratinjau.
                </li>
                <li>
                  Klik ikon <strong>Install</strong> di ujung kanan kolom alamat (address bar), atau buka menu browser (<strong>⋮</strong>) lalu pilih <strong>Install Pulupulu Studio</strong> / <strong>Tambahkan ke Layar Utama</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.12] rounded-lg transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
