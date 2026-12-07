# LOKA — Personal Music & Video Streaming Studio

**LOKA** is a fast, installable Progressive Web App (PWA) for streaming your personal YouTube and direct-audio music catalog powered by **multi-tab Google Sheets** and a **100% private browser vault**—with **zero user login** and **zero backend database** required.

---

## Highlights

- **Multi-Tab Google Sheets Sync**: Paste any public Google Sheets link (`Anyone with the link → Viewer`) and LOKA automatically discovers and imports every tab as its own playlist, updating Home, Explore, Search, Artists, and Library dynamically.
- **Seamless Audio + Full-Screen & PiP Video**: Switch between cover artwork, full-screen YouTube video playback, and a draggable corner **Picture-in-Picture (PiP)** mini-video without interrupting playback.
- **Gym Pocket Lock & Lock-Screen Controls**: Keep music playing during workouts with **Screen Wake Lock**, an **OLED true-black touch-locked Pocket Blackout** overlay, direct `.mp3`/`.m4a` HTML5 audio playback, and full OS Lock-Screen / Bluetooth `MediaSession` controls.
- **Zero Login, Zero Database**: All playlists, likes, star ratings, tags, Wrapped listening stats, saved sheets, and themes are stored privately in `localStorage` and can be exported/restored anytime via a single JSON Vault file.

---

## Feature Suite

### Smart Discovery & Radio
- **One-Click Vibe Radio**: Launch instant mood/vibe stations (`Workout`, `Focus`, `Late Night`, `Road Trip`, `Chill`, `Party`).
- **Surprise Me Dice**: Weighted random playback prioritizing unplayed tracks and personal favorites.
- **Smart Daily Auto-Mixes**: Automatically generated 2×2 collage mixes derived from your sheet tabs, genres, and moods.
- **Multi-Sheet Switcher**: Save multiple Google Sheet profiles (e.g., Gym, Telugu, Lo-Fi, Focus) and switch entire libraries in one click.
- **Cross-Tab Mashup Queue**: Select 2+ Google Sheet tabs and blend them into a single shuffled playback queue.
- **Artist Radio & Video Spotlight**: Launch an artist-centered radio mix or jump straight to their top video.

### Power Playback Controls
- **Sleep Timer with Gentle Fade-Out**: 15, 30, 45, 60 min, or End of Song with a smooth 8-second volume fade-out before pausing.
- **A-B Loop Repeater**: Mark loop points `A` and `B` on the scrubber to repeat any chorus, solo, or choreography section.
- **Playback Speed & Pitch Presets**: Switch between `0.75x`, `0.85x` (Slowed), `1.0x`, `1.15x`, `1.25x` (Sped Up), and `1.5x`.
- **Drag-and-Drop Queue & Play Next**: Reorder upcoming tracks, insert songs with Play Next, or save the active queue as a local playlist.
- **Skip to Hook / Chorus**: Jump directly to a song's peak hook timestamp (`hook` / `chorus_time` column or smart fallback).
- **Pomodoro Music Timer**: Built-in 25/5 focus & break timer with Web Audio chime and one-tap Focus Radio.
- **Single-Tab Playback Guard**: Uses `BroadcastChannel` to automatically pause other open LOKA browser tabs so audio never overlaps.

### Immersive Visuals & Modes
- **Floating Draggable PiP Video**: Keep the music video docked in a corner while browsing Home, Search, or Library.
- **Ambilight Cinema Glow**: Dynamic track-matched ambient aura behind Now Playing.
- **Inline Lyrics Teleprompter**: Supports plain multiline or `[mm:ss]` timestamped lyrics directly from your Google Sheet.
- **Cinema Screensaver**: Distraction-free full-bleed artwork, clock, and minimalist progress bar.
- **Live Vinyl Turntable & Visualizer**: Animated spinning vinyl disc synced with play state and live bar visualizer.
- **Car / Driving Mode**: High-contrast, oversized touch targets for effortless hands-free/mount control.
- **Gym Pocket Lock**: Wake-Lock + OLED blackout screen that blocks accidental pocket touches with hold-to-unlock.

