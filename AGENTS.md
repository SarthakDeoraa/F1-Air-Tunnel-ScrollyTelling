# AGENTS.md — RB // AERO Wind-Tunnel Scrollytelling Showcase

## Project Goal
Build a showcase-grade, Awwwards-level Formula 1 scrollytelling landing page for X/social demo using `clip1.mp4` (5s: stationary car → white wind-tunnel smoke vortices) and `clip2.mp4` (5s: DRS flap opens → razor-straight laminar smoke). Dummy telemetry/spec copy is expected; visual polish, typography, and 120Hz scroll smoothness are the #1 priority.

## Directory & Exact Shell Commands
Run these commands verbatim from the project root:
1. **Measure exact Clip 1 frame count, stitch both clips (trimming 1 duplicate seam frame), and extract WebP frames:**
   ```bash
   mkdir -p frames
   # Extract clip1 alone to a temp count or probe exact 24fps frame count
   ffmpeg -y -i clip1.mp4 -vf "fps=24" -f null - 2>&1 | grep -oE "frame=[[:space:]]*[0-9]+" | tail -1
   # Stitch clip1 + clip2 (skipping frame 0 of clip2 to avoid seam pause) and export WebP sequence
   ffmpeg -y -i clip1.mp4 -i clip2.mp4 \
     -filter_complex "[0:v]fps=24,scale=1440:-1:flags=lanczos[v0];[1:v]fps=24,select='gte(n,1)',setpts=PTS-STARTPTS,scale=1440:-1:flags=lanczos[v1];[v0][v1]concat=n=2:v=1:a=0[out]" \
     -map "[out]" -c:v libwebp -q:v 84 frames/frame_%04d.webp
   ```
2. **Generate `frames/manifest.json`:**
   - Count exact files in `frames/` (`frameCount`) and use the measured `clip1Frames` from step 1.
   - Write `{ "frameCount": N, "clip1Frames": C1, "fps": 24, "drsStartProgress": Number((C1 / N).toFixed(4)) }`.
   - Use `manifest.drsStartProgress` dynamically across all JS timelines so `DRS OPEN`, speed surge, and rear-wing rotation stay pixel-locked to the exact seam frame.
3. **Preview & Verify:** `python3 -m http.server 4173` (or `npx serve -l 4173 .`).

## Tech Stack (Zero Build Step)
- Plain modular HTML5 (`index.html`), CSS3 (`styles.css`), ES6 JS (`main.js`).
- Load exact CDNs: **GSAP 3.12+**, **ScrollTrigger**, and **Lenis 1.1+**.
- Google Fonts: `Anton`, `Barlow Condensed` (700/800), `Unbounded` (700/800), `JetBrains Mono` (400/500/700), `Inter` (400/500).

## Design Tokens (Swiss Motorsport System)
- **Surfaces:** `--void: #000000`, `--hud-bg: #07080C`, `--editorial-light: #F3F3F0`, `--card-dark: #0E0F13`
- **Accents:** `--f1-red: #E10600`, `--rb-yellow: #FFD300`, `--aero-cyan: #00E5FF`, `--hairline: rgba(255,255,255,0.14)`
- **Geometry:** Strict `0px` border-radius on HUD panels, buttons, and cards. `1px` crisp architectural borders, `+` corner calibration crosshairs, and `2px solid #E10600` accent underline rules directly beneath major condensed numeric stats.
- **Texture:** Subtle `2.5%` opacity SVG noise/film-grain fixed overlay (`pointer-events: none`).

## Anti-Slop Rules (STRICTLY FORBIDDEN)
- **NO** `video.currentTime` scrubbing — `<canvas>` preloaded WebP image sequence ONLY.
- **NO** generic indigo/purple gradients, neon glow blobs, soft rounded `16px+` cards, drop shadows, or emojis anywhere in the UI.
- **NO** `mix-blend-mode` on GSAP-animated DOM elements.
- **NO** proportional fonts on numbers — every numeric readout MUST use `font-variant-numeric: tabular-nums`.
- **NO** text blocking the center vertical band (`30%`–`72%` viewport height) where the F1 car sits.

## Canvas Scrubbing, Watermark Masking & Performance Invariants
- Pinned full-viewport `<canvas>` (`100vw × 100vh`) driven by a `650vh` scroll track (`#scroll-stage`).
- Sync Lenis cleanly via `lenis.on('scroll', ScrollTrigger.update)` and `gsap.ticker.add((t) => lenis.raf(t * 1000))`; set `gsap.ticker.lagSmoothing(0)`.
- Cap `window.devicePixelRatio` at `2`. Draw frames centered using aspect-preserving `contain` math on pure `#000000`, storing the exact rendered rectangle (`drawX`, `drawY`, `drawW`, `drawH`) on every resize.
- **Aspect-Ratio-Proof Watermark Masking:** Immediately after `ctx.drawImage(img, drawX, drawY, drawW, drawH)`, paint:
  1. A soft radial gradient (`#000000` center fading cleanly to `transparent`) covering only the empty bottom-right floor margin (`x: drawX + drawW * 0.89`, `y: drawY + drawH * 0.84`, radius `drawW * 0.08`) so any corner watermark is 100% masked at all viewport aspect ratios without touching the rear tire.
  2. A soft bottom-edge linear fade (`drawH * 0.06`) melting the studio floor seamlessly into `#000000`, plus a subtle outer CSS vignette so frame borders never show.
