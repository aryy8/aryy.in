"use client";
import { useEffect, useRef } from "react";
import { pondBus, SAKURA_PALETTES as PALETTES } from "@/lib/life-pond-bus";

// Pixel-art cherry blossom tree standing in the left gutter of /life.
// Petals keep falling from the canopy and the cursor blows them around like wind.
const P = 3;                 // CSS px per art pixel
const COLUMN = 768;          // centred essay column (max-w-3xl)
const MAX_TREE_W = 250;      // CSS px
const MIN_TREE_W = 40;       // art px; below this the gutter is too narrow for a tree
const WIND_R = 18;           // art px radius of cursor influence
const MAX_GUST = 3;          // art px/frame cap on cursor speed used as wind
const MAX_PETAL_V = 1.2;     // art px/frame

// palette indices: 1-4 bark, 5-10 blossom, 11 ground shadow (see lib/life-pond-bus)
const BLOOM_LO = 5, BLOOM_HI = 10, GROUND = 11;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// carry: the breeze is taking this petal over to the koi pond
type Petal = { x: number; y: number; vx: number; vy: number; ph: number; c: number; a: number; wait: number; rest: number; carry: boolean };
type Box = { left: number; right: number; top: number; bottom: number };

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const isBloom = (c: number) => c >= BLOOM_LO && c <= BLOOM_HI;

