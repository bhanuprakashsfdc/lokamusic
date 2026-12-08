import { CreditRole } from '../types/music';

const CACHE_STORAGE_KEY = 'loka_portraits_cache_v1';
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const BATCH_SIZE = 40;

interface PortraitCacheEntry {
  url: string | null;
  ts: number;
}

const memoryCache = new Map<string, string | null>();
const inflightMap = new Map<string, Promise<string | null>>();
let storageHydrated = false;
let saveTimer: number | null = null;

/**
 * Disambiguates common Indian cinema / music single-word stage names for Wikipedia lookups
 * so portrait thumbnails always match the exact star instead of a disambiguation page.
 */
const WIKI_TITLE_OVERRIDES: Record<string, string> = {
  vijay: 'Vijay (actor)',
  'thalapathy vijay': 'Vijay (actor)',
  nani: 'Nani (actor)',
  vikram: 'Vikram (actor)',
  suriya: 'Suriya',
  dhanush: 'Dhanush',
  prabhas: 'Prabhas',
  simbu: 'Silambarasan',
  silambarasan: 'Silambarasan',
  karthi: 'Karthi',
  yash: 'Yash (actor)',
  darshan: 'Darshan (Kannada actor)',
  sudeep: 'Sudeep',
  chiranjeevi: 'Chiranjeevi',
  balakrishna: 'Nandamuri Balakrishna',
  venkatesh: 'Venkatesh (actor)',
  nagarjuna: 'Nagarjuna (actor)',
  'pawan kalyan': 'Pawan Kalyan',
  'jr ntr': 'N. T. Rama Rao Jr.',
  'jr. ntr': 'N. T. Rama Rao Jr.',
  'ntr jr': 'N. T. Rama Rao Jr.',
  'n t rama rao jr': 'N. T. Rama Rao Jr.',
  'n. t. rama rao jr.': 'N. T. Rama Rao Jr.',
  'allu arjun': 'Allu Arjun',
  'ram charan': 'Ram Charan',
  'mahesh babu': 'Mahesh Babu',
  'vijay deverakonda': 'Vijay Deverakonda',
  'samantha': 'Samantha Ruth Prabhu',
  'samantha ruth prabhu': 'Samantha Ruth Prabhu',
  nayanthara: 'Nayanthara',
  trisha: 'Trisha Krishnan',
  tamannaah: 'Tamannaah Bhatia',
  kajal: 'Kajal Aggarwal',
  'kajal aggarwal': 'Kajal Aggarwal',
  'sai pallavi': 'Sai Pallavi',
  'pooja hegde': 'Pooja Hegde',
  'rashmika mandanna': 'Rashmika Mandanna',
  'sreeleela': 'Sreeleela',
  'mrunal thakur': 'Mrunal Thakur',
  'keerty suresh': 'Keerthy Suresh',
  'keerthy suresh': 'Keerthy Suresh',
  'anushka shetty': 'Anushka Shetty',
  'shruti haasan': 'Shruti Haasan',
  'deepika padukone': 'Deepika Padukone',
  'alia bhatt': 'Alia Bhatt',
  'kiara advani': 'Kiara Advani',
  'shraddha kapoor': 'Shraddha Kapoor',
  'katrina kaif': 'Katrina Kaif',
  'priyanka chopra': 'Priyanka Chopra',
  'kareena kapoor': 'Kareena Kapoor',
  'aishwarya rai': 'Aishwarya Rai',
  'shah rukh khan': 'Shah Rukh Khan',
  'salman khan': 'Salman Khan',
  'aamir khan': 'Aamir Khan',
  'ranbir kapoor': 'Ranbir Kapoor',
  'ranveer singh': 'Ranveer Singh',
  'hrithik roshan': 'Hrithik Roshan',
  'akshay kumar': 'Akshay Kumar',
  'dulquer salmaan': 'Dulquer Salmaan',
  mohanlal: 'Mohanlal',
  mammootty: 'Mammootty',
  'nivin pauly': 'Nivin Pauly',
  'fahadh faasil': 'Fahadh Faasil',
  'prithviraj sukumaran': 'Prithviraj Sukumaran',
  'tovino thomas': 'Tovino Thomas',
  'anirudh ravichander': 'Anirudh Ravichander',
  anirudh: 'Anirudh Ravichander',
  'a r rahman': 'A. R. Rahman',
  'a. r. rahman': 'A. R. Rahman',
  'a.r. rahman': 'A. R. Rahman',
  'devi sri prasad': 'Devi Sri Prasad',
  dsp: 'Devi Sri Prasad',
  'thaman s': 'Thaman S',
  's thaman': 'Thaman S',
  's. thaman': 'Thaman S',
  'm m keeravaani': 'M. M. Keeravani',
  'm. m. keeravaani': 'M. M. Keeravani',
  'm.m. keeravaani': 'M. M. Keeravani',
  'mm keeravaani': 'M. M. Keeravani',
  pritam: 'Pritam',
  'harris jayaraj': 'Harris Jayaraj',
  'yuvan shankar raja': 'Yuvan Shankar Raja',
  ilaiyaraaja: 'Ilaiyaraaja',
  'gopi sundar': 'Gopi Sundar',
  'hesham abdul wahab': 'Hesham Abdul Wahab',
  'sushin shyam': 'Sushin Shyam',
  'shaan rahman': 'Shaan Rahman',
  'shankar ehsaan loy': 'Shankar–Ehsaan–Loy',
  'shankar-ehsaan-loy': 'Shankar–Ehsaan–Loy',
  'vishal shekhar': 'Vishal–Shekhar',
  'vishal-shekhar': 'Vishal–Shekhar',
  'amit trivedi': 'Amit Trivedi',
  mithoon: 'Mithoon',
  'sachin-jigar': 'Sachin–Jigar',
  'arijit singh': 'Arijit Singh',
  'shreya ghoshal': 'Shreya Ghoshal',
  'sid sriram': 'Sid Sriram',
  'sonu nigam': 'Sonu Nigam',
  'sunidhi chauhan': 'Sunidhi Chauhan',
  'alka yagnik': 'Alka Yagnik',
  'udit narayan': 'Udit Narayan',
  'kumar sanu': 'Kumar Sanu',
  'lata mangeshkar': 'Lata Mangeshkar',
  'asha bhosle': 'Asha Bhosle',
  'kishore kumar': 'Kishore Kumar',
  'mohammed rafi': 'Mohammed Rafi',
  'k j yesudas': 'K. J. Yesudas',
  'k. j. yesudas': 'K. J. Yesudas',
  'k.j. yesudas': 'K. J. Yesudas',
  's p balasubrahmanyam': 'S. P. Balasubrahmanyam',
  's. p. balasubrahmanyam': 'S. P. Balasubrahmanyam',
  's.p. balasubrahmanyam': 'S. P. Balasubrahmanyam',
  'k s chithra': 'K. S. Chithra',
  'k. s. chithra': 'K. S. Chithra',
  'k.s. chithra': 'K. S. Chithra',
  karthik: 'Karthik (singer)',
  'shankar mahadevan': 'Shankar Mahadevan',
  'vijay prakash': 'Vijay Prakash',
  'vijay yesudas': 'Vijay Yesudas',
  'vineeth sreenivasan': 'Vineeth Sreenivasan',
  'shilpa rao': 'Shilpa Rao',
  'jubin nautiyal': 'Jubin Nautiyal',
  'armaan malik': 'Armaan Malik',
  'neha kakkar': 'Neha Kakkar',
  'badshah': 'Badshah (rapper)',
  'diljit dosanjh': 'Diljit Dosanjh',
  'the weeknd': 'The Weeknd',
  'ed sheeran': 'Ed Sheeran',
  adele: 'Adele',
  'taylor swift': 'Taylor Swift',
  'dua lipa': 'Dua Lipa',
  'billie eilish': 'Billie Eilish',
  'bruno mars': 'Bruno Mars',
  'harry styles': 'Harry Styles',
  queen: 'Queen (band)',
  coldplay: 'Coldplay',
};

