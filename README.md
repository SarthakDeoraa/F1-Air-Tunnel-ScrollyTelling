# RB // AERO — F1 Wind-Tunnel Scrollytelling

A zero-build Formula 1 aerodynamic scrollytelling showcase built with plain **HTML5**, **CSS3**, **ES6 JavaScript**, **GSAP ScrollTrigger**, and **Lenis**.

---

## How It Was Built

### 1. Seamless Video-to-WebP Frame Pipeline
- Two 5-second `1920×1080` wind-tunnel clips (baseline → vortex smoke, and DRS flap open → laminar airflow) were stitched at `24fps` using FFmpeg, trimming the duplicate seam frame (`frame 0` of clip 2) and exporting **239 WebP frames** (`1440×810`, Lanczos, `libwebp -q:v 84`) into `frames/`.
- A generated `frames/manifest.json` stores the exact seam ratio (`drsStartProgress: 0.5021`) so every UI transition stays frame-locked to the real DRS opening.

### 2. 120Hz `<canvas>` Scrubbing & Temporal Smoothing
- All 239 WebP frames preload into an `Image[]` buffer behind a telemetry calibration preloader (rendering Frame 0 immediately).
- **Lenis** (`lerp: 0.052`) syncs with **GSAP ScrollTrigger** across a `650vh` pinned stage.
- A delta-time-normalized exponential smoother (`1 - Math.exp(-6.4 * dt)`) drives both the `<canvas>` and HUD in lockstep, compositing subtle sub-frame blends during active motion to eliminate 24fps stepping on 120Hz displays and settling to exact integer frames with zero idle redraws.
- Each frame draw runs aspect-preserving `contain` math (`DPR <= 2`) followed by a radial corner mask and bottom-edge fade to melt the studio floor seamlessly into `#000000`.

### 3. Synced Motorsport HUD & Dynamic CAD Callouts
- **Monumental Background Type:** Three studio-lit gradient layers (`RB21` → `VORTEX` → `DRS OPEN`) crossfade with subtle horizontal parallax above the car contour.
- **Rect-Locked SVG Callouts:** An overlay mirrors the exact rendered `16:9` canvas rectangle; JS measures live label widths on resize and font load to dynamically route SVG datum shelves (`[ 1 ] FRONT WING`, `[ 2 ] VENTURI FLOOR`, `[ 3 ] DRS ACTUATOR`) with zero line overlap.
- **Digital Speedometer & Audio Synth:** Opaque `#07080C` bottom-right cluster with a 15-LED shift bar, tabular `164 → 352 KM/H` speed & gear/RPM telemetry, `DRS CLOSED → DRS OPEN` snap at `0.5021`, an inline SVG rear-wing flap (`34° → 04°`) with morphing airflow lines, a scroll-velocity throttle gauge, and a lazy Web Audio API pink-noise wind-tunnel synthesizer.

### 4. Swiss Editorial Finale
- Unpins across a scroll-scrubbed `18px` checkered divider into a `#F3F3F0` editorial band (masked headline reveals, sweeping `2px solid #E10600` stat rules, live count-ups) and a `#050505` unified 4-column aero spec matrix backed by scrub-drawn SVG racing-line contours.

---

## Run Locally

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173`. Ready for instant **GitHub Pages** hosting from `main / (root)` with zero build step.