// Same seed every time so the tree keeps its shape across visits and resizes.
// W is the tree width in art px, ox its left edge.
function buildTree(bw: number, bh: number, W: number, ox: number) {
  const grid = new Uint8Array(bw * bh);
  const rand = mulberry32(20261127);
  const maxX = ox + W + 3;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < bw && y < bh && x < maxX;
  const put = (x: number, y: number, c: number) => {
    x = Math.round(x); y = Math.round(y);
    if (inside(x, y)) grid[y * bw + x] = c;
  };
  const get = (x: number, y: number) => (inside(x, y) ? grid[y * bw + x] : 0);

  const groundY = bh - 2;
  const x0 = ox + W * 0.47;
  const trunkH = W * 0.5, forkY = groundY - trunkH;
  const lean = W * 0.03, amp = W * 0.045;

  // two stems that wind around each other, like the painted reference
  const stemX = (s: number, t: number) => x0 + lean * t + s * amp * (Math.cos(1.6 * Math.PI * t) + 2.2 * t * t - 0.2);
  const stemW = (t: number) => W * 0.07 - t * W * 0.03 + Math.pow(1 - t, 5) * W * 0.09;

  // soft ground shadow
  const gw = W * 0.34;
  for (let x = -gw; x <= gw; x++) {
    put(x0 + x, groundY + 1, GROUND);
    if (Math.abs(x) < gw * 0.65) put(x0 + x, groundY, GROUND);
  }

  // bark span with lit left side, shadowed right side and vertical grain that follows the stem
  const barkSpan = (cx: number, y: number, w: number, front: boolean) => {
    const l = Math.round(cx - w / 2), r = Math.round(cx + w / 2);
    for (let x = l; x <= r; x++) {
      const u = r === l ? 0.5 : (x - l) / (r - l);
      let c = u < 0.3 ? 4 : u < 0.68 ? 3 : 2;
      const n = hash(x - Math.round(cx), Math.floor(y / 3));
      if (n < 0.18) c = Math.max(2, c - 1);
      else if (n > 0.92 && u < 0.6) c = 4;
      if (!front) c = Math.max(1, c - 1);
      if (x === r || (front && x === l && w > 3)) c = 1;
      put(x, y, c);
    }
  };

  for (const s of [1, -1]) {
    for (let y = Math.round(groundY); y >= forkY; y--) {
      const t = (groundY - y) / trunkH;
      barkSpan(stemX(s, t), y, stemW(t), s === -1);
    }
  }

  // roots splaying out over the ground
  for (const s of [-1, 1]) {
    const len = W * 0.13;
    for (let i = 0; i <= len; i++) {
      const x = x0 + s * (W * 0.06 + i);
      const top = Math.round(groundY - Math.max(0, 2.6 - i * 0.42));
      for (let y = top; y <= groundY; y++) put(x, y, y === top ? (s < 0 ? 4 : 3) : y === groundY ? 1 : 2);
    }
  }
  put(x0 + 1, groundY, 1); put(x0 - 1, groundY, 1);

  // limbs: quadratic curves from the stem tops out into the canopy
  const limbPix: number[] = [];
  const limb = (fx: number, fy: number, tx: number, ty: number, w0: number, w1: number) => {
    const qx = fx + (tx - fx) * 0.6 + (rand() - 0.5) * W * 0.05;
    const qy = fy + (ty - fy) * 0.4;
    const steps = Math.ceil(Math.hypot(tx - fx, ty - fy) * 1.6);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
      const x = a * fx + b * qx + c * tx, y = a * fy + b * qy + c * ty;
      const dx = 2 * (1 - t) * (qx - fx) + 2 * t * (tx - qx), dy = 2 * (1 - t) * (qy - fy) + 2 * t * (ty - qy);
      const vertical = Math.abs(dy) > Math.abs(dx);
      const r = Math.max(0, (w0 + (w1 - w0) * t - 1) / 2), ri = Math.round(r);
      for (let o = -ri; o <= ri; o++) {
        const shade = ri === 0 ? 2 : o === ri ? 1 : o < 0 ? 4 : 3;
        const px = Math.round(vertical ? x + o : x), py = Math.round(vertical ? y : y + o);
        put(px, py, shade);
        if (inside(px, py)) limbPix.push(py * bw + px, shade);
      }
    }
    return { x: 0.16 * fx + 0.48 * qx + 0.36 * tx, y: 0.16 * fy + 0.48 * qy + 0.36 * ty };
  };

  const rx = W * 0.5, ry = W * 0.37;
  const cx = x0 + lean + W * 0.01, cy = forkY - ry * 0.72;
  const mains = 6;
  for (let k = 0; k < mains; k++) {
    const f = (k / (mains - 1)) * 2 - 1;
    const ang = -Math.PI / 2 + f * 1.2 + (rand() - 0.5) * 0.2;
    const tx = cx + Math.cos(ang) * rx * 0.8, ty = cy + ry * 0.25 + Math.sin(ang) * ry * 0.85;
    const s = f < 0 ? -1 : 1;
    const mid = limb(stemX(s, 1), forkY + 1, tx, ty, stemW(1) * (Math.abs(f) < 0.3 ? 0.95 : 0.8), 1);
    for (const side of [-1, 1]) {
      const a = ang + side * (0.55 + rand() * 0.3);
      const ex = mid.x + Math.cos(a) * rx * 0.32, ey = mid.y + Math.sin(a) * ry * 0.38;
      if (((ex - cx) / rx) ** 2 + ((ey - cy) / ry) ** 2 > 0.7) continue;
      limb(mid.x, mid.y, ex, ey, 1.6, 1);
    }
  }

  // canopy: a dome of overlapping blossom clumps, each lit from the upper left, lower ones painted over upper ones
  const clumps: { x: number; y: number; r: number; ph: number }[] = [];
  for (let tries = 0; tries < 2000 && clumps.length < 110; tries++) {
    const ex = rand() * 2 - 1, ey = rand() * 2 - 1;
    if (ex * ex + ey * ey > 1) continue;
    const lower = ey > 0.4;
    if (lower && rand() < 0.6) continue;
    const x = cx + ex * rx * 0.84, y = cy + ey * ry * 0.84;
    const r = W * (0.06 + rand() * 0.07) * (lower ? 0.75 : 1);
    if (clumps.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + r) * 0.55)) continue;
    clumps.push({ x, y, r, ph: rand() * Math.PI * 2 });
  }
  clumps.sort((a, b) => a.y - b.y);
  for (const c of clumps) {
    const g = (c.y - (cy - ry)) / (2 * ry);
    const ri = Math.ceil(c.r);
    for (let dy = -ri; dy <= ri; dy++) {
      for (let dx = -ri; dx <= ri; dx++) {
        const nx = dx / c.r, ny = dy / c.r, d = Math.hypot(nx, ny);
        const edge = 0.86 + 0.14 * Math.sin(Math.atan2(ny, nx) * 5 + c.ph);
        if (d > edge) continue;
        const l = -(nx * 0.5 + ny * 0.85);
        let s = 3.3 + l * 2.6 - g * 1.8 + (rand() - 0.5) * 0.5;
        if (d > edge - 0.22 && ny > 0.1) s -= 1.1;
        const px = Math.round(c.x + dx), py = Math.round(c.y + dy);
        const th = BAYER[(py & 3) * 4 + (px & 3)] / 16;
        const q = Math.max(0, Math.min(5, Math.floor(s) + (s - Math.floor(s) > th ? 1 : 0)));
        put(px, py, BLOOM_LO + q);
      }
    }
  }

  // let the main limbs show through the underside of the canopy
  for (let i = 0; i < limbPix.length; i += 2) {
    const idx = limbPix[i], y = (idx / bw) | 0, x = idx % bw;
    const p = (y - (cy + ry * 0.05)) / (ry * 0.55);
    if (p > 0 && isBloom(grid[idx]) && hash(x * 3, y * 7) < p) grid[idx] = limbPix[i + 1];
  }

  // rim light on top edges, dark line under clumps, and a sprinkle of sparkle/shadow specks
  const before = grid.slice();
  const top = Math.max(0, Math.floor(cy - ry - 2)), bottom = Math.min(bh - 1, Math.ceil(cy + ry + 2));
  for (let y = top; y <= bottom; y++) {
    for (let x = 0; x < Math.min(bw, maxX); x++) {
      const i = y * bw + x, c = before[i];
      if (!isBloom(c)) continue;
      const below = y + 1 < bh ? before[i + bw] : 0, above = y > 0 ? before[i - bw] : 0;
      const h = hash(x * 13, y * 17);
      if (below === 0 || below === GROUND) grid[i] = BLOOM_LO;
      else if (above === 0 && y < cy) grid[i] = h < 0.6 ? BLOOM_HI : BLOOM_HI - 1;
      else if (h < 0.035) grid[i] = Math.min(BLOOM_HI, c + 2);
      else if (h > 0.97) grid[i] = Math.max(BLOOM_LO, c - 1);
    }
  }

  const canopy: number[] = [];
  const box: Box = { left: bw, right: 0, top: bh, bottom: 0 };
  for (let i = 0; i < grid.length; i++) {
    if (!isBloom(grid[i])) continue;
    const y = (i / bw) | 0, x = i % bw;
    canopy.push(i);
    box.left = Math.min(box.left, x); box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
  }

  // fallen petals around the base
  for (let i = 0; i < W * 0.55; i++) {
    const x = Math.round(x0 + (rand() + rand() - 1) * W * 0.6), y = groundY + (rand() < 0.55 ? 1 : 0);
    const c = get(x, y);
    if (c === 0 || c === GROUND) put(x, y, BLOOM_LO + 2 + ((rand() * 4) | 0));
  }

  return { grid, canopy, box };
}

