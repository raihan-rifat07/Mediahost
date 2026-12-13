/**
 * Vendored from snowdust (https://github.com/neetikapaliwal98/snowdust).
 * Copyright (c) 2026 neetikapaliwal98. MIT License.
 * Local copy — no npm dependency.
 */
/**
 * snowdust — turn any website into a snow globe.
 * Tiny, dependency-free canvas effect. Crystal snowflakes drift down slowly; shake the
 * mouse and the snow swirls up, then settles back down and piles up along the bottom.
 */
import { FLAKE } from './flake';

export interface SnowGlobeOptions {
  /** Number of snowflakes. Default 120. */
  count?: number;
  /** Any CSS colour for the flakes and the snow pile. Default "#fff". */
  color?: string;
  /** [smallest, biggest] flake diameter in CSS pixels. Default [7, 24]. */
  size?: [number, number];
  /** Fall speed multiplier. Default 1. */
  speed?: number;
  /** Sideways wind. Negative blows left, positive blows right. Default 0. */
  wind?: number;
  /** Cursor speed stirs and shakes the snow. Default true. */
  shake?: boolean;
  /** Let snow settle along the bottom edge. Default true. */
  pileUp?: boolean;
  /** Soft glow around every flake. Default true. */
  glow?: boolean;
  /** Use your own picture as the flake (URL or data URI) instead of the built-in crystal. */
  image?: string;
  /** z-index of the canvas. Default 9999. */
  zIndex?: number;
  /** Render inside this element instead of covering the whole page. */
  container?: HTMLElement;
  /** Show still snow (no motion) when the visitor prefers reduced motion. Default true. */
  respectReducedMotion?: boolean;
}

export interface SnowGlobeInstance {
  /** Start (or resume) the snow after `stop()`. */
  start(): void;
  /** Hide the snow and pause the animation. `start()` brings it back. */
  stop(): void;
  /** Change any option while it runs. */
  update(options: SnowGlobeOptions): void;
  /** Shake the globe from code. `strength` goes from 0 to 1. */
  shake(strength?: number): void;
  /** Remove the canvas and every listener for good. */
  destroy(): void;
  /** True while the animation is running. */
  readonly isRunning: boolean;
}

interface Flake {
  x: number; y: number; d: number; z: number;
  k: number; a: number;
  ph: number; sw: number; am: number; vd: number;
  rot: number; sp: number; sb: number; tl: number;
  dx: number; dy: number; fd: number;
}

type Inst = SnowGlobeInstance & { host: HTMLElement };

const DEFAULTS = {
  count: 120,
  color: '#fff',
  size: [7, 24] as [number, number],
  speed: 1,
  wind: 0,
  shake: true,
  pileUp: true,
  glow: true,
  image: '',
  zIndex: 9999,
  respectReducedMotion: true,
};

const TAU = Math.PI * 2;
const CW = 4; // width of one snow-pile column, in px
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

const all = new Set<Inst>();

const NOOP: SnowGlobeInstance = {
  start() {}, stop() {}, update() {}, shake() {}, destroy() {}, isRunning: false,
};

/** A soft round sprite: [0] = small crisp dot (used until the picture loads), [1] = blurry far flake, [2] = glow halo. */
function makeSoft(color: string): HTMLCanvasElement[] {
  const make = (stops: number[][]) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 64);
    const m = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [o, a] of stops) m.addColorStop(o, `rgba(255,255,255,${a})`);
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = m;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  return [
    make([[0, 1], [0.7, 1], [1, 0]]),
    make([[0, 0.5], [0.55, 0.42], [0.85, 0.12], [1, 0]]),
    make([[0, 0.55], [0.35, 0.2], [1, 0]]),
  ];
}

/** Turn the flake picture into a sprite. The built-in mask takes the flake colour; your own image is used as it is. */
function makeFlake(img: HTMLImageElement, color: string, tint: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const s = Math.min(64 / img.width, 64 / img.height);
  g.drawImage(img, (64 - img.width * s) / 2, (64 - img.height * s) / 2, img.width * s, img.height * s);
  if (tint) {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, 64, 64);
  }
  return c;
}

