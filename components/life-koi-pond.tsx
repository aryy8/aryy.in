"use client";
import { useEffect, useRef } from "react";
import type { KoiPondInstance } from "@/lib/koi-pond";
import { pondBus, SAKURA_PALETTES } from "@/lib/life-pond-bus";


// Aryan's koi pond from art.aryy.in, mounted at the end of /life.
// The piece is loaded only when it comes near the viewport and stops rendering offscreen.
const PIECE_W = 800;
const PIECE_H = 600;
const MAX_RES = 1.8;

export function LifeKoiPond() {
  const hostRef = useRef<HTMLDivElement>(null);
  const petalRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const petalCanvas = petalRef.current;
    if (!host || !petalCanvas) return;
    const pctx = petalCanvas.getContext("2d")!;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let instance: KoiPondInstance | null = null;
    let petalsMod: typeof import("./life-pond-petals") | null = null;
    let petals: import("./life-pond-petals").PondPetal[] = [];
    let nextAuto = 4;
    let lastCatch = -99;
    let clock = 0;
    let loading = false;
    let disposed = false;
    let onScreen = false;
    let raf = 0;
    let last = 0;
    let started = 0;
    let res = 0;

    const sizePetals = () => {
      if (!petalsMod) return;
      const cw = Math.max(1, Math.ceil(host.clientWidth / petalsMod.PX));
      const ch = Math.max(1, Math.ceil(host.clientHeight / petalsMod.PX));
      if (petalCanvas.width !== cw || petalCanvas.height !== ch) {
        petalCanvas.width = cw;
        petalCanvas.height = ch;
      }
    };
    const palette = () => (document.documentElement.classList.contains("dark") ? SAKURA_PALETTES.dark : SAKURA_PALETTES.light);
    const drawPetals = () => {
      if (!petalsMod) return;
      sizePetals();
      petalsMod.drawPetals(pctx, petals, palette(), petalCanvas.width, petalCanvas.height);
    };

    const fitResolution = () => {
      if (petalsMod && reducedMotion) drawPetals();
      if (!instance) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const want = Math.min(MAX_RES, Math.max(0.3, (host.clientWidth / PIECE_W) * dpr));
      if (Math.abs(want - res) > 0.02) {
        res = want;
        instance.setResolution(want);
      }
    };

    const loop = (now: number) => {
      raf = 0;
      if (!instance || !onScreen || document.hidden) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      try {
        instance.frame((now - started) / 1000, dt);
        if (petalsMod && !reducedMotion) {
          clock += dt;
          // without the tree (small screens) or on a still day, a petal drifts in on its own now and then
          if (clock > nextAuto && clock - lastCatch > 5 && petals.length < 12) {
            petals.push(petalsMod.makePetal(80 + Math.random() * 220, 60 + Math.random() * 60, 30 + Math.random() * 40, 30, 1.6 + Math.random()));
            nextAuto = clock + 5 + Math.random() * 5;
          }
          petalsMod.stepPetals(petals, dt, clock, instance);
          drawPetals();
        }
      } catch {
        instance.dispose();
        instance = null;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && instance && onScreen && !document.hidden) {
        last = 0;
        instance.resume?.();
        raf = requestAnimationFrame(loop);
      }
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      instance?.pause?.();
    };

    const mount = async () => {
      loading = true;
      try {
        const [mod, pm] = await Promise.all([import("@/lib/koi-pond"), import("./life-pond-petals")]);
        if (disposed) return;
        petalsMod = pm;
        petals = pm.seedPetals();
        const inst = await mod.default({
          el: host,
          width: PIECE_W,
          height: PIECE_H,
          reducedMotion,
          isFocused: () => true,
          toLocal: (e) => {
            const r = host.getBoundingClientRect();
            return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
          },
        });
        if (disposed) {
          inst.dispose();
          return;
        }
        instance = inst;
        instance.setFocused?.(true);
        started = performance.now();
        fitResolution();
        host.dataset.live = "true";
        drawPetals();
        pondBus.set({
          rect: () => (onScreen && instance ? host.getBoundingClientRect() : null),
          catchPetal: (cx, cy, vx, vy, shade) => {
            // one petal at a time, so the pond fills slowly instead of all at once
            if (!petalsMod || reducedMotion || clock - lastCatch < 0.9) return false;
            const r = host.getBoundingClientRect();
            const k = PIECE_W / r.width;
            const p = petalsMod.makePetal((cx - r.left) * k, (cy - r.top) * k, vx * k, vy * k, 1.4 + Math.random() * 1.2);
            p.shade = shade;
            if (!petalsMod.addPetal(petals, p)) return false;
            lastCatch = clock;
            return true;
          },
        });
        start();
      } catch (err) {
        console.warn("[koi-pond] could not start", err);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen && !instance && !loading) mount();
        if (onScreen) start();
        else stop();
      },
      { rootMargin: "200px 0px" }
    );
    io.observe(host);
    const ro = new ResizeObserver(() => fitResolution());
    ro.observe(host);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    return () => {
      disposed = true;
      pondBus.set(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      if (raf) cancelAnimationFrame(raf);
      instance?.dispose();
      instance = null;
    };
  }, []);

  return (
    <figure className="life-koi" aria-label="Koi pond, an oil pastel painting by Aryan">
      <div ref={hostRef} className="life-koi-surface" />
      <canvas ref={petalRef} aria-hidden="true" className="life-koi-petals" />
    </figure>
  );
}