export function LifeSakura() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const layer = document.createElement("canvas");
    const lctx = layer.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDark = () => document.documentElement.classList.contains("dark");

    let pal = isDark() ? PALETTES.dark : PALETTES.light;
    let bw = 0, bh = 0, active = false;
    let grid = new Uint8Array(0);
    let canopy: number[] = [];
    let box: Box = { left: 0, right: 0, top: 0, bottom: 0 };
    let petals: Petal[] = [];
    let raf = 0, last = 0, t = 0;
    let mx = -999, my = -999, accX = 0, accY = 0, mvx = 0, mvy = 0;

    const paintLayer = () => {
      layer.width = bw; layer.height = bh;
      if (!bw || !bh) return;
      const img = lctx.createImageData(bw, bh);
      const rgb = pal.map((h) => h ? [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)] : [0, 0, 0]);
      for (let i = 0; i < grid.length; i++) {
        const c = grid[i];
        if (!c) continue;
        img.data[i * 4] = rgb[c][0]; img.data[i * 4 + 1] = rgb[c][1]; img.data[i * 4 + 2] = rgb[c][2]; img.data[i * 4 + 3] = 255;
      }
      lctx.putImageData(img, 0, 0);
    };

    const spawn = (p: Petal, nearX?: number, nearY?: number) => {
      if (!canopy.length) { p.wait = 1e9; return; }
      let idx = canopy[(Math.random() * canopy.length) | 0];
      if (nearX !== undefined && nearY !== undefined) {
        let best = Infinity;
        for (let k = 0; k < 16; k++) {
          const j = canopy[(Math.random() * canopy.length) | 0];
          const d = (j % bw - nearX) ** 2 + (((j / bw) | 0) - nearY) ** 2;
          if (d < best) { best = d; idx = j; }
        }
      }
      p.x = idx % bw + Math.random(); p.y = (idx / bw) | 0;
      p.vx = 0.05 + Math.random() * 0.13; p.vy = 0.03;
      p.ph = Math.random() * Math.PI * 2;
      p.c = BLOOM_HI - 2 + ((Math.random() * 3) | 0);
      p.a = 1; p.wait = 0; p.rest = 0;
      const pond = pondBus.get()?.rect();
      p.carry = !!pond && pond.top < window.innerHeight && pond.bottom > 0 && Math.random() < 0.35;
    };

    const draw = () => {
      if (!bw || !bh) return;
      ctx.clearRect(0, 0, bw, bh);
      ctx.drawImage(layer, 0, 0);
      for (const p of petals) {
        if (p.wait > 0) continue;
        const flip = Math.sin(p.ph * 1.7 + t * 0.07) > 0;
        ctx.globalAlpha = p.a;
        ctx.fillStyle = pal[flip ? p.c : p.c - 1];
        ctx.fillRect(p.x | 0, p.y | 0, flip ? 2 : 1, flip ? 1 : 2);
      }
      ctx.globalAlpha = 1;
    };

    // hand a petal to the pond once it drifts over the painted water
    const landOnPond = (p: Petal) => {
      const pond = pondBus.get();
      const r = pond?.rect();
      if (!pond || !r) return false;
      const cx = p.x * P, cy = p.y * P + (window.innerHeight - bh * P);
      if (cx < r.left + r.width * 0.09 || cx > r.right - r.width * 0.08) return false;
      if (cy < r.top + r.height * 0.09 || cy > r.bottom - r.height * 0.09) return false;
      return pond.catchPetal(cx, cy, p.vx * P * 60, p.vy * P * 60, p.c);
    };

    const update = (f: number) => {
      mvx += (accX - mvx) * 0.5; mvy += (accY - mvy) * 0.5;
      accX = 0; accY = 0;
      const speed = Math.hypot(mvx, mvy);
      // a flick of the mouse is only ever a breeze, never a gust
      const ws = speed > MAX_GUST ? MAX_GUST / speed : 1;
      const wx = mvx * ws, wy = mvy * ws;

      // brushing through the canopy shakes a few petals loose
      if (speed > 2 && mx >= box.left - 4 && mx <= box.right + 4 && my >= box.top - 4 && my <= box.bottom + 4) {
        let n = Math.min(2, Math.ceil(speed / 4));
        for (const p of petals) {
          if (n <= 0) break;
          if (p.wait <= 0) continue;
          spawn(p, mx, my);
          p.vx += wx * 0.1; p.vy += wy * 0.1;
          n--;
        }
      }

      for (const p of petals) {
        if (p.wait > 0) { p.wait -= f; if (p.wait <= 0) spawn(p); continue; }
        if (p.rest > 0) {
          p.rest += f; p.a = Math.max(0, 1 - p.rest / 180);
          if (p.a <= 0) p.wait = Math.random() * 240 + 1;
          continue;
        }
        p.vy += ((p.carry ? 0.02 : 0.37) - p.vy) * 0.03 * f;
        p.vx += ((p.carry ? 0.85 : 0.16) - p.vx) * 0.04 * f;
        const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
        if (d2 < WIND_R * WIND_R) {
          const k = (1 - Math.sqrt(d2) / WIND_R) ** 2 * 0.05 * f;
          p.vx += wx * k; p.vy += wy * k;
        }
        const v = Math.hypot(p.vx, p.vy);
        if (v > MAX_PETAL_V) { p.vx *= MAX_PETAL_V / v; p.vy *= MAX_PETAL_V / v; }
        p.x += (p.vx + Math.sin(p.ph + t * 0.04) * 0.16) * f;
        p.y += p.vy * f;
        if (p.carry && landOnPond(p)) { p.carry = false; p.wait = Math.random() * 200 + 1; continue; }
        if (p.y >= bh - 1) { p.y = bh - 1; p.rest = 1; }
        else if (p.x > bw + 2 || p.x < -3 || p.y < -40) p.wait = Math.random() * 120 + 1;
      }
    };

    const frame = (now: number) => {
      const f = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now; t += f;
      update(f);
      draw();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const start = () => {
      if (raf || reduce || !active || document.hidden) return;
      last = 0; raf = requestAnimationFrame(frame);
    };

    const setup = () => {
      stop();
      active = false;
      if (getComputedStyle(canvas).display === "none") return;
      const vw = window.innerWidth, vh = window.innerHeight;
      bw = Math.ceil(vw / P); bh = Math.ceil(vh / P);
      canvas.width = bw; canvas.height = bh;
      canvas.style.width = `${bw * P}px`; canvas.style.height = `${bh * P}px`;
      const gutter = Math.floor(((vw - COLUMN) / 2 - 16) / P);
      const W = Math.min(Math.floor(MAX_TREE_W / P), gutter - 6);
      if (W < MIN_TREE_W) { grid = new Uint8Array(0); canopy = []; petals = []; ctx.clearRect(0, 0, bw, bh); return; }
      ({ grid, canopy, box } = buildTree(bw, bh, W, Math.floor((gutter - W) / 2)));
      paintLayer();
      const count = Math.max(35, Math.min(90, W));
      petals = Array.from({ length: count }, () => ({ x: 0, y: 0, vx: 0, vy: 0, ph: 0, c: BLOOM_HI, a: 1, wait: 1 + Math.random() * 400, rest: 0, carry: false }));
      active = true;
      draw();
      start();
    };

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(setup, 150); };
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / P, ny = (e.clientY - (window.innerHeight - bh * P)) / P;
      if (mx > -900) { accX += nx - mx; accY += ny - my; }
      mx = nx; my = ny;
    };
    const onLeave = () => { mx = -999; my = -999; };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const themeObserver = new MutationObserver(() => {
      const next = isDark() ? PALETTES.dark : PALETTES.light;
      if (next === pal) return;
      pal = next;
      paintLayer();
      draw();
    });

    setup();
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    return () => {
      stop();
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      themeObserver.disconnect();
    };
  }, []);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed bottom-0 left-0 z-0 hidden lg:block"
      style={{ imageRendering: "pixelated" }}
    />
  );
}