function cacheKeyFor(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function hydrateStorageCache() {
  if (storageHydrated) return;
  storageHydrated = true;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, PortraitCacheEntry>;
    const now = Date.now();
    for (const [k, entry] of Object.entries(parsed)) {
      if (entry && typeof entry.ts === 'number' && now - entry.ts < CACHE_TTL_MS) {
        memoryCache.set(k, entry.url ?? null);
      }
    }
  } catch {
    // ignore storage errors
  }
}

function schedulePersistCache() {
  if (saveTimer !== null) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    try {
      const now = Date.now();
      const entries = Array.from(memoryCache.entries()).slice(-400);
      const payload: Record<string, PortraitCacheEntry> = {};
      for (const [k, url] of entries) {
        payload[k] = { url, ts: now };
      }
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }, 400);
}

function resolveWikiTitle(name: string, role?: CreditRole): string {
  const key = cacheKeyFor(name);
  const direct = WIKI_TITLE_OVERRIDES[key];
  if (direct) return direct;
  const noDots = key.replace(/\./g, '').replace(/\s+/g, ' ');
  if (WIKI_TITLE_OVERRIDES[noDots]) return WIKI_TITLE_OVERRIDES[noDots];

  // Single-word actor/singer names benefit from light role context only if very generic
  const clean = name.trim();
  if (!clean.includes(' ') && clean.length <= 7 && role === 'singer') {
    return clean;
  }
  return clean;
}