export function snowGlobe(options: SnowGlobeOptions = {}): SnowGlobeInstance {
  if (typeof window === 'undefined' || typeof document === 'undefined') return NOOP;

  const o = { ...DEFAULTS, ...options };
  const host = o.container || document.body;
  for (const g of all) if (g.host === host) g.destroy();

  const cv = document.createElement('canvas');
  const fixed = !o.container;
  const prevPos = host.style.position;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = `position:${fixed ? 'fixed' : 'absolute'};inset:0;width:100%;height:100%;pointer-events:none;z-index:${o.zIndex}`;
  if (!fixed && getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.appendChild(cv);
  const ctx = cv.getContext('2d')!;
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

  let w = 0, h = 0, dpr = 1, cols = 0, maxPile = 0;
  let pile = new Float32Array(0);
  let flakes: Flake[] = [];
  let sprites: HTMLCanvasElement[] = [];
  let raf = 0, last = 0, t = 0, turb = 0;
  let paused = false, reduced = false;
  let px = 0, py = 0, pt = 0, pvx = 0, pvy = 0, rvx = 0, rvy = 0, shk = 0;

  // mode 0: drift in from the top, 1: already in the sky, 2: fade in somewhere in the sky
  const respawn = (f: Flake, mode = 0) => {
    f.x = Math.random() * w;
    f.y = mode ? Math.random() * h * (mode > 1 ? 0.7 : 1) : -f.d - Math.random() * 40;
    f.dx = f.dy = 0;
    f.fd = mode > 1 ? 0 : 1;
  };

  const build = () => {
    sprites = makeSoft(o.color);
    const img = new Image();
    img.onload = () => { sprites[0] = makeFlake(img, o.color, !o.image); if (reduced || paused) draw(); };
    img.src = o.image || FLAKE;
    const [lo, hi] = o.size;
    flakes = Array.from({ length: o.count }, () => {
      const z = Math.pow(Math.random(), 1.4);
      const k = z > 0.94 ? 1 : 0; // a few big, blurry flakes for depth
      const f: Flake = {
        x: 0, y: 0, z, k,
        d: (lo + (hi - lo) * z) * (k ? 1.4 : 1),
        a: k ? 0.2 + Math.random() * 0.1 : 0.6 + 0.4 * z,
        ph: Math.random() * TAU, sw: 0.9 + Math.random() * 0.7, am: 0.6 + Math.random() * 1.4,
        vd: (Math.random() - 0.5) * 1.5,
        rot: Math.random() * TAU, sp: 0, sb: (Math.random() - 0.5) * 0.4, tl: 0.6 + Math.random() * 0.8,
        dx: 0, dy: 0, fd: 1,
      };
      respawn(f, 1);
      return f;
    }).sort((a, b) => a.z - b.z); // far flakes are drawn first
  };

  const resize = () => {
    const nw = cv.clientWidth || window.innerWidth;
    const nh = cv.clientHeight || window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w && h) for (const f of flakes) { f.x *= nw / w; f.y *= nh / h; }
    w = nw; h = nh;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    const old = pile;
    cols = Math.ceil(w / CW) + 1;
    pile = new Float32Array(cols);
    if (old.length) for (let i = 0; i < cols; i++) pile[i] = old[Math.min(old.length - 1, ((i * old.length) / cols) | 0)];
    maxPile = clamp(h * 0.045, 12, 54);
    if (reduced || paused) draw();
  };

  const relax = (c: number) => {
    const s = CW * 0.28;
    for (let n = 0; n < 2; n++) {
      for (let i = Math.max(c - 18, 0); i < Math.min(c + 18, cols - 1); i++) {
        const d = pile[i] - pile[i + 1];
        if (d > s) { const m = (d - s) / 2; pile[i] -= m; pile[i + 1] += m; }
        else if (d < -s) { const m = (-d - s) / 2; pile[i] += m; pile[i + 1] -= m; }
      }
      for (let i = Math.max(c - 18, 1); i < Math.min(c + 18, cols - 1); i++) pile[i] = pile[i] * 0.5 + (pile[i - 1] + pile[i + 1]) * 0.25;
    }
  };

  const land = (f: Flake, c: number) => {
    const a = (f.d * f.d * 0.8) / CW;
    for (let j = -8; j <= 8; j++) {
      const i = c + j;
      if (i >= 0 && i < cols && pile[i] < maxPile) pile[i] += (a * (9 - Math.abs(j))) / 81;
    }
    relax(c);
  };

  const step = (dt: number) => {
    t += dt;
    const dm = Math.exp(-dt * 0.9); // low damping = the swirl settles slowly
    const pd = Math.exp(-dt * 6);
    pvx *= pd; pvy *= pd;
    const ps = Math.hypot(pvx, pvy);
    shk *= Math.exp(-dt * 2);
    const pe = o.shake ? clamp((ps - 1100) / 1800, 0, 1.2) : 0; // only a fast swipe stirs the snow nearby
    if (o.shake) turb = Math.min(1.1, turb + clamp(shk - 0.5, 0, 1.9) * 3 * dt); // a real shake swirls it all
    turb *= Math.exp(-dt * 0.45);
    if (turb < 0.005) turb = 0;
    const R = Math.max(170, Math.min(w, h) * 0.24);

    for (const f of flakes) {
      if (turb) {
        // a swirling, divergence-free flow: flakes circulate in drifting cells instead of piling up
        const k = turb * (0.6 + 0.8 * f.z);
        const a = f.x * 0.006, b = f.y * 0.006, c = f.x * 0.013, e = f.y * 0.013;
        const p = t * 0.9, q = t * 1.6;
        const vx = Math.sin(a + p) * Math.cos(b - p) + 0.6 * Math.sin(c - q) * Math.cos(e + q);
        const vy = -Math.cos(a + p) * Math.sin(b - p) - 0.6 * Math.cos(c - q) * Math.sin(e + q);
        f.dx += (650 * k * vx - f.dx) * 3 * dt;
        const edge = clamp(Math.min(f.y, h - f.y) / 160, 0, 1); // the flow runs level along the glass and the floor
        f.dy += (650 * k * vy * edge - f.dy) * 3 * dt;
      }
      if (pe) {
        const rx = f.x - px, ry = f.y - py, d2 = rx * rx + ry * ry;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) + 0.001, q = 1 - d / R;
          const s = q * q * pe * dt * (0.6 + f.z * 0.8);
          f.dx += s * ((rx / d) * 2200 - (ry / d) * 2600 + pvx * 2.2);
          f.dy += s * ((ry / d) * 2200 + (rx / d) * 2600 + pvy * 2.2 - 500);
        }
      }
      f.dx *= dm; f.dy *= dm;
      if (f.fd < 1) f.fd = Math.min(1, f.fd + dt * 0.8);
      // slow, straight fall from top to bottom: bigger (closer) flakes fall a little faster
      f.x += (f.dx + Math.sin(t * f.sw + f.ph) * f.am + f.vd + o.wind * 30 * (0.5 + f.z)) * dt;
      f.y += (f.dy + (28 + 52 * f.z) * o.speed) * dt;
      f.sp += (f.sb + Math.sin(t * 3 + f.ph) * 4 * turb - f.sp) * dt * 2; // slow turn, a quick tumble while shaken
      f.rot += f.sp * dt;
      if (f.y < 8 && f.dy < 0) { f.y = 8; f.dy *= -0.2; } // the glass of the globe
      if (f.x < -30) f.x = w + 30; else if (f.x > w + 30) f.x = -30;
      const c = clamp((f.x / CW) | 0, 0, cols - 1);
      const floor = o.pileUp ? h - pile[c] - f.d * 0.25 : h + f.d;
      if (f.y >= floor) {
        if (o.pileUp) land(f, c);
        respawn(f, turb > 0.15 ? 2 : 0);
      }
    }

    // a big shake whips some of the pile back up into the air
    if (o.pileUp && turb > 0.3) {
      for (let n = Math.ceil(turb * 4); n > 0; n--) {
        const i = (Math.random() * cols) | 0;
        const f = flakes[(Math.random() * flakes.length) | 0];
        if (pile[i] > 0.4 && f.y > h * 0.55) {
          pile[i] -= 0.6;
          f.x = i * CW; f.y = h - pile[i] - 2;
          f.dx = (Math.random() - 0.5) * 220;
          f.dy = -(120 + Math.random() * 260) * turb;
        }
      }
    }
  };

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (paused) return;
    for (const f of flakes) {
      const al = f.a * f.fd;
      if (f.k) {
        ctx.globalAlpha = al;
        ctx.drawImage(sprites[1], f.x - f.d / 2, f.y - f.d / 2, f.d, f.d);
        continue;
      }
      if (o.glow) {
        ctx.globalAlpha = al * 0.45;
        ctx.drawImage(sprites[2], f.x - f.d, f.y - f.d, f.d * 2, f.d * 2);
      }
      // each flake slowly turns and tips like a real one
      const cs = Math.cos(f.rot), sn = Math.sin(f.rot), sx = 0.88 + 0.12 * Math.cos(t * f.tl + f.ph);
      ctx.setTransform(dpr * cs * sx, dpr * sn * sx, -dpr * sn, dpr * cs, dpr * f.x, dpr * f.y);
      ctx.globalAlpha = al;
      ctx.drawImage(sprites[0], -f.d / 2, -f.d / 2, f.d, f.d);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (o.pileUp && !reduced) {
      let top = 0;
      for (let i = 0; i < cols; i++) if (pile[i] > top) top = pile[i];
      if (top > 0.3) {
        ctx.beginPath();
        ctx.moveTo(0, h + 2);
        for (let i = 0; i < cols; i++) ctx.lineTo(i * CW, h - pile[i]);
        ctx.lineTo(w + CW, h + 2);
        ctx.closePath();
        ctx.fillStyle = ctx.strokeStyle = o.color;
        ctx.globalAlpha = 0.9;
        ctx.fill();
        ctx.globalAlpha = 0.16; // soft glowing rim
        ctx.lineWidth = 7;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000 || 0.016, 0.05);
    last = now;
    step(dt);
    draw();
  };

  const halt = () => { cancelAnimationFrame(raf); raf = 0; };

  const sync = () => {
    halt();
    reduced = o.respectReducedMotion && mq.matches;
    if (reduced || paused) draw();
    else if (!document.hidden) { last = 0; raf = requestAnimationFrame(tick); }
  };

  const onMove = (e: PointerEvent) => {
    const r = fixed ? { left: 0, top: 0 } : cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (pt) {
      const d = Math.max(e.timeStamp - pt, 4) / 1000;
      const vx = (x - px) / d, vy = (y - py) / d;
      // fast back-and-forth movement = a shake
      if ((vx * rvx < 0 && Math.abs(vx) > 800 && Math.abs(rvx) > 500) || (vy * rvy < 0 && Math.abs(vy) > 800 && Math.abs(rvy) > 500)) shk = Math.min(2.4, shk + 0.7);
      rvx = vx; rvy = vy;
      pvx = pvx * 0.5 + vx * 0.5;
      pvy = pvy * 0.5 + vy * 0.5;
    }
    px = x; py = y; pt = e.timeStamp;
  };
  const onLeave = () => { pt = 0; };

  const ro = new ResizeObserver(resize);
  const inst: Inst = {
    host,
    get isRunning() { return !!raf; },
    start() { paused = false; sync(); },
    stop() { paused = true; sync(); },
    update(next) {
      Object.assign(o, next);
      build();
      sync();
    },
    shake(s = 1) { turb = Math.max(turb, clamp(s, 0, 1.1)); },
    destroy() {
      halt();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('visibilitychange', sync);
      mq.removeEventListener?.('change', sync);
      cv.remove();
      host.style.position = prevPos;
      all.delete(inst);
    },
  };

  reduced = o.respectReducedMotion && mq.matches;
  resize();
  build();
  window.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('mouseleave', onLeave);
  document.addEventListener('visibilitychange', sync); // pause while the tab is hidden
  mq.addEventListener?.('change', sync);
  ro.observe(cv);
  all.add(inst);
  sync();
  return inst;
}

/** Hide the snow on every globe on the page. */
export const stop = () => all.forEach((g) => g.stop());
/** Remove every snow globe from the page. */
export const destroy = () => [...all].forEach((g) => g.destroy());
