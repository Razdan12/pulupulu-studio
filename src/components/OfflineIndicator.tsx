import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-md bg-[#171A23] border border-[#F59E0B]/40 px-3.5 py-2 text-xs font-medium text-[#FDE68A] shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
      <span>Mode Offline — Library lokal tetap dapat dibuka &amp; diputar.</span>
    </div>
  );
}
