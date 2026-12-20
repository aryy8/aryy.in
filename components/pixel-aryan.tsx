"use client"

import { useEffect, useRef, useState } from "react"

// Shush speech comes in as two separate chat bubbles:
// "quiet, quiet, quiet," then (next message) "let it cook!"
const SHUSH_MESSAGES = [
  { words: ["quiet,", "quiet,", "quiet,"], start: 0 },
  { words: ["let it", "cook!"], start: 1400 },
]
const WORD_GAP = 380
const SHUSH_HOLD = 1300
// Flattened word-by-word timeline: which message, which word, and when it lands
const SHUSH_STEPS = SHUSH_MESSAGES.flatMap((msg, msgIdx) =>
  msg.words.map((_, wordIdx) => ({ msgIdx, wordIdx, at: msg.start + wordIdx * WORD_GAP }))
)
const SHUSH_LAST_AT = SHUSH_STEPS[SHUSH_STEPS.length - 1].at

export function PixelAryan() {
  const wrapRef = useRef<HTMLSpanElement>(null)
  const headRef = useRef<SVGGElement>(null)
  const eyesRef = useRef<SVGGElement>(null)
  const leftArmRef = useRef<SVGGElement>(null)
  const armRef = useRef<SVGGElement>(null)

  const [hovered, setHovered] = useState(false)
  const [heartActive, setHeartActive] = useState(false)
  const [swarming, setSwarming] = useState(false)
  const [shushWordIdx, setShushWordIdx] = useState<number | null>(null)

  const hoveredRef = useRef(false)
  const swarmingRef = useRef(false)
  const shushingRef = useRef(false)
  const clickTimesRef = useRef<number[]>([])
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const swarmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shushTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    hoveredRef.current = hovered
  }, [hovered])

  useEffect(() => {
    swarmingRef.current = swarming
  }, [swarming])

  useEffect(() => {
    shushingRef.current = shushWordIdx !== null
  }, [shushWordIdx])

  useEffect(() => {
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    let armLift = 0
    let swarmBlend = 0
    let wavePhase = 0
    let typePhase = 0
    let lastTime = performance.now()
    let raf = 0

    const handleMove = (e: PointerEvent) => {
      const el = wrapRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height * 0.35
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.hypot(dx, dy)

      if (dist > 420 || dist < 0.001) {
        target.x = 0
        target.y = 0
        return
      }

      const falloff = 1 - Math.pow(dist / 420, 1.5)
      const ux = dx / dist
      const uy = dy / dist
      const mag = Math.tanh(dist / 90) * falloff

      target.x = ux * mag
      target.y = uy * mag
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001))
      lastTime = now

      const eyeEase = 1 - Math.exp(-14 * dt)
      const headEase = 1 - Math.exp(-8 * dt)
      current.x += (target.x - current.x) * eyeEase
      current.y += (target.y - current.y) * eyeEase

      const isSwarm = swarmingRef.current
      const isShush = shushingRef.current
      swarmBlend += ((isSwarm ? 1 : 0) - swarmBlend) * (1 - Math.exp(-12 * dt))

      if (headRef.current) {
        // When mega-swarming, nod slightly down toward the MacBook screen while still still subtly tracking
        const tilt = current.x * (isSwarm ? 2.5 : 5)
        const shiftX = current.x * (isSwarm ? 0.35 : 0.7)
        const shiftY = current.y * 0.3 + swarmBlend * 0.55
        headRef.current.style.transform = `translate3d(${shiftX.toFixed(3)}px, ${shiftY.toFixed(3)}px, 0) rotate(${tilt.toFixed(3)}deg)`
      }

      if (eyesRef.current) {
        const ex = current.x * (isSwarm ? 0.55 : 1.1)
        const ey = current.y * 0.55 + swarmBlend * 0.45
        eyesRef.current.style.transform = `translate3d(${ex.toFixed(3)}px, ${ey.toFixed(3)}px, 0)`
      }

      if (swarmBlend > 0.02 && !isShush) {
        typePhase += dt * 24
      } else {
        typePhase = 0
      }

      // Left arm angles inward & types rapidly during mega-swarming
      if (leftArmRef.current) {
        const leftType = isShush ? 0 : Math.sin(typePhase) * 9 * swarmBlend
        const leftAngle = -38 * swarmBlend + leftType
        leftArmRef.current.style.transform = `rotate(${leftAngle.toFixed(2)}deg)`
      }

      // Right arm: waves on hover (when not swarming), or types on MacBook when swarming
      const targetLift = hoveredRef.current && !isSwarm && !isShush ? 1 : 0
      armLift += (targetLift - armLift) * headEase
      if (armLift > 0.01) {
        wavePhase += dt * 7.5
      } else {
        wavePhase = 0
      }

      if (armRef.current) {
        const waveAngle = (-132 + Math.sin(wavePhase) * 16) * armLift
        const rightType = Math.cos(typePhase + 0.8) * 9 * swarmBlend
        const swarmAngle = 38 * swarmBlend + rightType
        const finalAngle = waveAngle * (1 - swarmBlend) + swarmAngle
        armRef.current.style.transform = `rotate(${finalAngle.toFixed(2)}deg)`
      }

      raf = requestAnimationFrame(tick)
    }

    window.addEventListener("pointermove", handleMove, { passive: true })
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("pointermove", handleMove)
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
      if (swarmTimerRef.current) clearTimeout(swarmTimerRef.current)
      shushTimersRef.current.forEach(clearTimeout)
    }
  }, [])

  const triggerShush = () => {
    shushTimersRef.current.forEach(clearTimeout)
    shushTimersRef.current = []
    if (swarmTimerRef.current) clearTimeout(swarmTimerRef.current)

    SHUSH_STEPS.forEach((step, idx) => {
      const t = setTimeout(() => {
        setShushWordIdx(idx)
      }, step.at)
      shushTimersRef.current.push(t)
    })

    const endTimer = setTimeout(() => {
      setShushWordIdx(null)
      setSwarming(false)
    }, SHUSH_LAST_AT + SHUSH_HOLD)
    shushTimersRef.current.push(endTimer)
  }

  const handleClick = () => {
    if (swarming && shushWordIdx === null) {
      triggerShush()
      return
    }

    const now = Date.now()
    const recent = clickTimesRef.current.filter((t) => now - t < 850)
    recent.push(now)
    clickTimesRef.current = recent

    if (recent.length >= 2) {
      // 2-3 quick clicks -> open MacBook & mega-swarming!
      setHeartActive(false)
      setSwarming(true)
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
      if (swarmTimerRef.current) clearTimeout(swarmTimerRef.current)
      swarmTimerRef.current = setTimeout(() => {
        setSwarming(false)
      }, 3600)
    } else {
      // Single click -> gentle ♥
      setHeartActive(true)
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current)
      heartTimerRef.current = setTimeout(() => setHeartActive(false), 1150)
    }
  }

  const isShushing = shushWordIdx !== null
  const showBubble = hovered || heartActive || swarming || isShushing

  return (
    <span
      ref={wrapRef}
      role="button"
      tabIndex={0}
      aria-label="Interactive pixel Aryan"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          handleClick()
        }
      }}
      className="relative inline-flex items-end align-baseline mx-1 select-none cursor-pointer focus:outline-none"
    >
      {/* Steady, relaxed bubble: shush word-by-word, mega-swarming!, ♥, or hi! */}
      <span
        className={`pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-background/95 dark:bg-zinc-900/95 border border-border/60 shadow-sm font-mono text-[10px] leading-none font-medium whitespace-nowrap transition-all duration-200 ease-out ${
          showBubble ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-1.5 scale-90"
        }`}
      >
        {isShushing ? (
          (() => {
            const step = SHUSH_STEPS[shushWordIdx!]
            const msgIdx = step.msgIdx
            const words = SHUSH_MESSAGES[msgIdx].words
            const isCookMsg = msgIdx === SHUSH_MESSAGES.length - 1
            return (
              // keyed by message so each new bubble re-animates in from scratch
              <span key={msgIdx} className="inline-flex gap-[0.4em]">
                {words.slice(0, step.wordIdx + 1).map((word, i) => {
                  const isCook = isCookMsg && i === words.length - 1
                  return (
                    <span
                      key={i}
                      className={`inline-block ${
                        isCook
                          ? "text-amber-400 font-bold animate-[pixel-slam_0.45s_ease-out]"
                          : isCookMsg
                            ? "text-amber-300/90 font-semibold animate-[pixel-pop_0.26s_ease-out]"
                            : "text-foreground animate-[pixel-pop_0.26s_ease-out]"
                      }`}
                    >
                      {word}
                    </span>
                  )
                })}
              </span>
            )
          })()
        ) : swarming ? (
          <span className="text-sky-400">mega-swarming!</span>
        ) : heartActive ? (
          <span className="text-rose-400">♥</span>
        ) : (
          <span className="text-foreground/90">hi!</span>
        )}
      </span>

      {/* Crisp 24x38 Pixel-Art SVG — feet planted at y=37, zero floating */}
      <svg
        viewBox="0 0 24 38"
        shapeRendering="crispEdges"
        className="h-12 sm:h-[52px] w-auto block overflow-visible"
        aria-hidden
      >
        {/* === LEGS & WHITE SNEAKERS (planted on baseline, never float) === */}
        <rect x="8" y="27" width="3" height="7" fill="#3B6EA5" />
        <rect x="13" y="27" width="3" height="7" fill="#3B6EA5" />
        <rect x="8" y="27" width="1" height="7" fill="#2B527E" />
        <rect x="15" y="27" width="1" height="7" fill="#2B527E" />
        <rect x="7" y="27" width="1" height="7" fill="#181412" />
        <rect x="11" y="28" width="2" height="6" fill="#181412" />
        <rect x="16" y="27" width="1" height="7" fill="#181412" />

        <rect x="7" y="34" width="4" height="2" fill="#F8FAFC" />
        <rect x="13" y="34" width="4" height="2" fill="#F8FAFC" />
        <rect x="7" y="35" width="4" height="1" fill="#CBD5E1" />
        <rect x="13" y="35" width="4" height="1" fill="#CBD5E1" />
        <rect x="6" y="34" width="1" height="2" fill="#181412" />
        <rect x="7" y="36" width="4" height="1" fill="#181412" />
        <rect x="11" y="34" width="1" height="2" fill="#181412" />
        <rect x="12" y="34" width="1" height="2" fill="#181412" />
        <rect x="13" y="36" width="4" height="1" fill="#181412" />
        <rect x="17" y="34" width="1" height="2" fill="#181412" />

        {/* === TORSO: GREEN POLO WITH WHITE TRIM === */}
        <rect x="8" y="19" width="8" height="8" fill="#11694E" />
        <rect x="8" y="25" width="8" height="2" fill="#0C4F3A" />
        <rect x="11" y="19" width="2" height="1" fill="#E8B48A" />
        <rect x="9" y="19" width="1" height="2" fill="#F8FAFC" />
        <rect x="14" y="19" width="1" height="2" fill="#F8FAFC" />
        <rect x="11" y="20" width="2" height="3" fill="#F8FAFC" />
        <rect x="11" y="20" width="1" height="2" fill="#0C4F3A" />
        <rect x="7" y="19" width="1" height="8" fill="#181412" />
        <rect x="16" y="19" width="1" height="8" fill="#181412" />
        <rect x="8" y="27" width="8" height="1" fill="#181412" />

        {/* === LEFT ARM === */}
        <g ref={leftArmRef} style={{ transformOrigin: "7px 20px" }}>
          <rect x="5" y="19" width="2" height="3" fill="#11694E" />
          <rect x="5" y="22" width="2" height="1" fill="#F8FAFC" />
          <rect x="5" y="23" width="2" height="3" fill="#F2B88D" />
          <rect x="4" y="20" width="1" height="6" fill="#181412" />
          <rect x="5" y="19" width="2" height="1" fill="#181412" />
          <rect x="5" y="26" width="2" height="1" fill="#181412" />
        </g>

        {/* === RIGHT ARM (hidden when shushing so finger-on-lips pose takes over cleanly) === */}
        {!isShushing && (
          <g ref={armRef} style={{ transformOrigin: "17px 20px" }}>
            <rect x="17" y="19" width="2" height="3" fill="#11694E" />
            <rect x="17" y="22" width="2" height="1" fill="#F8FAFC" />
            <rect x="17" y="23" width="2" height="3" fill="#F2B88D" />
            <rect x="19" y="20" width="1" height="6" fill="#181412" />
            <rect x="17" y="19" width="2" height="1" fill="#181412" />
            <rect x="17" y="26" width="2" height="1" fill="#181412" />
          </g>
        )}

        {/* === OPEN SILVER MACBOOK (appears on 2-3 quick clicks) === */}
        {swarming && (
          <g>
            {/* Subtle screen glow */}
            <rect x="7" y="18" width="10" height="2" fill="#38BDF8" opacity="0.22" />
            {/* Aluminum lid */}
            <rect x="7" y="20" width="10" height="6" fill="#CBD5E1" />
            <rect x="7" y="20" width="10" height="1" fill="#E2E8F0" />
            <rect x="7" y="25" width="10" height="1" fill="#94A3B8" />
            {/* Lid outline */}
            <rect x="6" y="20" width="1" height="6" fill="#181412" />
            <rect x="17" y="20" width="1" height="6" fill="#181412" />
            <rect x="7" y="19" width="10" height="1" fill="#181412" />
            <rect x="7" y="26" width="10" height="1" fill="#181412" />
            {/* Glowing pixel Apple logo on lid */}
            <rect x="11" y="22" width="2" height="2" fill="#FFFFFF" />
            {/* MacBook base edge */}
            <rect x="6" y="26" width="12" height="1" fill="#94A3B8" />
            <rect x="6" y="27" width="12" height="1" fill="#181412" />
          </g>
        )}

        {/* === HEAD, HAIR, GLASSES & CURSOR-TRACKING EYES === */}
        <g ref={headRef} style={{ transformOrigin: "12px 18px" }}>
          {/* Face skin */}
          <rect x="6" y="7" width="12" height="10" fill="#F2B88D" />
          <rect x="7" y="17" width="10" height="1" fill="#F2B88D" />
          {/* Ears */}
          <rect x="5" y="12" width="1" height="3" fill="#E39D6F" />
          <rect x="18" y="12" width="1" height="3" fill="#E39D6F" />
          <rect x="4" y="12" width="1" height="3" fill="#181412" />
          <rect x="19" y="12" width="1" height="3" fill="#181412" />
          {/* Rosy cheeks */}
          <rect x="7" y="14" width="2" height="1" fill="#E99684" />
          <rect x="15" y="14" width="2" height="1" fill="#E99684" />
          {/* Smile */}
          <rect x="10" y="16" width="4" height="1" fill="#B86B52" />
          {(hovered || heartActive || swarming) && (
            <>
              <rect x="9" y="15" width="1" height="1" fill="#B86B52" />
              <rect x="14" y="15" width="1" height="1" fill="#B86B52" />
            </>
          )}

          {/* Head outline */}
          <rect x="5" y="7" width="1" height="5" fill="#181412" />
          <rect x="18" y="7" width="1" height="5" fill="#181412" />
          <rect x="5" y="15" width="1" height="2" fill="#181412" />
          <rect x="18" y="15" width="1" height="2" fill="#181412" />
          <rect x="6" y="17" width="1" height="1" fill="#181412" />
          <rect x="17" y="17" width="1" height="1" fill="#181412" />
          <rect x="7" y="18" width="10" height="1" fill="#181412" />

          {/* Short black hair */}
          <rect x="7" y="3" width="10" height="4" fill="#262220" />
          <rect x="6" y="4" width="12" height="4" fill="#262220" />
          <rect x="5" y="6" width="1" height="3" fill="#262220" />
          <rect x="18" y="6" width="1" height="3" fill="#262220" />
          <rect x="7" y="8" width="2" height="1" fill="#262220" />
          <rect x="10" y="8" width="2" height="1" fill="#262220" />
          <rect x="14" y="8" width="2" height="1" fill="#262220" />
          <rect x="8" y="4" width="4" height="1" fill="#3D3734" />
          <rect x="13" y="5" width="3" height="1" fill="#3D3734" />
          <rect x="7" y="10" width="3" height="1" fill="#1C1917" />
          <rect x="14" y="10" width="3" height="1" fill="#1C1917" />

          {/* Eyes (sclera + sub-pixel smooth cursor-following pupils + natural blink) */}
          <g className="animate-pixel-blink" style={{ transformOrigin: "12px 12px" }}>
            <rect x="7" y="12" width="3" height="2" fill="#FFFDF9" />
            <rect x="14" y="12" width="3" height="2" fill="#FFFDF9" />
            <g ref={eyesRef} shapeRendering="geometricPrecision" className="will-change-transform">
              <rect x="8" y="12" width="2" height="2" fill="#181412" />
              <rect x="15" y="12" width="2" height="2" fill="#181412" />
              <rect x="8" y="12" width="1" height="1" fill="#FFFFFF" opacity="0.75" />
              <rect x="15" y="12" width="1" height="1" fill="#FFFFFF" opacity="0.75" />
            </g>
          </g>

          {/* Light-framed rectangular glasses + subtle screen reflection when swarming */}
          <g opacity="0.9">
            <rect x="6" y="11" width="5" height="1" fill="#CBD5E1" />
            <rect x="6" y="14" width="5" height="1" fill="#CBD5E1" />
            <rect x="6" y="12" width="1" height="2" fill="#CBD5E1" />
            <rect x="10" y="12" width="1" height="2" fill="#CBD5E1" />
            <rect x="11" y="12" width="2" height="1" fill="#CBD5E1" />
            <rect x="13" y="11" width="5" height="1" fill="#CBD5E1" />
            <rect x="13" y="14" width="5" height="1" fill="#CBD5E1" />
            <rect x="13" y="12" width="1" height="2" fill="#CBD5E1" />
            <rect x="17" y="12" width="1" height="2" fill="#CBD5E1" />
          </g>
          {swarming && (
            <g opacity="0.28">
              <rect x="7" y="12" width="3" height="2" fill="#38BDF8" />
              <rect x="14" y="12" width="3" height="2" fill="#38BDF8" />
            </g>
          )}

          {/* Finger on lips ("shh") when clicked during mega-swarming */}
          {isShushing && (
            <g>
              {/* Small fist tucked under the chin */}
              <rect x="11" y="18" width="3" height="2" fill="#F2B88D" />
              <rect x="13" y="19" width="1" height="1" fill="#E39D6F" />
              <rect x="10" y="18" width="1" height="2" fill="#181412" />
              <rect x="14" y="18" width="1" height="2" fill="#181412" />
              {/* Slim 1px index finger resting on the lips */}
              <rect x="11" y="15" width="1" height="3" fill="#F7C7A3" />
              <rect x="12" y="15" width="1" height="3" fill="#E39D6F" />
              <rect x="11" y="15" width="1" height="1" fill="#FFE4CF" />
            </g>
          )}
        </g>
      </svg>
    </span>
  )
}
