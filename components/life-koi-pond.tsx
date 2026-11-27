"use client";
import { useEffect, useRef } from "react";
import type { PieceInstance } from "@/lib/koi-pond/types";

// Aryan's koi pond from art.aryy.in, mounted at the end of /life.
// The piece is loaded only when it comes near the viewport and stops rendering offscreen.
const PIECE_W = 800;
const PIECE_H = 600;
const MAX_RES = 1.8;

export function LifeKoiPond() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let instance: PieceInstance | null = null;
    let loading = false;
    let disposed = false;
    let onScreen = false;
    let raf = 0;
    let last = 0;
    let started = 0;
    let res = 0;

    const fitResolution = () => {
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
        const mod = await import("@/lib/koi-pond");
        if (disposed) return;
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
    </figure>
  );
}
