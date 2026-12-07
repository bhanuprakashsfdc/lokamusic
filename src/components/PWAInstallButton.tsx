import React, { useEffect, useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install LOKA App"
        className={
          compact
            ? 'w-10 h-10 rounded-full bg-elevated/80 border border-white/10 text-brand-primary hover:bg-elevated flex items-center justify-center shrink-0 transition-colors'
            : 'w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary/15 border border-brand-primary/40 hover:bg-brand-primary hover:text-on-brand-primary text-brand-primary font-label text-[13px] font-semibold transition-colors min-h-[42px]'
        }
      >
        <MaterialIcon name="download" className="text-[18px]" />
        {!compact && <span>{isIOS ? 'Install on iOS' : 'Install LOKA App'}</span>}
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install LOKA as App"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-surface border border-white/10 p-6 shadow-2xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[18px] font-bold text-text-primary">
                Install LOKA App
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-full bg-elevated flex items-center justify-center text-text-secondary hover:text-text-primary"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>
            </div>
            {isIOS ? (
              <p className="font-body text-[14px] text-text-secondary leading-relaxed">
                1. Tap the <strong className="text-text-primary">Share</strong> icon in Safari.<br />
                2. Scroll down and tap{' '}
                <strong className="text-text-primary">Add to Home Screen</strong>.<br />
                3. Launch LOKA directly from your home screen with offline shell caching.
              </p>
            ) : (
              <p className="font-body text-[14px] text-text-secondary leading-relaxed">
                Open your browser menu (or address bar install icon) and select{' '}
                <strong className="text-text-primary">Install LOKA</strong> or{' '}
                <strong className="text-text-primary">Add to Home Screen</strong> for native
                standalone playback.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-full bg-brand-primary text-on-brand-primary font-label text-[14px] font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 lg:bottom-24 left-4 z-50 flex items-center gap-2 rounded-full bg-warning text-on-warning px-3.5 py-1.5 font-label text-[12px] font-bold shadow-xl"
    >
      <span className="w-2 h-2 rounded-full bg-on-warning animate-pulse" />
      <span>Offline Mode — Cached LOKA library active</span>
    </div>
  );
};
