import React from 'react';
import { LokaProvider, useLoka } from './context/LokaContext';
import { MobileHeader, MobileNavAndMiniPlayer } from './components/MobileNav';
import { PlaybackDock } from './components/PlaybackDock';
import { RightNowPlayingPanel } from './components/RightNowPlayingPanel';
import { Sidebar } from './components/Sidebar';
import { YouTubeAudioBridge } from './components/YouTubeAudioBridge';
import { GymLockOverlay } from './components/GymLockOverlay';
import { CarModeOverlay } from './components/CarModeOverlay';
import { FloatingPipVideo } from './components/FloatingPipVideo';
import { CommandPalette } from './components/CommandPalette';
import { PomodoroWidget } from './components/PomodoroWidget';
import { OfflineIndicator } from './components/PWAInstallButton';
import { AlbumDetailsView } from './views/AlbumDetailsView';
import { ArtistProfileView } from './views/ArtistProfileView';
import { ExploreView } from './views/ExploreView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { LikedSongsView } from './views/LikedSongsView';
import { LyricsView } from './views/LyricsView';
import { NowPlayingView } from './views/NowPlayingView';
import { PlaylistDetailsView } from './views/PlaylistDetailsView';
import { ProfileView } from './views/ProfileView';
import { QueueView } from './views/QueueView';
import { SearchView } from './views/SearchView';
import { SettingsView } from './views/SettingsView';
import { SpotlightPersonView } from './views/SpotlightPersonView';
import { YouTubeLibraryView } from './views/YouTubeLibraryView';

const LokaShell: React.FC = () => {
  const { route, toastMessage } = useLoka();

  const isFullscreenRoute = route.name === 'now-playing' || route.name === 'lyrics';

  const renderView = () => {
    switch (route.name) {
      case 'home':
        return <HomeView />;
      case 'explore':
        return <ExploreView />;
      case 'spotlight':
        return <SpotlightPersonView />;
      case 'search':
        return <SearchView />;
      case 'library':
        return <LibraryView />;
      case 'liked':
        return <LikedSongsView />;
      case 'playlist':
        return <PlaylistDetailsView />;
      case 'album':
        return <AlbumDetailsView />;
      case 'artist':
        return <ArtistProfileView />;
      case 'queue':
        return <QueueView />;
      case 'now-playing':
        return <NowPlayingView />;
      case 'lyrics':
        return <LyricsView />;
      case 'profile':
        return <ProfileView />;
      case 'settings':
        return <SettingsView />;
      case 'youtube-library':
        return <YouTubeLibraryView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="bg-canvas text-text-primary font-body min-h-[100dvh] relative overflow-x-hidden">
      <YouTubeAudioBridge />
      <GymLockOverlay />
      <CarModeOverlay />
      <FloatingPipVideo />
      <PomodoroWidget />
      <CommandPalette />
      <OfflineIndicator />
      {/* Ambient warm lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 -left-24 w-96 h-96 rounded-full bg-brand-primary/10 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-96 h-96 rounded-full bg-brand-primary/5 blur-3xl" />
      </div>

      {isFullscreenRoute ? (
        renderView()
      ) : (
        <>
          <MobileHeader />
          <div className="relative z-10 flex min-h-[100dvh] w-full">
            <Sidebar />
            <main className="flex-1 min-w-0 px-3.5 sm:px-5 lg:px-8 pt-3.5 pb-32 lg:py-6 lg:pb-32 max-w-[1280px] mx-auto">
              {renderView()}
            </main>
            {route.name === 'home' && <RightNowPlayingPanel />}
          </div>
          <PlaybackDock />
          <MobileNavAndMiniPlayer />
        </>
      )}

      {/* Subtle status toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-[120] max-w-[calc(100vw-2rem)] truncate px-4 py-2.5 rounded-full bg-elevated/95 backdrop-blur-xl border border-brand-primary/40 text-text-primary font-label text-[13px] font-semibold shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <LokaProvider>
      <LokaShell />
    </LokaProvider>
  );
}