### Personalization, Portability & PWA
- **Local LOKA Wrapped**: On-device listening minutes, total plays, Top Songs, Top Artists, Genre DNA chart, and a copyable summary card.
- **Resume Last Session & 50-Track History**: Pick up right where you left off and revisit your last 50 played tracks.
- **Local Playlists with Folders & Sidebar Pins**: Organize custom mixes into folders (`Gym`, `Focus`, `Drive`, etc.) and pin favorites to the sidebar.
- **1–5 Star Ratings & Custom Tags**: Rate tracks and tag them (`#Gym`, `#Late Night`, `#Banger`, etc.) with instant filtering.
- **Hidden / "Not Interested" Songs Manager**: Hide songs from shuffles and radios, and unhide them anytime in Settings.
- **Studio Theme Picker**: 4 live themes (`Amber Studio`, `Midnight OLED`, `Emerald Vinyl`, `Sunset Warm`).
- **Timestamped Deep-Link Sharing**: Share URLs like `?sheet=<url>&track=<id>&t=<sec>` to jump straight to a moment.
- **Shareable Mixtape Codes & Visual QR**: Encode any playlist into a compact `#share-pl=...` link, copyable code, or visual matrix—no server needed.
- **Backup & Restore JSON Vault**: Export your entire local vault to `.json` and restore it on another device.
- **Installable Offline PWA**: Full Web App Manifest, service worker caching, and one-tap install prompts on desktop and mobile.
- **`Cmd/Ctrl+K` Command Palette & Shortcuts**: Instant fuzzy search for songs, artists, playlists, and modes.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd + K` / `Ctrl + K` | Open Command Palette |
| `Space` | Play / Pause |
| `N` / `P` | Next / Previous track |
| `M` | Mute / Unmute |
| `F` | Toggle Now Playing full-screen |
| `L` | Like / Unlike current track |
| `V` | Toggle Floating PiP Video |
| `?` | Open Command Palette & Shortcuts |

---

## Google Sheets Format

Share your Google Sheet as **Anyone with the link → Viewer**. Every tab in the workbook is scanned automatically.

| Column Header | Required | Description |
| --- | --- | --- |
| `Title` / `Song` | Recommended | Song title |
| `Artist` | Optional | Artist or channel name |
| `Genre` | Optional | Genre bucket (e.g. `Pop`, `Indie / Alt`, `Lo-Fi / Chill`) |
| `Mood` | Optional | Mood tag (e.g. `Workout`, `Chill`, `Late Night`) |
| `YouTube URL` / `Link` | Yes* | YouTube watch URL, `youtu.be` link, or 11-char Video ID |
| `Audio URL` | Optional* | Direct `.mp3` / `.m4a` / `.ogg` / `.wav` stream URL for native lock-screen playback |
| `Chorus Time` / `Hook` | Optional | Timestamp (e.g. `0:52` or `52`) used by **Skip to Hook** |
| `Lyrics` | Optional | Multiline or `[mm:ss]` timestamped lyrics for the teleprompter |
| `Notes` | Optional | Personal listening notes |
| `Favorite` | Optional | `Yes` / `True` / `1` to auto-like on import |

*\*At least a valid YouTube URL/ID or direct Audio URL is needed per row.*

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Motion, Lucide & Material Symbols
- **PWA**: `vite-plugin-pwa` (Workbox runtime caching + Web App Manifest)
- **Server / Proxy**: Express (`server.ts` for local dev & Node) + Vercel Serverless Functions (`/api/*`) for CORS-free Google Sheets multi-tab fetching

---

## Local Development

### Prerequisites
- Node.js 20+

### Setup & Run
```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment variables
cp .env.example .env

# 3. Start development server on http://localhost:3000
npm run dev
```

### Available Scripts
- `npm run dev` — Runs Express + Vite middleware on port `3000`
- `npm run build` — Compiles the production bundle & PWA service worker into `dist/`
- `npm run lint` — Runs TypeScript type checking (`tsc --noEmit`)
- `npm run preview` — Previews the production build locally
- `npm run start` — Starts the production Node server (`node server.ts`)

---

## Deploying to Vercel

1. Push the repository to GitHub and import it into Vercel.
2. *(Optional)* To automatically load your personal Google Sheet for every visitor on startup, add an environment variable in **Vercel Project Settings → Environment Variables**:
   - `GOOGLE_SHEET_URL` = your public Google Sheets sharing link
   - *(Optional fallback)* `VITE_GOOGLE_SHEET_URL` = same public link
3. Deploy — `vercel.json` handles SPA routing while preserving `/api/*` serverless routes for reliable Google Sheets syncing.
