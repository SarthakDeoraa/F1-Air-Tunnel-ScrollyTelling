# RB // AERO — Formula 1 Wind-Tunnel Scrollytelling Showcase

A zero-build, Swiss Motorsport-inspired Formula 1 wind-tunnel scrollytelling experience built with plain HTML5, CSS3, ES6 JavaScript, GSAP ScrollTrigger, Lenis, and a preloaded 239-frame WebP `<canvas>` sequence.

## Highlights

- **Silky 120Hz `<canvas>` Frame Scrubbing:** Preloaded 239-frame `1440×810` WebP sequence (`frames/frame_0001.webp` → `frames/frame_0239.webp`) stitched cleanly from `CLIP1.mp4` and `CLIP2.mp4` with the duplicate seam frame removed (`drsStartProgress: 0.5021` in `frames/manifest.json`). Driven by Lenis (`lerp: 0.052`), delta-time-normalized exponential smoothing, and sub-frame temporal cross-blending during motion.
- **Studio-Lit Monumental Typography:** Three-layer overhead-lit display wordmarks (`RB21` → `VORTEX` → `DRS OPEN`) with lowkey Formula 1 livery gradients and smooth scroll-synced crossfades.
- **Resolution-Proof Open CAD Blueprint Callouts:** Rect-locked SVG datum shelves (`[ 1 ] FRONT WING`, `[ 2 ] VENTURI FLOOR`, `[ 3 ] DRS ACTUATOR`) dynamically sized from live measured label widths so typography never crosses a diagonal leader line.
- **Minimal Modern F1 Speedometer & 15-LED Cluster:** Opaque `#07080C` bottom-right HUD with frameless 15-LED shift lights, tabular `Anton` speed readout (`164 → 352 KM/H`), gear & RPM telemetry, `DRS CLOSED → DRS OPEN` snap flash at the exact clip seam, dynamic rear-wing DRS flap SVG (`34° → 04°`) with morphing airflow lines, and a live scroll-velocity throttle bar.
- **Web Audio Wind-Tunnel Synthesizer:** Optional `[ AUDIO: OFF ]` Paul-Kellet pink-noise airflow synthesizer reacting dynamically to scroll progress, velocity, and DRS activation.
- **Below-the-Fold Swiss Editorial & Aero Matrix:** `18px` checkered motorsport divider, `#F3F3F0` editorial band with masked line-by-line headline reveals and count-up stats, and a `#050505` unified 4-column aero spec matrix with scrub-drawn SVG racing-line contours and `[ REPLAY WIND TUNNEL ]`.

## Quick Start (Zero Build Step)

```bash
python3 -m http.server 4173
```

Open `http://localhost:4173` in your browser.

## Deploy to GitHub Pages

All pre-extracted WebP frames (`frames/`) and static assets are committed at the repository root, so GitHub Pages works out of the box:

1. Go to **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch** → **`main`** / **`/ (root)`**.
3. Save and open the generated GitHub Pages URL.

## Frame Extraction Pipeline (Reference)

Frames were generated at `24fps` (`1440w`, Lanczos, `libwebp -q:v 84`) with frame `0` of `CLIP2.mp4` trimmed to eliminate any seam pause:

```bash
mkdir -p frames
ffmpeg -y -i clip1.mp4 -i clip2.mp4 \
  -filter_complex "[0:v]fps=24,scale=1440:-1:flags=lanczos[v0];[1:v]fps=24,select='gte(n,1)',setpts=PTS-STARTPTS,scale=1440:-1:flags=lanczos[v1];[v0][v1]concat=n=2:v=1:a=0[out]" \
  -map "[out]" -c:v libwebp -q:v 84 frames/frame_%04d.webp
```
