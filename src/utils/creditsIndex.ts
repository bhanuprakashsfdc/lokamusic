import { CreditRole, Track } from '../types/music';

export interface CreditCollaborator {
  role: CreditRole;
  name: string;
  key: string;
  count: number;
}

export interface CreditPerson {
  id: string; // e.g., "hero:allu-arjun"
  key: string; // normalized slug
  role: CreditRole;
  name: string;
  trackIds: string[];
  songCount: number;
  languages: string[];
  topMood: string;
  fallbackCoverUrl: string;
  collaborators: CreditCollaborator[];
}

export interface IconicCombo {
  id: string;
  label: string;
  subtitle: string;
  primaryRole: CreditRole;
  primaryName: string;
  secondaryRole: CreditRole;
  secondaryName: string;
  trackIds: string[];
  songCount: number;
  fallbackCoverUrl: string;
}

export interface CreditsIndex {
  byRole: Record<CreditRole, CreditPerson[]>;
  byId: Map<string, CreditPerson>;
  languages: string[];
  iconicCombos: IconicCombo[];
  hasAnyCredits: boolean;
}

export const CREDIT_ROLE_META: Record<
  CreditRole,
  { label: string; plural: string; icon: string; emptyHint: string }
> = {
  hero: {
    label: 'Hero',
    plural: 'Heroes',
    icon: 'person',
    emptyHint: 'Add a Hero column in your Google Sheet to browse star collections.',
  },
  heroine: {
    label: 'Heroine',
    plural: 'Heroines',
    icon: 'face_3',
    emptyHint: 'Add a Heroine column in your Google Sheet to browse actress collections.',
  },
  director: {
    label: 'Music Director',
    plural: 'Music Directors',
    icon: 'piano',
    emptyHint: 'Add a Music Director column in your Google Sheet to browse composer mixes.',
  },
  singer: {
    label: 'Singer',
    plural: 'Singers',
    icon: 'mic',
    emptyHint: 'Add a Singer or Artist column in your Google Sheet to browse vocalists.',
  },
};

export function normalizeCreditSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/\./g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'artist'
  );
}

