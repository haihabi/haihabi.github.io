/**
 * The quantized sine wave in the navbar.
 *
 * A travelling sine carrying a constant shimmer of noise, drawn as a staircase
 * so the amplitude quantization is the visible thing. Scroll position sets the
 * resolution and nothing else: the top of the page is 5 bits (32 levels, which
 * at this size reads as a smooth curve) and the bottom is 1 bit -- a square
 * wave. The bit depth falls in whole steps, one band of scroll per bit, so the
 * coarsening is something you notice rather than something that creeps.
 *
 * The x sampling is fixed, exactly as in the Estimation Theory figure on the
 * about page: only the amplitude resolution changes, never the sample rate.
 */

const canvas = document.querySelector(".navbar-wave");

if (canvas && canvas.getContext) {
  const ctx = canvas.getContext("2d");

  const TOP_BITS = 5; // at the top of the page
  const BOTTOM_BITS = 1; // at the bottom
  const STEP_PX = 2.4; // x distance between samples
  const WAVELENGTH = 96; // px per period
  const INSET = 2; // keeps the peaks clear of the canvas's top and bottom edges
  const SPEED = 0.16; // periods per second
  const NOISE = 0.2; // noise amplitude, as a fraction of the carrier
  const NOISE_HZ = 9; // how often new noise targets are drawn
  const NOISE_EASE = 0.35; // how fast the shimmer moves toward them
  const FPS = 30;

  let width = 0;
  let height = 0;
  let samples = 0;
  let noise = [];
  let targets = [];
  let color = "#b509ac";
  let lastRoll = 0;
  let lastDraw = 0;

  const readColor = () => {
    const value = getComputedStyle(document.documentElement).getPropertyValue("--global-theme-color").trim();
    if (value) color = value;
  };

  /**
   * Match the backing store to the CSS box. Returns false while hidden.
   *
   * Only touches `canvas.width` when the size really changed: assigning it
   * reallocates the bitmap and resets the whole 2d context, which at this
   * width is far too much to do on every frame.
   */
  const measure = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;

    width = rect.width;
    height = rect.height;

    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const next = Math.floor(width / STEP_PX) + 1;
    if (next !== samples) {
      samples = next;
      noise = new Array(samples).fill(0);
      targets = new Array(samples).fill(0).map(() => Math.random() * 2 - 1);
    }
    return true;
  };

  const progress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max < 1) return 0;
    return Math.min(1, Math.max(0, window.scrollY / max));
  };

  /** Whole-bit steps: the scroll range is split into one band per bit depth. */
  const bitsAt = (p) => {
    const bands = TOP_BITS - BOTTOM_BITS + 1;
    return TOP_BITS - Math.min(bands - 1, Math.floor(p * bands));
  };

  const render = (now, shimmer) => {
    if (!measure()) return;

    if (shimmer) {
      if (now - lastRoll > 1000 / NOISE_HZ) {
        for (let i = 0; i < samples; i++) targets[i] = Math.random() * 2 - 1;
        lastRoll = now;
      }
      for (let i = 0; i < samples; i++) noise[i] += (targets[i] - noise[i]) * NOISE_EASE;
    }

    const levels = Math.pow(2, bitsAt(progress()));
    const phase = shimmer ? (now / 1000) * SPEED : 0;
    const mid = height / 2;
    const amp = Math.max(2, mid - INSET);

    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();

    let prevY = null;
    for (let i = 0; i < samples; i++) {
      const x = i * STEP_PX;
      const raw = Math.sin(2 * Math.PI * (x / WAVELENGTH + phase)) + noise[i] * NOISE;
      const clamped = Math.min(1, Math.max(-1, raw));
      // `levels` reconstruction points with the outermost two at full scale, so
      // a coarser setting flattens the wave without also shrinking it -- at one
      // bit the two points are the top and the bottom, giving a square wave.
      const n = levels - 1;
      const q = (Math.round(((clamped + 1) / 2) * n) / n) * 2 - 1;
      const y = mid - q * amp;

      if (prevY === null) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, prevY); // the step's flat run
        ctx.lineTo(x, y); // and the jump to the next level
      }
      prevY = y;
    }
    if (prevY !== null) ctx.lineTo(width, prevY);

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
  };

  readColor();

  const stillOnly = window.matchMedia("(prefers-reduced-motion: reduce)");

  let frameId = null;
  const frame = (now) => {
    frameId = window.requestAnimationFrame(frame);
    if (document.hidden || now - lastDraw < 1000 / FPS) return;
    lastDraw = now;
    render(now, true);
  };

  const start = () => {
    if (stillOnly.matches) {
      // No travel and no shimmer: the wave still re-quantizes as the page
      // scrolls, but it only redraws when something actually changed.
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
        frameId = null;
      }
      render(0, false);
    } else if (frameId === null) {
      frameId = window.requestAnimationFrame(frame);
    }
  };

  const redrawIfStill = () => {
    if (stillOnly.matches) render(0, false);
  };

  window.addEventListener("scroll", redrawIfStill, { passive: true });
  window.addEventListener("resize", () => {
    samples = 0; // force the sample buffers to be rebuilt at the new width
    redrawIfStill();
  });
  stillOnly.addEventListener("change", start);

  // The theme toggle swaps --global-theme-color on the root element.
  new MutationObserver(() => {
    readColor();
    redrawIfStill();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  start();
}
