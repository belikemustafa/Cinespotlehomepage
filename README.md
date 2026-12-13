# CineSpotle — Explore Your Universe

A sleek cosmic portal hub bringing together **17 web games and media discovery destinations**—covering daily movie/TV/anime guessing challenges, watchlists, sports & geography trivia, coding mini-games, and 3D arcade action—in one responsive launcher.

## Live App

**Play / Launch:** [https://cinespotlehomepage.pages.dev](https://cinespotlehomepage.pages.dev)

---

## 17 Destinations

| Key | Destination | Description | Link |
| :-: | :--- | :--- | :--- |
| `1` | **Movies, TV & Anime** `V1` | Original version — guess films, shows & anime from clues, frames & audio | [movies-5dw.pages.dev](https://movies-5dw.pages.dev/) |
| `2` | **Movies, TV & Anime v2** `V2` | Upgraded v2 — refined movie, series & anime guessing experience | [cinemovies-v2.pages.dev](https://cinemovies-v2.pages.dev/) |
| `3` | **Pokemon** | Deduce Pokémon by stats, types, region & silhouette clues | [pokemon-1au.pages.dev](https://pokemon-1au.pages.dev/) |
| `4` | **Would Watch That** `V1` | Original version — discover movies & TV shows and build your watchlist | [watchthat-d7i.pages.dev](https://watchthat-d7i.pages.dev/) |
| `5` | **Would Watch That Too** `V2` | Upgraded v2 — curated picks, hidden gems & fresh watchlist favorites | [wouldwatchthattoo.pages.dev](https://wouldwatchthattoo.pages.dev/) |
| `6` | **Would Play That** | Curated video games — filter by vibe, difficulty, live deals & backlog | [wouldplaythat.pages.dev](https://wouldplaythat.pages.dev/) |
| `7` | **Would Read That** | Discover curated books, literary prizes & timeless reads for your list | [wouldreadthat.pages.dev](https://wouldreadthat.pages.dev/) |
| `8` | **CinePalette** | Identify movies & explore cinema through iconic color palettes | [cinepalette.pages.dev](https://cinepalette.pages.dev/) |
| `9` | **Choice Game** | Pick between tough matchups, weigh dilemmas & trust your instincts | [choice-game-d0v.pages.dev](https://choice-game-d0v.pages.dev/) |
| `0` | **Cricket Game** | Test your cricket knowledge, guess iconic players & chase stats | [cricket-game-3kh.pages.dev](https://cricket-game-3kh.pages.dev/) |
| `-` | **Football Card** | Spot football stars from player cards, ratings, clubs & career stats | [football-card.pages.dev](https://football-card.pages.dev/) |
| `=` | **Among Us** | Spot the impostor, complete tasks & test social deduction skills | [amongus-3kp.pages.dev](https://amongus-3kp.pages.dev/) |
| `G` | **Mini Games** | Quick arcade challenges across movies, anime, Pokémon & trivia | [minigames-ik3.pages.dev](https://minigames-ik3.pages.dev/) |
| `M` | **Maps Game** | Explore the globe, pinpoint iconic locations & test geography skills | [mapsgame.pages.dev](https://mapsgame.pages.dev/) |
| `A` | **GuessASAP** | 50s, 10 progressive clues — guess 300+ global & Indian icons fast | [guessasap.pages.dev](https://guessasap.pages.dev/) |
| `T` | **MechaTech** | 13 coding mini-games, hacking, AI/ML & a WPM code typing studio | [mechatech-5bg.pages.dev](https://mechatech-5bg.pages.dev/) |
| `Z` | **Zomborie** `New` | 3D squad bridge shooter — battle zombie hordes, 5 bosses & endless waves | [zomborie.pages.dev](https://zomborie.pages.dev/) |

---

## Features & Highlights

- **Compact Multi-Column Portal Grid:** Responsive translucent glass cards (`backdrop-filter: blur(14px)`) organized in a clean 2-to-5 column grid with custom SVG icons and highlighted featured cards (`Movies, TV & Anime v2`, `Would Watch That Too`, and `Zomborie`).
- **Keyboard Quick-Launch Shortcuts:** Press `1`–`9`, `0`, `-`, `=`, `G`, `M`, `A`, `T`, or `Z` on desktop to open any destination in a new tab with visual highlight and toast feedback.
- **Cosmic Backdrop & Custom Video Support:** Full-viewport blurred galaxy video layer with a live HTML5 Canvas spiral-galaxy fallback and occasional shooting stars. Supports swapping the background live via drag-and-drop or the local `.mp4` / `.webm` file picker.
- **Floating Control Pill:** Adjust background blur in real time (`0px`–`24px`, default `9px`), toggle synthesized Web Audio API hover/launch chimes, or load a custom background video.
- **Desktop Pointer Physics & Reduced Motion:** Fine-pointer devices get damped 3D card tilt/lift, reactive ambient edge/aura colors, subtle backdrop parallax, and a cursor dust trail, while respecting `prefers-reduced-motion: reduce`.

---

## Mobile & Phone Compatibility

- **Responsive Phone Layout (`360px`–`430px`+):** Adapts cleanly to a 2-column card grid on phones (scaling to 3, 4, and 5 columns on tablets and desktops) with clamped card text, centered bottom controls, and notch/home-indicator safe-area padding (`viewport-fit=cover` and `env(safe-area-inset-*)`).
- **Touch-Friendly Controls:** Uses `touch-action: manipulation`, enlarged mobile slider thumbs/button hit targets, crisp `:active` tap feedback on coarse pointers, and skips desktop-only cursor/tilt overhead on touch devices.
- **Virtual-Keyboard Viewport Stability:** Configured with `interactive-widget=overlays-content`, a width-locked `--stable-vh` viewport height guard (ignoring height-only resizes while inputs are focused and avoiding mobile URL-bar canvas jumps), `16px` minimum input sizing on mobile to prevent iOS Safari auto-zoom, and scroll-position restoration on blur so the screen never jumps when a virtual keyboard opens or closes.

---

## Tech Stack

- **Frontend:** Static single-file HTML5, CSS3, and vanilla JavaScript (`index.html`)
- **Styling & Typography:** Tailwind CSS (CDN), Google Fonts (`Plus Jakarta Sans` & `Outfit`)
- **Graphics & Audio:** HTML5 Canvas (galaxy fallback, shooting stars, dust trail) and Web Audio API
- **Hosting:** Cloudflare Pages (`https://cinespotlehomepage.pages.dev`)

---

## Run Locally

No build step or package installation is required:

1. Clone the repository:
   ```bash
   git clone https://github.com/belikemustafa/Cinespotlehomepage.git
   cd Cinespotlehomepage
   ```
2. Open `index.html` directly in your browser, or serve the directory with any local HTTP server:
   ```bash
   python -m http.server 8080
   ```
   Then visit `http://localhost:8080`.