export function getCachedPortrait(name: string): string | null | undefined {
  hydrateStorageCache();
  const k = cacheKeyFor(name);
  return memoryCache.has(k) ? memoryCache.get(k) : undefined;
}

let pendingQueue: Array<{
  key: string;
  name: string;
  wikiTitle: string;
  resolve: (url: string | null) => void;
}> = [];
let flushTimer: number | null = null;

async function executeWikipediaBatch(
  batch: Array<{ key: string; name: string; wikiTitle: string; resolve: (url: string | null) => void }>
): Promise<void> {
  for (let i = 0; i < batch.length; i += BATCH_SIZE) {
    const chunk = batch.slice(i, i + BATCH_SIZE);
    const titleToItems = new Map<
      string,
      Array<{ key: string; resolve: (url: string | null) => void }>
    >();
    const uniqueTitles: string[] = [];

    for (const entry of chunk) {
      const list = titleToItems.get(entry.wikiTitle) ?? [];
      if (list.length === 0) uniqueTitles.push(entry.wikiTitle);
      list.push({ key: entry.key, resolve: entry.resolve });
      titleToItems.set(entry.wikiTitle, list);
    }

    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=280&format=json&origin=*&redirects=1&titles=${encodeURIComponent(
        uniqueTitles.join('|')
      )}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {
        query?: {
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
          pages?: Record<
            string,
            {
              title?: string;
              thumbnail?: { source?: string };
            }
          >;
        };
      };

      const normalizedMap = new Map<string, string>();
      for (const n of data.query?.normalized ?? []) {
        normalizedMap.set(n.from, n.to);
      }
      const redirectMap = new Map<string, string>();
      for (const r of data.query?.redirects ?? []) {
        redirectMap.set(r.from, r.to);
      }
      const pageThumbByTitle = new Map<string, string | null>();
      for (const page of Object.values(data.query?.pages ?? {})) {
        if (page.title) {
          pageThumbByTitle.set(page.title, page.thumbnail?.source ?? null);
        }
      }

      for (const [reqTitle, items] of titleToItems.entries()) {
        const step1 = normalizedMap.get(reqTitle) ?? reqTitle;
        const step2 = redirectMap.get(step1) ?? step1;
        const thumb =
          pageThumbByTitle.get(step2) ??
          pageThumbByTitle.get(step1) ??
          pageThumbByTitle.get(reqTitle) ??
          null;
        for (const item of items) {
          memoryCache.set(item.key, thumb);
          inflightMap.delete(item.key);
          item.resolve(thumb);
        }
      }
      schedulePersistCache();
    } catch {
      for (const entry of chunk) {
        inflightMap.delete(entry.key);
        entry.resolve(null);
      }
    }
  }
}

function enqueuePortraitLookup(key: string, name: string, wikiTitle: string): Promise<string | null> {
  const existing = inflightMap.get(key);
  if (existing) return existing;

  const promise = new Promise<string | null>((resolve) => {
    pendingQueue.push({ key, name, wikiTitle, resolve });
    if (flushTimer === null) {
      flushTimer = window.setTimeout(() => {
        flushTimer = null;
        const batch = pendingQueue;
        pendingQueue = [];
        void executeWikipediaBatch(batch);
      }, 25);
    }
  });

  inflightMap.set(key, promise);
  return promise;
}

/**
 * Fetches lightweight (~15KB) 280px Wikipedia thumbnails for up to 40 people
 * in ONE single CORS JSON request, caching results in localStorage for 14 days.
 */
export async function prefetchPersonPortraits(
  items: Array<{ name: string; role?: CreditRole }>
): Promise<Record<string, string | null>> {
  hydrateStorageCache();
  const result: Record<string, string | null> = {};
  const tasks: Array<Promise<void>> = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    const clean = item.name.trim();
    if (!clean) continue;
    const key = cacheKeyFor(clean);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    if (memoryCache.has(key)) {
      result[key] = memoryCache.get(key) ?? null;
      continue;
    }

    const wikiTitle = resolveWikiTitle(clean, item.role);
    tasks.push(
      enqueuePortraitLookup(key, clean, wikiTitle).then((url) => {
        result[key] = url;
      })
    );
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
  return result;
}
