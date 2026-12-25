/* ==========================================================================
   RB // AERO — Silky 120Hz Wind-Tunnel Scrollytelling Engine
   Delta-time normalized exponential smoothing · Sub-frame temporal blend
   Unified Canvas + HUD physics · Choreographed Swiss editorial animations
   ========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // DOM References
  const dom = {
    body: document.body,
    preloader: document.getElementById('preloader'),
    preloaderPercent: document.getElementById('preloader-percent'),
    preloaderBar: document.getElementById('preloader-bar'),
    preloaderCount: document.getElementById('preloader-count'),
    preloaderStatus: document.getElementById('preloader-status'),

    scrollStage: document.getElementById('scroll-stage'),
    canvas: document.getElementById('tunnel-canvas'),
    calloutLayer: document.getElementById('callout-layer'),

    wordmarkKicker: document.getElementById('wordmark-kicker'),
    wmRb21: document.getElementById('wm-rb21'),
    wmVortex: document.getElementById('wm-vortex'),
    wmDrs: document.getElementById('wm-drs'),

    audioToggle: document.getElementById('audio-toggle'),
    audioLabel: document.getElementById('audio-label'),

    phaseTag: document.getElementById('phase-tag'),
    progressPercent: document.getElementById('progress-percent'),
    hatchMeter: document.getElementById('hatch-meter'),

    scrollCue: document.getElementById('scroll-cue'),
    frameIndex: document.getElementById('hud-frame-index'),
    frameTotal: document.getElementById('hud-frame-total'),
    drsSeam: document.getElementById('hud-drs-seam'),
    rmButtons: Array.from(document.querySelectorAll('.rm-btn')),

    shiftLeds: document.getElementById('shift-leds'),
    rpm: document.getElementById('telemetry-rpm'),
    speed: document.getElementById('telemetry-speed'),
    gear: document.getElementById('telemetry-gear'),
    drsBadge: document.getElementById('drs-badge'),
    drsText: document.getElementById('drs-text'),
    downforce: document.getElementById('telemetry-downforce'),
    cd: document.getElementById('telemetry-cd'),
    drsFlapGroup: document.getElementById('drs-flap-group'),
    drsFlapBlade: document.getElementById('drs-flap-blade'),
    wingFlow1: document.getElementById('wing-flow-1'),
    wingFlow2: document.getElementById('wing-flow-2'),
    wingAngle: document.getElementById('wing-angle-readout'),
    throttleBars: document.getElementById('throttle-bars'),
    throttlePct: document.getElementById('throttle-pct'),

    checkeredDivider: document.getElementById('checkered-divider'),
    replayBtn: document.getElementById('replay-btn'),
  };

  const ctx = dom.canvas.getContext('2d', { alpha: false });

  // Application State
  const state = {
    manifest: {
      frameCount: 239,
      clip1Frames: 120,
      fps: 24,
      drsStartProgress: 0.5021,
    },
    frames: [],
    ready: false,

    // Canvas contain rectangle (updated on resize)
    drawRect: { x: 0, y: 0, w: 1440, h: 810 },
    dpr: Math.min(window.devicePixelRatio || 1, 2),

    // Unified physics-smoothed scrub state
    rawProgress: 0,
    progress: 0,
    targetFrame: 0,
    currentFrame: 0,
    lastRenderedKey: -1,
    lastRenderedFrame: 0,
    lastHudProgress: -1,
    forceRedraw: false,
    forceHudUpdate: true,
    lastTickTime: performance.now(),

    // Velocity & throttle gauge
    scrollVelocity: 0,
    throttleLevel: 0,

    // Cached previous UI states
    wasDrsOpen: false,
    lastKicker: '',
    lastPhase: '',
    lastLedCount: -1,
    lastHatchCount: -1,
    lastHatchDrs: null,
    lastThrottleCount: -1,

    // Lenis instance
    lenis: null,
  };

  // Callout Pin Descriptors
  const pins = [
    {
      id: 1,
      svgGroup: document.getElementById('svg-pin-1'),
      line: document.getElementById('line-pin-1'),
      reticle: document.querySelector('#svg-pin-1 .callout-reticle'),
      card: document.getElementById('card-pin-1'),
      lineLength: 100,
      start: 0.08,
      end: 0.32,
    },
    {
      id: 2,
      svgGroup: document.getElementById('svg-pin-2'),
      line: document.getElementById('line-pin-2'),
      reticle: document.querySelector('#svg-pin-2 .callout-reticle'),
      card: document.getElementById('card-pin-2'),
      lineLength: 100,
      start: 0.32,
      end: 0.5021,
    },
    {
      id: 3,
      svgGroup: document.getElementById('svg-pin-3'),
      line: document.getElementById('line-pin-3'),
      reticle: document.querySelector('#svg-pin-3 .callout-reticle'),
      card: document.getElementById('card-pin-3'),
      lineLength: 100,
      start: 0.5221,
      end: 0.92,
    },
  ];

  // Utility Math
  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  const smoothstep = (edge0, edge1, x) => {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mapRange = (val, inMin, inMax, outMin, outMax) => {
    if (inMax === inMin) return outMin;
    return lerp(outMin, outMax, (val - inMin) / (inMax - inMin));
  };
  const padNum = (n, len) => String(Math.round(n)).padStart(len, '0');
  const formatComma = (n) => Math.round(n).toLocaleString('en-US');

  /* ========================================================================
     1. Build Static Micro-DOM Elements (Hatch Bars, 15 LEDs, 16 Throttle Bars)
     ======================================================================== */
  const hatchBars = [];
  const shiftLedEls = [];
  const throttleCellEls = [];

  function initStaticWidgets() {
    // 20 slanted diagonal hatch bars (////////////////)
    const svgNS = 'http://www.w3.org/2000/svg';
    const barCount = 20;
    const barWidth = 5.4;
    const gap = 3.4;
    const skewX = 5.0;
    for (let i = 0; i < barCount; i++) {
      const x = 4 + i * (barWidth + gap);
      const poly = document.createElementNS(svgNS, 'polygon');
      poly.setAttribute(
        'points',
        `${x + skewX},1 ${x + skewX + barWidth},1 ${x + barWidth},15 ${x},15`
      );
      poly.setAttribute('class', 'hatch-bar');
      dom.hatchMeter.appendChild(poly);
      hatchBars.push(poly);
    }

    // 15-LED Shift Light Bar: 5 green, 5 red, 5 purple
    for (let i = 0; i < 15; i++) {
      const led = document.createElement('span');
      const band = i < 5 ? 'led-green' : i < 10 ? 'led-red' : 'led-purple';
      led.className = `shift-led ${band}`;
      dom.shiftLeds.appendChild(led);
      shiftLedEls.push(led);
    }

    // 16-segment Scroll-Velocity Throttle Gauge
    for (let i = 0; i < 16; i++) {
      const cell = document.createElement('span');
      cell.className = 'throttle-cell';
      dom.throttleBars.appendChild(cell);
      throttleCellEls.push(cell);
    }

    // Layout callout SVG datum shelves from live measured card widths
    layoutCalloutLines();
  }

  /* ========================================================================
     1b. Resolution-Proof Dynamic Callout Datum & Leader Routing
     ======================================================================== */
  function layoutCalloutLines() {
    const drawW = state.drawRect.w || window.innerWidth || 1440;
    const pxToSvgX = 1000 / drawW;

    pins.forEach((pin) => {
      const cardW = pin.card.getBoundingClientRect().width;
      if (!cardW) return;
      const wSvg = cardW * pxToSvgX;
      const pad = 6;

      if (pin.id === 1) {
        // Label at left: 22.0% (x=220), knee at 216, diagonal rises UP-LEFT to target (190, 354.4)
        const shelfEnd = Math.min(220 + wSvg + pad, 980);
        pin.line.setAttribute('points', `${shelfEnd.toFixed(1)},466 216,466 190,416 190,354.4`);
      } else if (pin.id === 2) {
        // Label right-aligned at right: 54.4% (right edge x=456), knee at 462, diagonal rises UP-RIGHT to (490, 371.25)
        const shelfStart = Math.max(456 - wSvg - pad, 16);
        pin.line.setAttribute('points', `${shelfStart.toFixed(1)},466 462,466 490,418 490,371.25`);
      } else if (pin.id === 3) {
        // Label at left: 80.5% (x=805) in clear void right of DRS OPEN, knee at 799, diagonal drops DOWN-LEFT to (785, 258.75)
        const shelfEnd = Math.min(805 + wSvg + pad, 988);
        pin.line.setAttribute('points', `${shelfEnd.toFixed(1)},137.25 799,137.25 785,170 785,258.75`);
      }

      const len = pin.line.getTotalLength();
      pin.lineLength = len;
      pin.line.style.strokeDasharray = `${len}`;
    });

    if (state.ready) {
      updateBlueprintPins(state.progress);
    } else {
      pins.forEach((pin) => {
        pin.line.style.strokeDashoffset = `${pin.lineLength}`;
      });
    }
  }

  /* ========================================================================
     2. Canvas Sizing, Contain Math, Temporal Blending & Watermark Masking
     ======================================================================== */
  function resizeCanvas() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    dom.canvas.width = Math.round(vw * state.dpr);
    dom.canvas.height = Math.round(vh * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const imgRef = state.frames[0];
    const imgAspect =
      imgRef && imgRef.naturalWidth && imgRef.naturalHeight
        ? imgRef.naturalWidth / imgRef.naturalHeight
        : 16 / 9;
    const vpAspect = vw / vh;

    let drawW;
    let drawH;
    if (vpAspect > imgAspect) {
      drawH = vh;
      drawW = vh * imgAspect;
    } else {
      drawW = vw;
      drawH = vw / imgAspect;
    }
    const drawX = (vw - drawW) * 0.5;
    const drawY = (vh - drawH) * 0.5;

    state.drawRect = { x: drawX, y: drawY, w: drawW, h: drawH };

    // Lock blueprint callout overlay identically to the rendered 16:9 image rect
    dom.calloutLayer.style.left = `${drawX}px`;
    dom.calloutLayer.style.top = `${drawY}px`;
    dom.calloutLayer.style.width = `${drawW}px`;
    dom.calloutLayer.style.height = `${drawH}px`;

    layoutCalloutLines();

    state.forceRedraw = true;
    if (state.frames[Math.max(0, state.lastRenderedFrame)]) {
      renderFrame(state.lastRenderedFrame);
    }
  }

  function renderFrame(frameFloat) {
    const maxIdx = state.manifest.frameCount - 1;
    const clamped = clamp(frameFloat, 0, maxIdx);
    const lowIdx = Math.floor(clamped);
    const highIdx = Math.min(Math.ceil(clamped), maxIdx);
    const frac = clamped - lowIdx;

    const imgLow = state.frames[lowIdx];
    if (!imgLow || !imgLow.complete || !imgLow.naturalWidth) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const { x: drawX, y: drawY, w: drawW, h: drawH } = state.drawRect;

    // Pure #000000 backdrop
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, vw, vh);

    // Base frame
    ctx.drawImage(imgLow, drawX, drawY, drawW, drawH);

    // Subtle sub-frame temporal cross-blend during motion to eliminate 24fps stepping on 120Hz screens
    if (frac > 0.02 && highIdx !== lowIdx) {
      const imgHigh = state.frames[highIdx];
      if (imgHigh && imgHigh.complete && imgHigh.naturalWidth) {
        ctx.globalAlpha = frac;
        ctx.drawImage(imgHigh, drawX, drawY, drawW, drawH);
        ctx.globalAlpha = 1;
      }
    }

    // 1. Aspect-ratio-proof radial watermark mask over empty bottom-right floor margin
    const maskX = drawX + drawW * 0.89;
    const maskY = drawY + drawH * 0.84;
    const maskR = drawW * 0.08;
    const radialMask = ctx.createRadialGradient(maskX, maskY, 0, maskX, maskY, maskR);
    radialMask.addColorStop(0, 'rgba(0, 0, 0, 1)');
    radialMask.addColorStop(0.55, 'rgba(0, 0, 0, 0.92)');
    radialMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = radialMask;
    ctx.beginPath();
    ctx.arc(maskX, maskY, maskR, 0, Math.PI * 2);
    ctx.fill();

    // 2. Soft bottom-edge linear fade (drawH * 0.06) melting studio floor into #000000
    const fadeH = drawH * 0.06;
    const floorFade = ctx.createLinearGradient(0, drawY + drawH - fadeH, 0, drawY + drawH + 1);
    floorFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    floorFade.addColorStop(1, '#000000');
    ctx.fillStyle = floorFade;
    ctx.fillRect(drawX - 1, drawY + drawH - fadeH, drawW + 2, fadeH + 2);
  }

  /* ========================================================================
     3. Web Audio API Wind-Tunnel Pink-Noise Airflow Synthesizer
     ======================================================================== */
  const audioSynth = {
    ctx: null,
    active: false,
    masterGain: null,
    bandFilter: null,
    lowFilter: null,
    laminarGain: null,
    laminarFilter: null,

    init() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();

      const sampleRate = this.ctx.sampleRate;
      const bufferSize = sampleRate * 4;
      const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
      const out = buffer.getChannelData(0);

      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      }

      const fadeSamples = Math.floor(sampleRate * 0.2);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        out[i] = out[i] * t + out[bufferSize - fadeSamples + i] * (1 - t);
      }

      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      this.bandFilter = this.ctx.createBiquadFilter();
      this.bandFilter.type = 'bandpass';
      this.bandFilter.frequency.value = 260;
      this.bandFilter.Q.value = 1.4;

      this.lowFilter = this.ctx.createBiquadFilter();
      this.lowFilter.type = 'lowpass';
      this.lowFilter.frequency.value = 180;

      const lowGain = this.ctx.createGain();
      lowGain.gain.value = 0.55;

      this.laminarFilter = this.ctx.createBiquadFilter();
      this.laminarFilter.type = 'highpass';
      this.laminarFilter.frequency.value = 1450;

      this.laminarGain = this.ctx.createGain();
      this.laminarGain.gain.value = 0.02;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;

      source.connect(this.bandFilter);
      this.bandFilter.connect(this.masterGain);

      source.connect(this.lowFilter);
      this.lowFilter.connect(lowGain);
      lowGain.connect(this.masterGain);

      source.connect(this.laminarFilter);
      this.laminarFilter.connect(this.laminarGain);
      this.laminarGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
      source.start();
      return true;
    },

    toggle() {
      if (!this.ctx && !this.init()) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.active = !this.active;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.active ? 0.24 : 0.0001, now, 0.09);

      dom.audioToggle.classList.toggle('is-active', this.active);
      dom.audioToggle.setAttribute('aria-pressed', String(this.active));
      dom.audioLabel.textContent = this.active ? '[ AUDIO: ON ]' : '[ AUDIO: OFF ]';
      if (this.active) this.update(state.progress, state.throttleLevel);
    },

    update(p, velocityNorm) {
      if (!this.active || !this.ctx) return;
      const D = state.manifest.drsStartProgress;
      const isDrs = p >= D;
      const now = this.ctx.currentTime;

      const baseFreq = isDrs
        ? mapRange(p, D, 1, 780, 1850)
        : mapRange(p, 0, D, 220, 680);
      const freq = baseFreq + velocityNorm * 240;
      const gain = clamp(0.14 + p * 0.16 + velocityNorm * 0.09, 0.1, 0.42);
      const laminar = isDrs ? mapRange(p, D, 1, 0.14, 0.36) : 0.02;

      this.bandFilter.frequency.setTargetAtTime(freq, now, 0.06);
      this.bandFilter.Q.setTargetAtTime(isDrs ? 2.1 : 1.3, now, 0.08);
      this.laminarGain.gain.setTargetAtTime(laminar, now, 0.07);
      this.masterGain.gain.setTargetAtTime(gain, now, 0.08);
    },
  };

  /* ========================================================================
     4. Unified HUD, Studio-Lit Wordmark Crossfade, Telemetry & Blueprint Pins
     ======================================================================== */
  function updateWordmarks(p, D) {
    // Smooth 3-layer studio-lit crossfade + gentle horizontal parallax
    const rbOp = 1 - smoothstep(0.22, 0.30, p);
    const vxIn = smoothstep(0.22, 0.30, p);
    const vxOut = 1 - smoothstep(D - 0.035, D + 0.02, p);
    const vxOp = vxIn * vxOut;
    const drsOp = smoothstep(D - 0.025, D + 0.03, p);

    const rbX = mapRange(p, 0, 0.30, 3.2, -2.6);
    const vxX = mapRange(p, 0.22, D + 0.02, 3.6, -2.8);
    const drsX = mapRange(p, D - 0.025, 1, 3.4, -3.4);

    dom.wmRb21.style.opacity = rbOp.toFixed(3);
    dom.wmRb21.style.transform = `translate3d(${rbX.toFixed(2)}vw, ${((1 - rbOp) * -10).toFixed(1)}px, 0)`;

    dom.wmVortex.style.opacity = vxOp.toFixed(3);
    dom.wmVortex.style.transform = `translate3d(${vxX.toFixed(2)}vw, ${((1 - vxOp) * 10).toFixed(1)}px, 0)`;

    dom.wmDrs.style.opacity = drsOp.toFixed(3);
    dom.wmDrs.style.transform = `translate3d(${drsX.toFixed(2)}vw, ${((1 - drsOp) * 10).toFixed(1)}px, 0)`;

    const kicker =
      p < 0.26
        ? 'STAGE 01 · AERODYNAMIC BASELINE'
        : p < D
          ? 'STAGE 02 · VORTEX CONDITIONING'
          : 'STAGE 03 · LAMINAR DRS SURGE';
    if (kicker !== state.lastKicker) {
      dom.wordmarkKicker.textContent = kicker;
      dom.wordmarkKicker.classList.toggle('is-red', p < 0.26);
      dom.wordmarkKicker.classList.toggle('is-cyan', p >= 0.26 && p < D);
      dom.wordmarkKicker.classList.toggle('is-yellow', p >= D);
      state.lastKicker = kicker;
    }
  }

  function updateTelemetryAndHUD(p) {
    const D = state.manifest.drsStartProgress;
    const isDrsOpen = p >= D;

    // Frame index counter
    const displayFrame = clamp(Math.round(p * (state.manifest.frameCount - 1)) + 1, 1, state.manifest.frameCount);
    dom.frameIndex.textContent = padNum(displayFrame, 3);

    // 1. Studio-Lit 3-Layer Monumental Background Typography
    updateWordmarks(p, D);

    // 2. Top-Right 20-Bar Slanted Hatch Meter
    const pct = Math.round(p * 100);
    dom.progressPercent.textContent = `${padNum(pct, 2)}%`;

    const phaseLabel =
      p < 0.20 ? '01 // BASELINE' : p < D ? '02 // VORTEX LOCK' : '03 // DRS ACTIVE';
    if (phaseLabel !== state.lastPhase) {
      dom.phaseTag.textContent = phaseLabel;
      dom.phaseTag.classList.toggle('is-drs', isDrsOpen);
      state.lastPhase = phaseLabel;
    }

    const filledCount = Math.round(p * hatchBars.length);
    if (filledCount !== state.lastHatchCount || isDrsOpen !== state.lastHatchDrs) {
      const fillClass = isDrsOpen ? 'is-filled-yellow' : 'is-filled-red';
      for (let i = 0; i < hatchBars.length; i++) {
        hatchBars[i].setAttribute('class', i < filledCount ? `hatch-bar ${fillClass}` : 'hatch-bar');
      }
      state.lastHatchCount = filledCount;
      state.lastHatchDrs = isDrsOpen;
    }

    // 3. Bottom-Left Scroll Cue Fade (0.00 -> 0.08)
    const cueOpacity = clamp(1 - p / 0.08, 0, 1);
    dom.scrollCue.style.opacity = cueOpacity.toFixed(3);
    dom.scrollCue.style.transform = `translate3d(0, ${((1 - cueOpacity) * 8).toFixed(1)}px, 0)`;

    // 4. Interpolated Telemetry: Speed, Gear, RPM, Downforce, Cd
    let speed;
    let gear;
    let rpm;
    let downforce;
    let cd;

    if (p <= 0.20) {
      const t = p / 0.20;
      speed = lerp(164, 195, t);
      gear = t < 0.55 ? 4 : 5;
      rpm = lerp(8400, 9600, t);
      downforce = lerp(1480, 1920, t);
      cd = lerp(0.96, 1.01, t);
    } else if (p < D) {
      const t = (p - 0.20) / (D - 0.20);
      speed = lerp(195, 254, t);
      gear = t < 0.48 ? 5 : 6;
      rpm = lerp(9600, 10850, t);
      downforce = lerp(1920, 2340, t);
      cd = lerp(1.01, 1.04, t);
    } else {
      const t = (p - D) / (1 - D);
      speed = lerp(254, 352, t);
      gear = t < 0.28 ? 6 : t < 0.66 ? 7 : 8;
      rpm = lerp(10850, 12300, t);
      downforce = lerp(2340, 920, t);
      cd = lerp(1.04, 0.61, t);
    }

    dom.speed.textContent = String(Math.round(speed));
    dom.gear.textContent = String(gear);
    dom.rpm.textContent = padNum(Math.round(rpm), 5).replace(/^(\d{2})(\d{3})$/, '$1,$2');
    dom.downforce.textContent = formatComma(downforce);
    dom.cd.textContent = cd.toFixed(2);

    // 5. Frameless 15-LED Shift Light Strip
    const litLeds = clamp(Math.round(mapRange(rpm, 8400, 12300, 2, 15)), 1, 15);
    if (litLeds !== state.lastLedCount) {
      for (let i = 0; i < shiftLedEls.length; i++) {
        shiftLedEls[i].classList.toggle('is-lit', i < litLeds);
      }
      state.lastLedCount = litLeds;
    }
    dom.shiftLeds.classList.toggle('is-peak-pulse', p >= 0.92);

    // 6. DRS Strip Snap + 120ms Flash on Crossing Seam
    if (isDrsOpen !== state.wasDrsOpen) {
      dom.drsBadge.classList.toggle('is-open', isDrsOpen);
      dom.drsBadge.classList.toggle('is-closed', !isDrsOpen);
      dom.drsText.textContent = isDrsOpen ? 'DRS OPEN' : 'DRS CLOSED';

      if (isDrsOpen && !prefersReducedMotion) {
        dom.drsBadge.classList.remove('is-flashing');
        void dom.drsBadge.offsetWidth;
        dom.drsBadge.classList.add('is-flashing');
      }
      state.wasDrsOpen = isDrsOpen;
    }

    // 7. Inline SVG Rear-Wing DRS Flap Rotation (34° -> 4°) + Dynamic Airflow Straightening
    const flapT = clamp((p - (D - 0.02)) / 0.17, 0, 1);
    const flapAngle = lerp(34, 4, flapT);
    dom.drsFlapGroup.setAttribute('transform', `rotate(${flapAngle.toFixed(2)} 48 15)`);
    dom.drsFlapBlade.setAttribute('stroke', isDrsOpen ? '#FFD300' : '#E10600');
    dom.wingAngle.textContent = `${padNum(flapAngle, 2)}°`;

    // Morph wing wake curves from turbulent curls to flat laminar streamlines as DRS opens
    const curlTop = lerp(8.5, 14, flapT).toFixed(1);
    const endTop = lerp(16.5, 14, flapT).toFixed(1);
    const curlBot = lerp(28.5, 22, flapT).toFixed(1);
    const endBot = lerp(20.5, 22, flapT).toFixed(1);
    dom.wingFlow1.setAttribute('d', `M54 14 Q65 ${curlTop} 77 ${endTop}`);
    dom.wingFlow2.setAttribute('d', `M54 22 Q65 ${curlBot} 77 ${endBot}`);
    const flowStroke = isDrsOpen ? 'rgba(255, 211, 0, 0.65)' : 'rgba(255, 255, 255, 0.28)';
    dom.wingFlow1.setAttribute('stroke', flowStroke);
    dom.wingFlow2.setAttribute('stroke', flowStroke);

    // 8. Rect-Locked Open CAD-Blueprint Callout Pins ([1], [2], [3])
    updateBlueprintPins(p);
  }

  function updateBlueprintPins(p) {
    const fadeWindow = 0.045;

    pins.forEach((pin) => {
      const inWindow = p >= pin.start && p <= pin.end;
      if (!inWindow) {
        pin.svgGroup.style.opacity = '0';
        pin.reticle.style.opacity = '0';
        pin.line.style.strokeDashoffset = `${pin.lineLength}`;
        pin.card.style.opacity = '0';
        pin.card.style.transform = 'translate3d(0, calc(-100% + 5px), 0)';
        return;
      }

      const enterT = smoothstep(pin.start, pin.start + fadeWindow, p);
      const exitT = 1 - smoothstep(pin.end - fadeWindow, pin.end, p);
      const vis = Math.min(enterT, exitT);

      const drawT = smoothstep(pin.start, pin.start + fadeWindow * 1.15, p);
      const lineVis = Math.min(drawT, exitT);
      pin.svgGroup.style.opacity = vis.toFixed(3);
      pin.line.style.strokeDashoffset = (pin.lineLength * (1 - lineVis)).toFixed(2);
      pin.reticle.style.opacity = clamp((lineVis - 0.45) / 0.55, 0, 1).toFixed(3);

      pin.card.style.opacity = vis.toFixed(3);
      pin.card.style.transform = `translate3d(0, calc(-100% + ${((1 - vis) * 5).toFixed(2)}px), 0)`;
    });
  }

  function updateThrottleGauge(dt) {
    const targetThrottle = clamp(Math.abs(state.scrollVelocity) / 42, 0, 1);
    const rate = 1 - Math.exp(-10 * dt);
    state.throttleLevel += (targetThrottle - state.throttleLevel) * rate;
    if (state.throttleLevel < 0.005) state.throttleLevel = 0;

    // Delta-time normalized decay when scroll stops
    state.scrollVelocity *= Math.exp(-7.5 * dt);
    if (Math.abs(state.scrollVelocity) < 0.04) state.scrollVelocity = 0;

    const activeCount = Math.round(state.throttleLevel * throttleCellEls.length);
    if (activeCount !== state.lastThrottleCount) {
      for (let i = 0; i < throttleCellEls.length; i++) {
        const isActive = i < activeCount;
        throttleCellEls[i].classList.toggle('is-active', isActive);
        throttleCellEls[i].classList.toggle('is-high', isActive && i >= 12);
      }
      dom.throttlePct.textContent = `${padNum(state.throttleLevel * 100, 2)}%`;
      state.lastThrottleCount = activeCount;
    }

    audioSynth.update(state.progress, state.throttleLevel);
  }

  /* ========================================================================
     5. Unified 120Hz Delta-Time Smooth Loop (Canvas + HUD Locked in Unison)
     ======================================================================== */
  function startRenderLoop() {
    state.lastTickTime = performance.now();

    function tick(now) {
      const dt = Math.min(Math.max((now - state.lastTickTime) / 1000, 0.001), 0.05);
      state.lastTickTime = now;

      if (state.ready) {
        const diff = state.targetFrame - state.currentFrame;
        const moving = Math.abs(diff) > 0.015;

        if (moving) {
          // Frame-rate-independent exponential smoothing (identical glide on 60Hz & 120Hz)
          const alpha = 1 - Math.exp(-6.4 * dt);
          state.currentFrame += diff * alpha;
        } else if (diff !== 0) {
          // Feather-soft settle onto exact target frame
          state.currentFrame = state.targetFrame;
        }

        // Quarter-frame quantization in motion for liquid 120Hz smoke; exact integer at rest (0 idle redraws)
        const renderKey = moving
          ? Math.round(state.currentFrame * 4) / 4
          : Math.round(state.currentFrame);

        if (renderKey !== state.lastRenderedKey || state.forceRedraw) {
          renderFrame(renderKey);
          state.lastRenderedKey = renderKey;
          state.lastRenderedFrame = Math.round(renderKey);
          state.forceRedraw = false;
        }

        // Drive all HUD telemetry, wordmarks, DRS flap, and pins from exact smoothProgress
        const smoothP = clamp(state.currentFrame / (state.manifest.frameCount - 1), 0, 1);
        state.progress = smoothP;
        if (Math.abs(smoothP - state.lastHudProgress) > 0.0001 || state.forceHudUpdate) {
          updateTelemetryAndHUD(smoothP);
          state.lastHudProgress = smoothP;
          state.forceHudUpdate = false;
        }

        updateThrottleGauge(dt);
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  /* ========================================================================
     6. Lenis + GSAP ScrollTrigger + Below-the-Fold Swiss Choreography
     ======================================================================== */
  function initBelowFoldAnimations() {
    // 1. Checkered motorsport divider subtle horizontal scrub glide
    gsap.to(dom.checkeredDivider, {
      backgroundPositionX: '144px',
      ease: 'none',
      scrollTrigger: {
        trigger: dom.checkeredDivider,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.6,
      },
    });

    // 2. Editorial masked line-by-line headline slide-up
    gsap.from('.editorial-headline .reveal-line', {
      yPercent: 112,
      duration: 0.95,
      stagger: 0.10,
      ease: 'power4.out',
      scrollTrigger: {
        trigger: '.editorial-section',
        start: 'top 78%',
        once: true,
      },
    });

    // 3. Editorial copy calm upward glide
    gsap.from('.js-editorial-copy > *', {
      y: 26,
      opacity: 0,
      duration: 0.85,
      stagger: 0.14,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.editorial-grid',
        start: 'top 76%',
        once: true,
      },
    });

    // 4. Swiss hairline dividers & red stat rules draw-in (scaleX: 0 -> 1)
    document.querySelectorAll('.js-draw-rule').forEach((rule) => {
      gsap.from(rule, {
        scaleX: 0,
        duration: 0.9,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: rule,
          start: 'top 88%',
          once: true,
        },
      });
    });

    // 5. Editorial stat columns staggered entrance
    gsap.from('.editorial-stat', {
      y: 28,
      opacity: 0,
      duration: 0.8,
      stagger: 0.12,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.editorial-metrics-grid',
        start: 'top 84%',
        once: true,
      },
    });

    // 6. Live tabular count-up metrics (editorial & dark aero matrix)
    document.querySelectorAll('.js-count-up').forEach((el) => {
      const fromVal = parseFloat(el.dataset.from || '0');
      const toVal = parseFloat(el.dataset.to || '0');
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const useComma = el.dataset.comma === 'true';
      const proxy = { val: fromVal };

      const formatVal = (v) => {
        if (decimals > 0) return v.toFixed(decimals);
        return useComma ? Math.round(v).toLocaleString('en-US') : String(Math.round(v));
      };

      gsap.to(proxy, {
        val: toVal,
        duration: 1.25,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true,
        },
        onUpdate: () => {
          el.textContent = formatVal(proxy.val);
        },
        onComplete: () => {
          el.textContent = formatVal(toVal);
        },
      });
    });

    // 7. Dark aero matrix heading masked reveal + unified column stagger
    gsap.from('.js-bento-title', {
      yPercent: 112,
      duration: 0.9,
      ease: 'power4.out',
      scrollTrigger: {
        trigger: '.bento-section',
        start: 'top 80%',
        once: true,
      },
    });

    gsap.from('.bento-card', {
      y: 28,
      opacity: 0,
      duration: 0.78,
      stagger: 0.09,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.bento-matrix',
        start: 'top 84%',
        once: true,
      },
    });

    // 8. Scrub-drawn curved SVG racing-line contours in #050505 background
    document.querySelectorAll('.contour-path').forEach((path, idx) => {
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: '.bento-section',
          start: 'top 95%',
          end: 'bottom 75%',
          scrub: 0.9 + idx * 0.08,
        },
      });
    });
  }

  function initScrollOrchestration() {
    gsap.registerPlugin(ScrollTrigger);

    if (prefersReducedMotion) {
      const setStaticProgress = (p) => {
        state.rawProgress = clamp(p, 0, 1);
        state.progress = state.rawProgress;
        state.targetFrame = state.progress * (state.manifest.frameCount - 1);
        state.currentFrame = state.targetFrame;
        const intFrame = Math.round(state.currentFrame);
        renderFrame(intFrame);
        state.lastRenderedKey = intFrame;
        state.lastRenderedFrame = intFrame;
        updateTelemetryAndHUD(state.progress);
        state.lastHudProgress = state.progress;
      };

      dom.rmButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          dom.rmButtons.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          setStaticProgress(parseFloat(btn.dataset.progress || '0'));
        });
      });

      dom.replayBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'auto' });
        dom.rmButtons[0]?.click();
      });

      setStaticProgress(0);
      return;
    }

    // Silky, weighted Lenis physics for effortless gliding and feather-soft stops
    const lenis = new Lenis({
      lerp: 0.052,
      smoothWheel: true,
      wheelMultiplier: 0.82,
      touchMultiplier: 1.3,
      syncTouch: true,
    });
    state.lenis = lenis;

    lenis.on('scroll', (e) => {
      state.scrollVelocity = e.velocity || 0;
      ScrollTrigger.update();
    });

    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);

    // Master Wind-Tunnel Scrub Timeline (feeds targetFrame; unified rAF loop smooths canvas + HUD)
    ScrollTrigger.create({
      trigger: dom.scrollStage,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        state.rawProgress = self.progress;
        state.targetFrame = self.progress * (state.manifest.frameCount - 1);
      },
    });

    initBelowFoldAnimations();

    // Smooth Replay Wind Tunnel Button
    dom.replayBtn.addEventListener('click', () => {
      lenis.scrollTo(0, {
        duration: 2.2,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
    });
  }

  /* ========================================================================
     7. Manifest Fetch & Full WebP Frame Sequence Preloader
     ======================================================================== */
  async function loadManifestAndPreload() {
    try {
      const res = await fetch('frames/manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
      const data = await res.json();
      state.manifest = {
        frameCount: Number(data.frameCount) || 239,
        clip1Frames: Number(data.clip1Frames) || 120,
        fps: Number(data.fps) || 24,
        drsStartProgress: Number(data.drsStartProgress) || 0.5021,
      };
    } catch (err) {
      console.error('Failed to load frames/manifest.json:', err);
    }

    const { frameCount, drsStartProgress } = state.manifest;

    pins[1].end = drsStartProgress;
    pins[2].start = clamp(drsStartProgress + 0.02, 0.05, 0.85);
    dom.frameTotal.textContent = padNum(frameCount, 3);
    dom.drsSeam.textContent = `${(drsStartProgress * 100).toFixed(1)}%`;
    dom.preloaderCount.textContent = `000 / ${padNum(frameCount, 3)}`;

    state.frames = new Array(frameCount);
    let loaded = 0;

    const updatePreloaderUI = () => {
      const pct = Math.round((loaded / frameCount) * 100);
      dom.preloaderPercent.textContent = `${padNum(pct, 2)}%`;
      dom.preloaderBar.style.width = `${pct}%`;
      dom.preloaderCount.textContent = `${padNum(loaded, 3)} / ${padNum(frameCount, 3)}`;
    };

    const loadSingleFrame = (i) =>
      new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        const frameNum = String(i + 1).padStart(4, '0');
        img.onload = () => {
          state.frames[i] = img;
          loaded++;
          if (i === 0) {
            resizeCanvas();
            renderFrame(0);
            state.lastRenderedKey = 0;
            state.lastRenderedFrame = 0;
          }
          updatePreloaderUI();
          resolve();
        };
        img.onerror = () => {
          console.error(`Failed to load frame frames/frame_${frameNum}.webp`);
          loaded++;
          updatePreloaderUI();
          resolve();
        };
        img.src = `frames/frame_${frameNum}.webp`;
      });

    await loadSingleFrame(0);

    const remaining = [];
    for (let i = 1; i < frameCount; i++) {
      remaining.push(loadSingleFrame(i));
    }
    await Promise.all(remaining);

    dom.preloaderStatus.textContent = 'TELEMETRY LOCKED // READY';
    state.ready = true;
    resizeCanvas();
    updateTelemetryAndHUD(0);
    state.lastHudProgress = 0;
    state.forceHudUpdate = false;

    dom.body.classList.remove('is-loading');
    dom.preloader.classList.add('is-done');
    initScrollOrchestration();
    startRenderLoop();
  }

  /* ========================================================================
     8. Event Wiring & Boot
     ======================================================================== */
  dom.audioToggle.addEventListener('click', () => audioSynth.toggle());

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeCanvas();
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });
  });

  // Verification hook
  window.__RB_AERO__ = {
    getState: () => ({
      ready: state.ready,
      progress: state.progress,
      rawProgress: state.rawProgress,
      targetFrame: state.targetFrame,
      currentFrame: state.currentFrame,
      lastRenderedFrame: state.lastRenderedFrame,
      manifest: state.manifest,
      drawRect: state.drawRect,
    }),
    scrollToProgress: (p) => {
      const clamped = clamp(p, 0, 1);
      const maxScroll = dom.scrollStage.offsetHeight - window.innerHeight;
      const targetY = Math.round(clamped * maxScroll);
      if (state.lenis) {
        state.lenis.scrollTo(targetY, { immediate: true });
      } else {
        window.scrollTo(0, targetY);
      }
      state.rawProgress = clamped;
      state.progress = clamped;
      state.targetFrame = clamped * (state.manifest.frameCount - 1);
      state.currentFrame = state.targetFrame;
      const intFrame = Math.round(state.currentFrame);
      renderFrame(intFrame);
      state.lastRenderedKey = intFrame;
      state.lastRenderedFrame = intFrame;
      updateTelemetryAndHUD(clamped);
      state.lastHudProgress = clamped;
      state.forceHudUpdate = false;
    },
  };

  initStaticWidgets();
  resizeCanvas();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => layoutCalloutLines());
  }
  loadManifestAndPreload();
})();