export function getTrackCreditsForRole(track: Track, role: CreditRole): string[] {
  switch (role) {
    case 'hero':
      return track.heroes ?? [];
    case 'heroine':
      return track.heroines ?? [];
    case 'director':
      return track.musicDirectors ?? [];
    case 'singer':
      if (track.singers && track.singers.length > 0) return track.singers;
      return track.artistName
        ? track.artistName
            .split(/,|&|\//)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
  }
}

export function inferTrackLanguage(track: Track): string {
  if (track.language && track.language.trim()) return track.language.trim();
  const tab = (track.sheetTab ?? '').toLowerCase();
  if (tab.includes('telugu')) return 'Telugu';
  if (tab.includes('hindi')) return 'Hindi';
  if (tab.includes('tamil')) return 'Tamil';
  if (tab.includes('malayalam')) return 'Malayalam';
  if (tab.includes('english')) return 'English';
  if (tab.includes('kannada')) return 'Kannada';
  if (tab.includes('punjabi')) return 'Punjabi';
  return '';
}

interface PersonAccumulator {
  role: CreditRole;
  key: string;
  nameCounts: Map<string, number>;
  trackIds: string[];
  trackSet: Set<string>;
  langCounts: Map<string, number>;
  moodCounts: Map<string, number>;
  fallbackCoverUrl: string;
  collabMap: Map<string, { role: CreditRole; name: string; key: string; count: number }>;
}

/**
 * Builds an indexed, memoizable directory of Heroes, Heroines, Music Directors, and Singers
 * plus top collaborators and iconic duo mixes directly from the loaded tracks.
 */
export function buildCreditsIndex(tracks: Track[]): CreditsIndex {
  const roles: CreditRole[] = ['hero', 'heroine', 'director', 'singer'];
  const roleBuckets: Record<CreditRole, Map<string, PersonAccumulator>> = {
    hero: new Map(),
    heroine: new Map(),
    director: new Map(),
    singer: new Map(),
  };

  const allLangCounts = new Map<string, number>();
  const comboMap = new Map<
    string,
    {
      primaryRole: CreditRole;
      primaryName: string;
      secondaryRole: CreditRole;
      secondaryName: string;
      trackIds: string[];
      trackSet: Set<string>;
      fallbackCoverUrl: string;
    }
  >();

  for (const track of tracks) {
    const lang = inferTrackLanguage(track);
    if (lang) {
      allLangCounts.set(lang, (allLangCounts.get(lang) ?? 0) + 1);
    }

    const trackRoleLists: Record<CreditRole, Array<{ name: string; key: string }>> = {
      hero: [],
      heroine: [],
      director: [],
      singer: [],
    };

    for (const role of roles) {
      const names = getTrackCreditsForRole(track, role);
      const seenInTrack = new Set<string>();
      for (const rawName of names) {
        const clean = rawName.trim();
        if (!clean) continue;
        const key = normalizeCreditSlug(clean);
        if (seenInTrack.has(key)) continue;
        seenInTrack.add(key);
        trackRoleLists[role].push({ name: clean, key });

        let acc = roleBuckets[role].get(key);
        if (!acc) {
          acc = {
            role,
            key,
            nameCounts: new Map(),
            trackIds: [],
            trackSet: new Set(),
            langCounts: new Map(),
            moodCounts: new Map(),
            fallbackCoverUrl: track.coverUrl || '',
            collabMap: new Map(),
          };
          roleBuckets[role].set(key, acc);
        }
        acc.nameCounts.set(clean, (acc.nameCounts.get(clean) ?? 0) + 1);
        if (!acc.trackSet.has(track.id)) {
          acc.trackSet.add(track.id);
          acc.trackIds.push(track.id);
        }
        if (!acc.fallbackCoverUrl && track.coverUrl) {
          acc.fallbackCoverUrl = track.coverUrl;
        }
        if (lang) {
          acc.langCounts.set(lang, (acc.langCounts.get(lang) ?? 0) + 1);
        }
        for (const m of track.moods) {
          if (m.trim()) acc.moodCounts.set(m.trim(), (acc.moodCounts.get(m.trim()) ?? 0) + 1);
        }
      }
    }

    // Record cross-role collaborators on each person
    for (const r1 of roles) {
      for (const p1 of trackRoleLists[r1]) {
        const acc = roleBuckets[r1].get(p1.key);
        if (!acc) continue;
        for (const r2 of roles) {
          if (r1 === r2) continue;
          for (const p2 of trackRoleLists[r2]) {
            if (p1.key === p2.key) continue;
            const cKey = `${r2}:${p2.key}`;
            const existing = acc.collabMap.get(cKey);
            if (existing) {
              existing.count += 1;
            } else {
              acc.collabMap.set(cKey, { role: r2, name: p2.name, key: p2.key, count: 1 });
            }
          }
        }
      }
    }

    // Auto-discover iconic pairings: Hero x Director, Hero x Heroine, Director x Singer
    const pairSpecs: Array<[CreditRole, CreditRole]> = [
      ['hero', 'director'],
      ['hero', 'heroine'],
      ['director', 'singer'],
    ];

    for (const [rA, rB] of pairSpecs) {
      const listA = trackRoleLists[rA].slice(0, 1);
      const listB = trackRoleLists[rB].slice(0, 1);
      for (const a of listA) {
        for (const b of listB) {
          if (a.key === b.key) continue;
          const comboKey = `${rA}:${a.key}__${rB}:${b.key}`;
          let entry = comboMap.get(comboKey);
          if (!entry) {
            entry = {
              primaryRole: rA,
              primaryName: a.name,
              secondaryRole: rB,
              secondaryName: b.name,
              trackIds: [],
              trackSet: new Set(),
              fallbackCoverUrl: track.coverUrl || '',
            };
            comboMap.set(comboKey, entry);
          }
          if (!entry.trackSet.has(track.id)) {
            entry.trackSet.add(track.id);
            entry.trackIds.push(track.id);
          }
        }
      }
    }
  }

  const byRole: Record<CreditRole, CreditPerson[]> = {
    hero: [],
    heroine: [],
    director: [],
    singer: [],
  };
  const byId = new Map<string, CreditPerson>();

  for (const role of roles) {
    const list: CreditPerson[] = [];
    for (const acc of roleBuckets[role].values()) {
      // Pick the most frequent spelling as display name
      let bestName = acc.key;
      let bestCount = -1;
      for (const [name, cnt] of acc.nameCounts.entries()) {
        if (cnt > bestCount || (cnt === bestCount && name.length > bestName.length)) {
          bestName = name;
          bestCount = cnt;
        }
      }

      const languages = Array.from(acc.langCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([l]) => l);

      const topMoodEntry = Array.from(acc.moodCounts.entries()).sort((a, b) => b[1] - a[1])[0];

      const collaborators = Array.from(acc.collabMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);

      const id = `${role}:${acc.key}`;
      const person: CreditPerson = {
        id,
        key: acc.key,
        role,
        name: bestName,
        trackIds: acc.trackIds,
        songCount: acc.trackIds.length,
        languages,
        topMood: topMoodEntry ? topMoodEntry[0] : '',
        fallbackCoverUrl: acc.fallbackCoverUrl,
        collaborators,
      };
      list.push(person);
      byId.set(id, person);
    }

    list.sort((a, b) => b.songCount - a.songCount || a.name.localeCompare(b.name));
    byRole[role] = list;
  }

  const iconicCombos: IconicCombo[] = Array.from(comboMap.entries())
    .filter(([, c]) => c.trackIds.length >= 3)
    .sort((a, b) => b[1].trackIds.length - a[1].trackIds.length)
    .slice(0, 18)
    .map(([id, c]) => ({
      id,
      label: `${c.primaryName} × ${c.secondaryName}`,
      subtitle: `${CREDIT_ROLE_META[c.primaryRole].label} & ${CREDIT_ROLE_META[c.secondaryRole].label}`,
      primaryRole: c.primaryRole,
      primaryName: c.primaryName,
      secondaryRole: c.secondaryRole,
      secondaryName: c.secondaryName,
      trackIds: c.trackIds,
      songCount: c.trackIds.length,
      fallbackCoverUrl: c.fallbackCoverUrl,
    }));

  const languages = Array.from(allLangCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([l]) => l);

  const hasAnyCredits =
    byRole.hero.length > 0 ||
    byRole.heroine.length > 0 ||
    byRole.director.length > 0 ||
    byRole.singer.length > 0;

  return {
    byRole,
    byId,
    languages,
    iconicCombos,
    hasAnyCredits,
  };
}

export interface CustomMixFilter {
  hero?: string;
  heroine?: string;
  director?: string;
  singer?: string;
  language?: string;
  mood?: string;
  matchMode: 'all' | 'any';
}

export function filterTracksByInterest(tracks: Track[], filter: CustomMixFilter): Track[] {
  const heroKey = filter.hero ? normalizeCreditSlug(filter.hero) : '';
  const heroineKey = filter.heroine ? normalizeCreditSlug(filter.heroine) : '';
  const directorKey = filter.director ? normalizeCreditSlug(filter.director) : '';
  const singerKey = filter.singer ? normalizeCreditSlug(filter.singer) : '';
  const langLower = filter.language && filter.language !== 'All' ? filter.language.toLowerCase() : '';
  const moodLower = filter.mood && filter.mood !== 'All' ? filter.mood.toLowerCase() : '';

  const activeCreditChecks: Array<(t: Track) => boolean> = [];
  if (heroKey) {
    activeCreditChecks.push((t) =>
      getTrackCreditsForRole(t, 'hero').some((n) => normalizeCreditSlug(n) === heroKey)
    );
  }
  if (heroineKey) {
    activeCreditChecks.push((t) =>
      getTrackCreditsForRole(t, 'heroine').some((n) => normalizeCreditSlug(n) === heroineKey)
    );
  }
  if (directorKey) {
    activeCreditChecks.push((t) =>
      getTrackCreditsForRole(t, 'director').some((n) => normalizeCreditSlug(n) === directorKey)
    );
  }
  if (singerKey) {
    activeCreditChecks.push((t) =>
      getTrackCreditsForRole(t, 'singer').some((n) => normalizeCreditSlug(n) === singerKey)
    );
  }

  return tracks.filter((t) => {
    if (langLower) {
      const tLang = inferTrackLanguage(t).toLowerCase();
      if (tLang !== langLower) return false;
    }
    if (moodLower) {
      if (!t.moods.some((m) => m.toLowerCase() === moodLower)) return false;
    }
    if (activeCreditChecks.length === 0) return true;
    return filter.matchMode === 'all'
      ? activeCreditChecks.every((fn) => fn(t))
      : activeCreditChecks.some((fn) => fn(t));
  });
}