- **Lerp Smoothing:** Interpolate `currentFrame += (targetFrame - currentFrame) * 0.12` inside `requestAnimationFrame`; redraw ONLY when `Math.round(currentFrame)` changes.
- **Preloader:** Lock scroll until all frames preload into `Image[]`; show a razor-sharp F1 telemetry calibration bar (`00% → 100%`) over Frame 0.

## Signature UI Components (Synced to Scroll `p` = 0.00 → 1.00)
Let `D = manifest.drsStartProgress` (approx `0.50`).

1. **Monumental Background Typography:** Giant low-contrast condensed watermark (`RB21` → `VORTEX` → `DRS OPEN`) positioned behind the top contour of the stage with subtle horizontal parallax.
2. **Left-Edge Vertical Micro-Metadata:** Rotated `-90deg` tracked monospace strip (`MILTON KEYNES // WIND TUNNEL // 1:1 FULL SCALE // RUN 04`) + subtle optional `[ AUDIO: OFF ]` Web Audio API wind-tunnel pink-noise airflow synth in the top-left HUD.
3. **Top-Right Slanted Hatch Progress Meter:** 20 slanted SVG diagonal bars (`////////////////`) filling `#E10600` (`0% → D`) then `#FFD300` (`D → 100%`) beside live percentage (`00%–100%`).
4. **Locked Blueprint Callout Pins (`[ 1 ]`, `[ 2 ]`, `[ 3 ]`):**
   - Size and position an overlaid `<svg>` wrapper identically to the rendered 16:9 image rect (`drawX`, `drawY`, `drawW`, `drawH`) so pins stay pixel-locked to the car across `1440×900`, `1920×1080`, and ultrawide screens.
   - Sharp `#FFD300` square badges with `#000` bold digits and `1px` angled SVG leader lines animating in via `stroke-dashoffset`:
     - `[ 1 ] FRONT WING` (`0.08 → 0.32`, anchor ~`x: 19%, y: 63%`) — Laminar Flow Conditioning
     - `[ 2 ] VENTURI FLOOR` (`0.32 → D`, anchor ~`x: 49%, y: 66%`) — Peak Ground-Effect Suction
     - `[ 3 ] DRS ACTUATOR` (`D + 0.02 → 0.92`, anchor ~`x: 78%, y: 46%`) — Active Drag Reduction
5. **Digital F1 Speedometer & RPM Cluster (Docked Bottom-Right — Opaque `#07080C` Panel):**
   - Sits cleanly in the bottom-right corner (`min-width: 320px`) with opaque `#07080C` backing and `1px` border.
   - **15-LED F1 Shift Light Bar:** 5 green (`#00E676`), 5 red (`#E10600`), 5 purple (`#D500F9`) LEDs lighting progressively with RPM (`8,400 → 12,300 RPM`), pulsing gently at peak speed.
   - **Massive Condensed Speed Readout (`Anton`):** Continuously interpolated:
     - `0.00 → 0.20`: `164 → 195 KM/H` (Gear `4` → `5`)
     - `0.20 → D`: `195 → 254 KM/H` (Gear `5` → `6`, `DRS CLOSED` crimson badge, Downforce `2,340 KG`)
     - `D → 1.00`: `254 → 352 KM/H` (Gear `6` → `7` → `8`, `DRS OPEN` snaps to `#FFD300` with 120ms flash, Downforce drops `2,340 → 920 KG`, `Cd` drops `1.04 → 0.61`).
   - **Scroll-Velocity Throttle Gauge:** Thin segmented micro-bar reacting dynamically to live scroll velocity.
   - **Inline SVG Rear-Wing DRS Flap Icon:** Rotates smoothly from `34°` (`D - 0.02`) down to `4°` (`D + 0.15`).
6. **Below-the-Fold Swiss Editorial Finale (After `100%` Scrub):**
   - Separate the pinned dark wind-tunnel stage from the editorial section with a razor-thin **black-and-white checkered motorsport divider band** (`18px` tall, pure CSS repeating gradient).
   - Smoothly transition into a crisp `#F3F3F0` light editorial band (`Unbounded` bold `#E10600` headline: *"NOT JUST SPEED — AERODYNAMICS AT 352 KM/H"* with `2px solid #E10600` underline accents beneath key metrics).
   - Follow with a `#050505` dark 4-column bento grid of F1 aero spec cards with `1px` borders, subtle `rgba(255,255,255,0.05)` curved SVG racing-line contour graphics in the background, and a `[ REPLAY WIND TUNNEL ]` button.

## Verification Checklist (Mandatory Before Finishing)
- Confirm `frames/` has ~235–245 non-empty `.webp` files, `frames/manifest.json` has the exact `drsStartProgress`, and there are zero FFmpeg errors.
- Serve locally on `localhost:4173` and verify zero console/404 errors, smooth forward & reverse scrubbing across the clip seam, invisible bottom-right watermark across 16:9 and 16:10 aspect ratios, accurate blueprint pin alignment, and clean `prefers-reduced-motion` fallback.