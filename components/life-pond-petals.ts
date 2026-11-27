// Sakura petals on the koi pond, drawn in the tree's pixel style on a canvas over the painting.
// Positions are in the piece's own 800 x 600 units.
import { waterClear } from "@/lib/koi-pond/sim";

export const PX = 3; // CSS px per art pixel, same as the tree
const PIECE_W = 800, PIECE_H = 600;
const MAX_PETALS = 26;
const FADE = 4; // seconds

export type PondPetal = {
  x: number; y: number;      // piece units
  vx: number; vy: number;    // piece units / s
  air: number;               // seconds left before it touches the water
  age: number; life: number; // seconds
  ph: number; spin: number;
  shade: number;             // palette index 8..10
  onPad: boolean;
};

export interface PetalHooks {
  drop(u: number, v: number, strength?: number): void;
  lure(u: number, v: number): void;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
// inside the painted paper, away from the torn edge
const inPaper = (x: number, y: number) => x > 70 && x < 735 && y > 52 && y < 545;

export function makePetal(x: number, y: number, vx: number, vy: number, air: number): PondPetal {
  return {
    x, y, vx, vy, air, age: 0, life: rnd(26, 42),
    ph: Math.random() * Math.PI * 2, spin: rnd(0.4, 1.1),
    shade: 8 + ((Math.random() * 3) | 0), onPad: false,
  };
}

/** A few petals already resting on open water, so the pond and tree read as one scene from the first frame. */
export function seedPetals(): PondPetal[] {
  const out: PondPetal[] = [];
  const spots = [[180, 300], [250, 420], [330, 250], [470, 470], [560, 210], [420, 360], [640, 400], [300, 500]];
  for (const [sx, sy] of spots) {
    for (let k = 0; k < 6; k++) {
      const x = sx + rnd(-30, 30), y = sy + rnd(-30, 30);
      if (waterClear(x, y) > 12 && inPaper(x, y)) {
        const p = makePetal(x, y, 0, 0, 0);
        p.age = rnd(0, 12);
        out.push(p);
        break;
      }
    }
  }
  return out;
}

export function addPetal(list: PondPetal[], p: PondPetal) {
  if (list.length >= MAX_PETALS) {
    // make room by retiring a petal on a pad first, else the one closest to fading
    let k = list.findIndex((q) => q.air <= 0 && q.onPad);
    if (k < 0) {
      let best = -Infinity;
      list.forEach((q, i) => { const r = q.air > 0 ? -Infinity : q.age / q.life; if (r > best) { best = r; k = i; } });
    }
    if (k < 0) return false;
    list.splice(k, 1);
  }
  list.push(p);
  return true;
}

/** Advance petals by dt seconds. Landing petals ripple the water and catch a koi's eye. */
export function stepPetals(list: PondPetal[], dt: number, t: number, hooks: PetalHooks | null) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    if (p.air > 0) {
      p.air -= dt;
      p.vx *= 1 - dt * 0.4;
      p.vy += (-22 - p.vy) * dt * 0.8; // the breeze lifts it out over open water
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.ph += dt * 4;
      if (p.air <= 0 || !inPaper(p.x, p.y)) {
        if (!inPaper(p.x, p.y)) { list.splice(i, 1); continue; }
        const wc = waterClear(p.x, p.y);
        p.onPad = wc < 0;
        // a petal on a lily pad dries out sooner, so they never pile up there
        if (p.onPad) p.life = p.age + 6 + Math.random() * 6;
        p.air = 0; p.vx *= 0.2; p.vy *= 0.2;
        if (!p.onPad && hooks) {
          hooks.drop(p.x / PIECE_W, p.y / PIECE_H, 0.06);
          if (Math.random() < 0.7) hooks.lure(p.x / PIECE_W, p.y / PIECE_H);
        }
      }
      continue;
    }
    p.age += dt;
    if (p.age > p.life) { list.splice(i, 1); continue; }
    if (p.onPad) continue;
    // slow swirl around the pond's middle, like the painted current, plus a little wobble
    const cx = p.x - 360, cy = p.y - 300;
    const tx = -cy * 0.018 + Math.sin(t * 0.3 + p.ph) * 2.5;
    const ty = cx * 0.018 + Math.cos(t * 0.25 + p.ph * 1.3) * 2.5;
    p.vx += (tx - p.vx) * dt * 0.6;
    p.vy += (ty - p.vy) * dt * 0.6;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    if (waterClear(nx, ny) > 4 && inPaper(nx, ny)) { p.x = nx; p.y = ny; }
    else { p.vx *= -0.3; p.vy *= -0.3; }
    p.ph += dt * p.spin * 0.6;
  }
}

/** Draw petals; canvas is sized in art pixels (CSS size / PX). */
export function drawPetals(ctx: CanvasRenderingContext2D, list: PondPetal[], pal: string[], cw: number, ch: number) {
  ctx.clearRect(0, 0, cw, ch);
  const sx = cw / PIECE_W, sy = ch / PIECE_H;
  for (const p of list) {
    const a = Math.min(1, p.age / 0.6 + (p.air > 0 ? 1 : 0), (p.life - p.age) / FADE);
    if (a <= 0) continue;
    const x = Math.round(p.x * sx), y = Math.round(p.y * sy);
    const flip = Math.sin(p.ph) > 0;
    if (p.air > 0) {
      // soft shadow on the water below a petal that is still in the air
      const lift = Math.min(4, Math.round(p.air * 6));
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#0b2a33";
      ctx.fillRect(x + 1, y + lift, 2, 1);
    }
    ctx.globalAlpha = a;
    ctx.fillStyle = pal[flip ? p.shade : p.shade - 1];
    ctx.fillRect(x, y, flip ? 2 : 1, flip ? 1 : 2);
    if (p.air <= 0) {
      // resting petals are a little bigger: one 2x2 pixel blossom with a deeper heart
      ctx.fillStyle = pal[p.shade - 2];
      ctx.fillRect(flip ? x : x + 1, flip ? y + 1 : y, 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}
