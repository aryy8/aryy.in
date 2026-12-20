"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { ArrowLeft, Play } from "lucide-react"
import { LiquidGlassDock } from "@/components/liquid-glass-dock"

export default function IntroPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [hasStarted, setHasStarted] = useState(false)

  const handleStart = () => {
    const video = videoRef.current
    if (!video) return
    setHasStarted(true)
    video.play().catch(() => {})
  }

  return (
    <div className="min-h-screen bg-background text-foreground relative flex flex-col overflow-x-hidden">
      {/* Subtle atmospheric background */}
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-sky-500/10 via-background to-background pointer-events-none" />
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(56,189,248,0.06),transparent_60%)] pointer-events-none" />

      <LiquidGlassDock />

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-5xl mx-auto px-5 sm:px-8 pt-10 pb-28">
        {/* Minimal top bar */}
        <div className="w-full max-w-4xl flex items-center justify-between mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>aryy.in</span>
          </Link>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground/70">
            Intro
          </span>
        </div>

        {/* Framed HQ Video Stage (not full-screen, ambient background visible around it) */}
        <div className="w-full max-w-4xl relative group">
          {/* Soft ambient glow behind video frame */}
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-b from-sky-400/10 via-primary/5 to-transparent blur-2xl opacity-70 pointer-events-none" />

          <div className="relative rounded-2xl overflow-hidden border border-border/50 bg-black shadow-[0_24px_80px_-20px_rgba(0,0,0,0.45)] dark:shadow-[0_24px_90px_-20px_rgba(0,0,0,0.85),0_0_0_1px_rgba(255,255,255,0.06)]">
            <video
              ref={videoRef}
              src="/aryan_intro_v10_HQ.mp4"
              poster="/aryan_intro_poster.jpg"
              controls={hasStarted}
              playsInline
              preload="metadata"
              onPlay={() => setHasStarted(true)}
              className="w-full h-auto max-h-[72vh] block bg-black object-contain"
            />

            {!hasStarted && (
              <button
                type="button"
                onClick={handleStart}
                aria-label="Play intro video"
                className="absolute inset-0 flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors cursor-pointer"
              >
                <span className="flex items-center justify-center size-16 sm:size-20 rounded-full bg-background/85 dark:bg-black/70 backdrop-blur-md border border-white/20 text-foreground shadow-xl transition-transform duration-200 group-hover:scale-105">
                  <Play className="size-6 sm:size-7 fill-current translate-x-0.5" />
                </span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
