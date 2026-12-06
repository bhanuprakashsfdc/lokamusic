import React, { useEffect, useMemo, useState } from 'react';
import { useLoka } from '../context/LokaContext';
import { IMAGES } from '../data/catalog';
import { ArtworkImg } from '../components/ArtworkImg';
import { TrackRow } from '../components/TrackRow';

export const ExploreView: React.FC = () => {
  const {
    route,
    navigate,
    hasSheetData,
    catalogTracks,
    catalogGenres,
    catalogMoods,
    playlists,
  } = useLoka();

  const [activeMood, setActiveMood] = useState<string>(route.mood ?? 'All');

  useEffect(() => {
    if (route.mood) {
      setActiveMood(route.mood);
    }
  }, [route.mood]);

  const defaultGenreCards = [
    {
      id: 'hindi-hits',
      title: 'Hindi & Bollywood',
      subtitle: 'Bollywood & Retro',
      img: IMAGES.playlistTopIndia,
    },
    {
      id: 'telugu-hits',
      title: 'Telugu & Tamil',
      subtitle: 'Tollywood & Kollywood',
      img: IMAGES.albumDeccanNights,
    },
    {
      id: 'punjabi-hits',
      title: 'Punjabi Urban',
      subtitle: 'Chartbusters & Bhangra',
      img: IMAGES.albumNeonBhangra,
    },
    {
      id: 'indian-indie',
      title: 'Indian Indie',
      subtitle: 'Bedroom & Acoustic',
      img: IMAGES.albumIndieHorizon,
    },
  ];

  const defaultChartCards = [
    {
      id: 'top-50-india',
      kicker: 'CHART #1',
      title: 'Top 50 India',
      subtitle: 'Updated daily',
      img: IMAGES.playlistTopIndia,
    },
    {
      id: 'global-top-50',
      kicker: 'GLOBAL',
      title: 'Global Top 50',
      subtitle: 'Most played worldwide',
      img: IMAGES.albumMidnightEchoes,
    },
    {
      id: 'viral-hits-india',
      kicker: 'TRENDING',
      title: 'Viral Hits India',
      subtitle: 'Fastest rising tracks',
      img: IMAGES.albumNeonBhangra,
    },
  ];

  const genreCards = useMemo(() => {
    if (!hasSheetData) return defaultGenreCards;
    return catalogGenres.slice(0, 8).map((g) => ({
      id: g.id,
      title: g.name,
      subtitle: g.subtitle,
      img: g.coverUrl,
    }));
  }, [catalogGenres, hasSheetData]);

  const collectionCards = useMemo(() => {
    if (!hasSheetData) return defaultChartCards;
    const sheetPlaylists = playlists
      .filter(
        (pl) =>
          pl.id.startsWith('sheet-tab-') ||
          pl.id === 'sheet-favorites-mix' ||
          pl.id === 'sheet-all-songs'
      )
      .slice(0, 6);

    return sheetPlaylists.map((pl) => ({
      id: pl.id,
      kicker: pl.tag.toUpperCase(),
      title: pl.title,
      subtitle: pl.subtitle,
      img: pl.coverUrl,
    }));
  }, [hasSheetData, playlists]);

  const filteredMoodTracks = useMemo(() => {
    if (activeMood === 'All') {
      return catalogTracks.slice(0, hasSheetData ? 12 : 5);
    }
    const target = activeMood.toLowerCase();
    return catalogTracks.filter((t) =>
      t.moods.some((m) => m.toLowerCase() === target || m.toLowerCase().includes(target))
    );
  }, [activeMood, catalogTracks, hasSheetData]);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-[28px] font-bold tracking-tight text-text-primary">
          Explore Soundscapes
        </h1>
        <p className="font-body text-[15px] text-text-secondary">
          {hasSheetData
            ? 'Browse your synced Google Sheet tabs, genres, and curated mood mixes.'
            : 'Charts, regional Indian hits, and curated mood journeys.'}
        </p>
      </header>

      {/* Regional & Genre Grid */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          {hasSheetData ? 'Browse Your Genres' : 'Browse Genres & Regions'}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {genreCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate('playlist', { id: card.id })}
              className="relative min-w-0 rounded-2xl overflow-hidden h-36 bg-elevated border border-white/10 hover:border-brand-primary/50 p-4 flex flex-col justify-end text-left transition-colors group"
            >
              <ArtworkImg
                src={card.img}
                alt={card.title}
                className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/45 to-transparent" />
              <span
                title={card.title}
                className="relative z-10 font-headline text-[18px] sm:text-[20px] font-semibold text-text-primary truncate w-full"
              >
                {card.title}
              </span>
              {hasSheetData && (
                <span
                  title={card.subtitle}
                  className="relative z-10 font-caption text-[12px] text-text-secondary truncate w-full"
                >
                  {card.subtitle}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Sheet Collections / Top Charts */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-text-primary">
          {hasSheetData ? 'Sheet Collections' : 'Top Charts'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {collectionCards.map((chart) => (
            <button
              key={chart.id}
              type="button"
              onClick={() => navigate('playlist', { id: chart.id })}
              className="min-w-0 overflow-hidden rounded-2xl bg-elevated/65 backdrop-blur-2xl border border-white/10 hover:border-brand-primary/50 p-4 flex items-center gap-4 transition-colors text-left"
            >
              <ArtworkImg
                src={chart.img}
                alt={chart.title}
                className="w-20 h-20 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0 flex-1 overflow-hidden">
                <span className="font-caption text-[13px] font-medium text-brand-primary truncate block">
                  {chart.kicker}
                </span>
                <h3
                  title={chart.title}
                  className="font-title text-[16px] font-semibold text-text-primary truncate"
                >
                  {chart.title}
                </h3>
                <p
                  title={chart.subtitle}
                  className="font-caption text-[13px] text-text-secondary truncate"
                >
                  {chart.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Curated Mood Explorer */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-[20px] font-semibold text-text-primary">
            Curated by Mood
          </h2>
          <div className="flex flex-wrap gap-2">
            {['All', ...catalogMoods].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setActiveMood(m)}
                title={m}
                className={`max-w-[200px] px-4 py-2 rounded-full font-label text-[13px] font-semibold min-h-[40px] inline-flex items-center transition-colors ${
                  activeMood === m
                    ? 'bg-brand-primary text-on-brand-primary'
                    : 'bg-elevated/70 border border-white/10 text-text-primary hover:bg-elevated'
                }`}
              >
                <span className="truncate">{m}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-surface/75 backdrop-blur-xl border border-white/10 divide-y divide-border-subtle">
          {filteredMoodTracks.length === 0 ? (
            <p className="p-6 font-body text-[15px] text-text-secondary">
              No tracks found for mood &ldquo;{activeMood}&rdquo;.
            </p>
          ) : (
            filteredMoodTracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                index={idx}
                queueContext={filteredMoodTracks.map((t) => t.id)}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
};
