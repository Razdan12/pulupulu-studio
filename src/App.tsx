import { useCallback, useEffect, useState } from 'react';
import {
  Film,
  FolderOpen,
  Menu,
  X,
  Check,
  LogIn,
  LogOut,
  Cloud,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, firebaseProjectId, googleProvider } from './firebase';
import { VideoBuilderView } from './components/VideoBuilderView';
import { LibraryView } from './components/LibraryView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  deleteFilmFromFirestore,
  deleteLocalFilm,
  loadLocalFilms,
  saveFilmToFirestore,
  saveLocalFilm,
  subscribeUserFilms,
  type SavedFilmRecord,
} from './utils/filmLibraryStore';
import {
  deleteFilmAudioTracks,
  saveFilmAudioTracks,
} from './utils/filmAudioStore';
import type { BeatAudioTrack, VideoProjectConfig } from './utils/videoProjectEngine';

type ActiveView = 'builder' | 'library';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('builder');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firebase Auth & Library state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [cloudFilms, setCloudFilms] = useState<SavedFilmRecord[]>([]);
  const [localFilms, setLocalFilms] = useState<SavedFilmRecord[]>(() => loadLocalFilms());
  const [libraryLoading, setLibraryLoading] = useState<boolean>(false);

  // Selected film handoff between Library <-> Build Video
  const [loadedFilm, setLoadedFilm] = useState<{ record: SavedFilmRecord; nonce: number } | null>(
    null
  );
  const [activeFilmId, setActiveFilmId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<{
    message: string;
    needsOauthConsent?: boolean;
  } | null>(null);

  const showToast = useCallback((label: string) => {
    setToastMessage(label);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === label ? null : prev));
    }, 2600);
  }, []);

  // Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to Firestore user library ONLY when auth is ready and user is authenticated
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setCloudFilms([]);
      setLibraryLoading(false);
      return;
    }

    setLibraryLoading(true);
    const unsubscribe = subscribeUserFilms(
      user.uid,
      (items) => {
        setCloudFilms(items);
        setLibraryLoading(false);
      },
      (err) => {
        setLibraryLoading(false);
        showToast(err.message.includes('Quota') ? 'Kuota harian Firestore tercapai' : 'Gagal memuat Cloud Library');
      }
    );
    return unsubscribe;
  }, [authReady, user?.uid, showToast]);

  const displayedFilms = user ? cloudFilms : localFilms;

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk dengan Google — Cloud Library aktif');
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : '';

      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        setAuthError({
          message:
            'Login dibatalkan atau terhenti karena OAuth Consent Screen di Google Cloud Console belum dikonfigurasi (Error 403: restricted_client).',
          needsOauthConsent: true,
        });
        return;
      }

      if (code === 'auth/popup-blocked') {
        setAuthError({
          message: 'Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.',
        });
        showToast('Popup login diblokir browser');
        return;
      }

      if (code === 'auth/unauthorized-domain') {
        setAuthError({
          message:
            'Domain aplikasi ini belum terdaftar di Firebase Authentication > Settings > Authorized domains.',
          needsOauthConsent: true,
        });
        showToast('Domain belum diizinkan di Firebase Auth');
        return;
      }

      setAuthError({
        message:
          'Login Google gagal karena OAuth Consent Screen pada project Google Cloud belum disiapkan (Error 403: restricted_client).',
        needsOauthConsent: true,
      });
      showToast('OAuth Google Cloud belum dikonfigurasi');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveFilmId(null);
      showToast('Berhasil keluar dari akun Google');
    } catch {
      showToast('Gagal keluar dari akun');
    }
  };

  const handleSaveFilm = useCallback(
    async (
      project: VideoProjectConfig,
      existingFilmId?: string | null,
      beatAudioMap?: Record<string, BeatAudioTrack>
    ): Promise<string | null> => {
      const hasAudioTracks = Boolean(beatAudioMap && Object.keys(beatAudioMap).length > 0);
      let savedId: string | null = null;
      if (user?.uid) {
        savedId = await saveFilmToFirestore(user.uid, project, existingFilmId, hasAudioTracks);
      } else {
        const nextLocal = saveLocalFilm(project, existingFilmId, hasAudioTracks);
        setLocalFilms(nextLocal);
        savedId = existingFilmId || nextLocal[0]?.id || null;
      }
      if (savedId && hasAudioTracks && beatAudioMap) {
        await saveFilmAudioTracks(savedId, beatAudioMap);
      }
      return savedId;
    },
    [user?.uid]
  );

  const handleDeleteFilm = async (record: SavedFilmRecord) => {
    if (record.storageSource === 'cloud' && user?.uid) {
      await deleteFilmFromFirestore(record.id);
    } else {
      setLocalFilms(deleteLocalFilm(record.id));
    }
    await deleteFilmAudioTracks(record.id);
    if (activeFilmId === record.id) {
      setActiveFilmId(null);
    }
    showToast(`Film "${record.title}" dihapus dari Library`);
  };

  const handleOpenFilmFromLibrary = (record: SavedFilmRecord) => {
    setActiveFilmId(record.id);
    setLoadedFilm({ record, nonce: Date.now() });
    setActiveView('builder');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigate = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: Array<{
    id: ActiveView;
    label: string;
    count?: string;
    icon: typeof Film;
  }> = [
    { id: 'builder', label: 'Build Video', icon: Film },
    {
      id: 'library',
      label: 'Library',
      count: displayedFilms.length > 0 ? String(displayedFilms.length) : undefined,
      icon: FolderOpen,
    },
  ];

  return (
    <div className="min-h-screen bg-[#090A0E] text-[#ECEEF2] flex">
      {/* Desktop Left Studio Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/[0.08] bg-[#0B0C11] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => navigate('builder')}
            className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pulupulu Studio
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Navigasi utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#171A23] text-white'
                    : 'text-[#9AA1B2] hover:text-white hover:bg-white/[0.03]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#F05A28]' : 'text-[#6E7688]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count && (
                  <span className="font-mono tabular-nums text-[11px] text-[#6E7688]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Cloud Library Auth Footer */}
        <div className="p-4 border-t border-white/[0.08] space-y-2.5 text-xs">
          {authReady && user ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#16A34A]">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="font-medium truncate">Cloud Library Aktif</span>
              </div>
              <p className="text-[11px] text-[#9AA1B2] truncate">
                {user.email || user.displayName}
              </p>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs text-[#B8BFCE] hover:text-white bg-[#171A23] border border-white/[0.08] rounded-md transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.12] rounded-md transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#F05A28]" />
              <span>Masuk dengan Google</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-[#0B0C11] border-r border-white/[0.1] flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/[0.08]">
              <span className="font-display text-base font-bold text-white whitespace-nowrap">
                Pulupulu Studio
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="p-1.5 text-[#9AA1B2] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#171A23] text-white'
                        : 'text-[#9AA1B2] hover:text-white hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={`w-4 h-4 ${isActive ? 'text-[#F05A28]' : 'text-[#6E7688]'}`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.count && (
                      <span className="font-mono tabular-nums text-xs text-[#6E7688]">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/[0.08]">
              {authReady && user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-[#B8BFCE] bg-[#171A23] border border-white/[0.08] rounded-md"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar ({user.displayName || 'Akun'})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-[#171A23] border border-white/[0.12] rounded-md"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#F05A28]" />
                  <span>Masuk dengan Google</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual 1-Row Top Bar */}
        <header className="h-14 lg:h-16 px-4 sm:px-8 border-b border-white/[0.08] bg-[#090A0E]/95 backdrop-blur-sm sticky top-0 z-30 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-[#9AA1B2] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-[#7F8799] hidden sm:inline whitespace-nowrap">
                Pulupulu Studio
              </span>
              <span className="text-[#4B5263] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-white truncate">
                {activeView === 'builder' ? 'Build Video' : 'Library Hasil Generate'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton
              compact
              onInstalled={() => showToast('Pulupulu Studio berhasil diinstall')}
            />
            <button
              type="button"
              onClick={() => navigate(activeView === 'builder' ? 'library' : 'builder')}
              className="px-3.5 py-2 text-xs font-medium text-[#ECEEF2] hover:text-white bg-[#171A23] hover:bg-[#232836] border border-white/[0.12] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeView === 'builder'
                ? `Library (${displayedFilms.length})`
                : 'Kembali ke Build Video'}
            </button>
          </div>
        </header>

        {/* Main Viewport — Keep VideoBuilderView mounted so switching to Library preserves active editor state */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 pt-8">
          {authError && !user && (
            <div className="mb-6 bg-[#231214] border border-[#DC2626]/40 rounded-lg p-4 text-xs text-[#FCA5A5] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-semibold text-white">{authError.message}</p>
                {authError.needsOauthConsent && (
                  <p className="text-[#FECACA]/90">
                    Buka{' '}
                    <a
                      href={`https://console.cloud.google.com/apis/credentials/consent?project=${firebaseProjectId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline text-white font-medium hover:text-[#F05A28]"
                    >
                      OAuth Consent Screen (project {firebaseProjectId})
                    </a>
                    , pilih tipe <strong>External</strong>, isi nama aplikasi &amp; email support, lalu simpan. Sementara itu, semua video dan suara Anda tetap otomatis tersimpan aman di Library lokal browser.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label="Tutup pesan galat login"
                className="text-[#FCA5A5] hover:text-white p-1 self-end sm:self-start shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className={activeView === 'builder' ? 'block' : 'hidden'}>
            <VideoBuilderView
              seedRequest={null}
              loadedFilm={loadedFilm}
              activeFilmId={activeFilmId}
              onSaveFilm={handleSaveFilm}
              onSelectActiveFilmId={setActiveFilmId}
              onNotify={showToast}
            />
          </div>

          {activeView === 'library' && (
            <LibraryView
              films={displayedFilms}
              loading={libraryLoading}
              user={user}
              authReady={authReady}
              onSignIn={() => void handleSignIn()}
              onOpenFilm={handleOpenFilmFromLibrary}
              onDeleteFilm={handleDeleteFilm}
              onCreateNew={() => navigate('builder')}
            />
          )}
        </main>
      </div>

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#171A23] border border-white/[0.14] text-white px-4 py-2.5 rounded-md shadow-xl flex items-center gap-2 text-xs font-medium"
        >
          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
