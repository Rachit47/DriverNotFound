import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineBanner() {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[140] bg-[#121822]/96 border border-[#d98a4a]/55 text-[#f5b982] rounded-full px-3.5 py-1.5 shadow-2xl flex items-center gap-2 text-[12px] font-medium max-w-[calc(100vw-24px)]"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate">Offline Mode — Lessons &amp; Labs still work on this device.</span>
    </div>
  );
}
