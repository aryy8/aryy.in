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

// The head is based on the maker character on mint (mintdesign.site), with a slimmer face and a softer smile.
// Lenses are left as skin here: the eyes and glasses are drawn on top so they can move and blink.
const HEAD_COLORS: Record<string, string> = {
  a: "#1a1433", // outline
  b: "#231c27", // hair
  c: "#463f4a", // hair highlight
  d: "#1f182d", // hair edge
  e: "#f8dcc4", // skin
  g: "#e4bc9f", // skin shadow
  i: "#efd0b8", // soft jaw shading
}
const HEAD_X = 4
const HEAD_ROWS = [
  "....aaaaaaa.....",
  "...abbbbbbbaa...",
  "..abbbccbbbbba..",
  ".abbbccbbbbbbba.",
  "abbbccbbbbcbbbba",
  "abbbbbbbbccbbbba",
  "abbbbbbbccbbbbba",
  "abbbbdbbbbbbbbba",
  "abbbdedbdbbbbbba",
  "abbdeeededbdbbba",
  ".abeeeeeeededba.",
  ".adebbeeebbeeda.",
  ".aeeeeeeeeeeeea.",
  ".ageeeeeeeeeega.",
  "..aeeeeeeeeeea..",
  "..aeeeegeeeeea..",
  "..aeeeeeeeeeea..",
  "..aieeeeeeeeia..",
  "...aieeeeeeia...",
  "....aiiiiiia....",
  "....agggggga....",
]
const HEAD_RUNS = HEAD_ROWS.flatMap((row, y) =>
  [...row.matchAll(/([a-z])\1*/g)].map((m) => ({
    x: HEAD_X + m.index,
    y,
    w: m[0].length,
    fill: HEAD_COLORS[m[1]],
  }))
)

const APPLE_ROWS = [
  "....a..",
  "...a...",
  ".aa.aa.",
  "aaaaaa.",
  "aaaaa..",
  "aaaaaa.",
  "aaaaaaa",
  ".aa.aa.",
]
const APPLE_PATH = APPLE_ROWS.flatMap((row, y) =>
  [...row.matchAll(/a+/g)].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)
).join("")

const OUTLINE = "#1a1433"
const SKIN = "#f8dcc4"
const SKIN_SHADE = "#e4bc9f"
const SKIN_LINE = "#b98a6c"
const POLO = "#1f7058"
const TRIM = "#f8fafc"

type Run = { x: number; y: number; w: number; fill: string }

/** Pixel shape from filled boxes [x0, y0, x1, y1, colour], with a one-pixel outline drawn around the whole shape. */
function shape(...boxes: [number, number, number, number, string][]): Run[] {
  const fills = new Map<string, string>()
  for (const [x0, y0, x1, y1, fill] of boxes)
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fills.set(`${x},${y}`, fill)
  const cells = new Map(fills)
  for (const key of fills.keys()) {
    const [x, y] = key.split(",").map(Number)
    for (const near of [`${x + 1},${y}`, `${x - 1},${y}`, `${x},${y + 1}`, `${x},${y - 1}`])
      if (!cells.has(near)) cells.set(near, OUTLINE)
  }
  const sorted = [...cells]
    .map(([key, fill]) => ({ x: Number(key.split(",")[0]), y: Number(key.split(",")[1]), w: 1, fill }))
    .sort((a, b) => a.y - b.y || a.x - b.x)
  const runs: Run[] = []
  for (const cell of sorted) {
    const last = runs[runs.length - 1]
    if (last && last.y === cell.y && last.fill === cell.fill && last.x + last.w === cell.x) last.w++
    else runs.push(cell)
  }
  return runs
}

// Main resting pose: hands in the jeans pockets, elbows slightly out
const POCKET_ARMS = [
  shape([5, 21, 6, 23, POLO], [5, 24, 6, 24, TRIM], [4, 25, 5, 27, SKIN], [5, 28, 6, 28, SKIN], [6, 29, 7, 29, SKIN], [7, 30, 8, 31, SKIN], [5, 27, 5, 27, SKIN_SHADE], [6, 28, 6, 28, SKIN_SHADE]),
  shape([17, 21, 18, 23, POLO], [17, 24, 18, 24, TRIM], [18, 25, 19, 27, SKIN], [17, 28, 18, 28, SKIN], [16, 29, 17, 29, SKIN], [15, 30, 16, 31, SKIN], [18, 27, 18, 27, SKIN_SHADE], [17, 28, 17, 28, SKIN_SHADE]),
]
// How long each resting pose is held
const POCKETS_MS = 9000
const CROSSED_MS = 4000

// Now and then: arms crossed. Only the outside is outlined; a soft skin line separates the two forearms.
const CROSSED_COLORS: Record<string, string> = {
  K: OUTLINE, G: POLO, D: "#1b564b", W: TRIM, S: SKIN, s: SKIN_SHADE, t: SKIN_LINE,
}
const CROSSED_ARMS: Run[] = [
  ".KK..........KK.",
  "KGGK........KGGK",
  "KGGK........KGGK",
  "KGGKDDDDDDDDKGGK",
  "KWWtSSSDDDDDtWWK",
  "KSStSSSSSSSSSSSK",
  "KSSSttSSSSSSSSsK",
  "KsSSSSSttttSSssK",
  ".KKKKKKKKKKKKKK.",
].flatMap((row, y) =>
  [...row.matchAll(/([A-Za-z])\1*/g)].map((m) => ({ x: 4 + m.index, y: 20 + y, w: m[0].length, fill: CROSSED_COLORS[m[1]] }))
)
const LEFT_ARM_DOWN = shape([5, 21, 6, 23, POLO], [5, 24, 6, 24, TRIM], [5, 25, 6, 28, SKIN], [6, 25, 6, 27, SKIN_SHADE])
// Waving: arm down, then two hand-drawn frames, since rotating square pixels makes ragged edges
const WAVE_ARM = [
  [17, 21, 18, 23, POLO], [19, 21, 19, 23, TRIM], [20, 18, 21, 22, SKIN], [20, 22, 21, 22, SKIN_SHADE],
] as [number, number, number, number, string][]
const WAVE_FRAMES = [
  shape([17, 21, 18, 23, POLO], [17, 24, 18, 24, TRIM], [17, 25, 18, 28, SKIN], [17, 25, 17, 27, SKIN_SHADE]),
  shape(...WAVE_ARM, [20, 14, 22, 17, SKIN], [21, 14, 21, 15, SKIN_SHADE]),
  shape(...WAVE_ARM, [21, 14, 23, 17, SKIN], [22, 14, 22, 15, SKIN_SHADE]),
]
const WAVE_RAISE = 0.11
const WAVE_BEAT = 0.26
// Laptop: the lid faces us, so the forearms go in behind it and the hands type out of sight
const LAPTOP_ARMS = [
  shape([4, 21, 5, 23, POLO], [4, 24, 5, 24, TRIM], [4, 25, 8, 26, SKIN], [5, 27, 8, 27, SKIN_SHADE]),
  shape([18, 21, 19, 23, POLO], [18, 24, 19, 24, TRIM], [15, 25, 19, 26, SKIN], [15, 27, 18, 27, SKIN_SHADE]),
]

function Pixels({ runs }: { runs: Run[] }) {
  return runs.map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />)
}

export function PixelAryan() {
  const wrapRef = useRef<HTMLSpanElement>(null)
  const headRef = useRef<SVGGElement>(null)
  const eyesRef = useRef<SVGGElement>(null)
  const waveRefs = useRef<(SVGGElement | null)[]>([])
  const leftArmRef = useRef<SVGGElement>(null)
  const rightArmRef = useRef<SVGGElement>(null)

  const [hovered, setHovered] = useState(false)
  const [heartActive, setHeartActive] = useState(false)
  const [swarming, setSwarming] = useState(false)
  const [armsCrossed, setArmsCrossed] = useState(false)
  const [shushWordIdx, setShushWordIdx] = useState<number | null>(null)

  const swarmingRef = useRef(false)
  const shushingRef = useRef(false)
  const clickTimesRef = useRef<number[]>([])
  const heartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const swarmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const shushTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => {
    const t = setTimeout(() => setArmsCrossed((c) => !c), armsCrossed ? CROSSED_MS : POCKETS_MS)
    return () => clearTimeout(t)
  }, [armsCrossed])

  useEffect(() => {
    swarmingRef.current = swarming
  }, [swarming])

  useEffect(() => {
    shushingRef.current = shushWordIdx !== null
  }, [shushWordIdx])

  useEffect(() => {
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    let swarmBlend = 0
    let waveTime = 0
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
        // Slides instead of tilting: rotating the head skews the pixels and pulls it off the neck
        const shiftX = isShush ? 0 : current.x * (isSwarm ? 0.35 : 0.8)
        const shiftY = isShush ? 0 : current.y * 0.3 + swarmBlend * 0.4
        headRef.current.style.transform = `translate3d(${shiftX.toFixed(3)}px, ${shiftY.toFixed(3)}px, 0)`
      }

      if (eyesRef.current) {
        // Pupils rest at the right of each lens, so they have more room to the left than under the right rim
        const ex = current.x * (current.x < 0 ? 1 : 0.35) * (isSwarm ? 0.5 : 1)
        const ey = Math.min(0.5, current.y * 0.45 + swarmBlend * 0.35)
        eyesRef.current.style.transform = `translate3d(${ex.toFixed(3)}px, ${ey.toFixed(3)}px, 0)`
      }

      if (swarmBlend > 0.02 && !isShush) {
        typePhase += dt * 24
      } else {
        typePhase = 0
      }

      // Arms bob as the hands type behind the lid
      const tap = isShush ? 0 : 0.35 * swarmBlend
      if (leftArmRef.current) {
        leftArmRef.current.style.transform = `translate3d(0, ${(Math.sin(typePhase) * tap).toFixed(3)}px, 0)`
      }
      if (rightArmRef.current) {
        rightArmRef.current.style.transform = `translate3d(0, ${(-Math.sin(typePhase) * tap).toFixed(3)}px, 0)`
      }

      // Raise the arm, then flip between the two waving frames
      waveTime = waveRefs.current[0] ? waveTime + dt : 0
      const waveFrame = waveTime < WAVE_RAISE ? 0 : 1 + (Math.floor((waveTime - WAVE_RAISE) / WAVE_BEAT) % 2)
      waveRefs.current.forEach((g, i) => {
        if (g) g.style.visibility = i === waveFrame ? "visible" : "hidden"
      })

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
  const isWaving = (hovered || heartActive) && !swarming && !isShushing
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

      {/* Crisp 24x40 Pixel-Art SVG — feet planted on the bottom edge, zero floating */}
      <svg
        viewBox="0 0 24 40"
        shapeRendering="crispEdges"
        className="h-12 sm:h-[52px] w-auto block overflow-visible"
        aria-hidden
      >
        <g transform="translate(0 2)">
        {/* === JEANS & WHITE SNEAKERS (planted on baseline, never float) === */}
        <rect x="7" y="28" width="10" height="7" fill="#1a1433" />
        <rect x="8" y="29" width="3" height="6" fill="#3B6EA5" />
        <rect x="13" y="29" width="3" height="6" fill="#3B6EA5" />
        <rect x="8" y="29" width="1" height="6" fill="#2B527E" />
        <rect x="15" y="29" width="1" height="6" fill="#2B527E" />
        <rect x="10" y="29" width="1" height="4" fill="#5588BF" />
        <rect x="13" y="29" width="1" height="4" fill="#5588BF" />
        <rect x="8" y="34" width="3" height="1" fill="#6E9CCB" />
        <rect x="13" y="34" width="3" height="1" fill="#6E9CCB" />

        <rect x="6" y="35" width="12" height="2" fill="#1a1433" />
        <rect x="7" y="37" width="4" height="1" fill="#1a1433" />
        <rect x="13" y="37" width="4" height="1" fill="#1a1433" />
        <rect x="7" y="35" width="4" height="2" fill="#F8FAFC" />
        <rect x="13" y="35" width="4" height="2" fill="#F8FAFC" />
        <rect x="7" y="36" width="4" height="1" fill="#CBD5E1" />
        <rect x="13" y="36" width="4" height="1" fill="#CBD5E1" />
        <rect x="9" y="35" width="1" height="1" fill="#1f7058" />
        <rect x="14" y="35" width="1" height="1" fill="#1f7058" />

        {/* === TORSO: GREEN POLO WITH WHITE TRIM === */}
        <rect x="7" y="19" width="10" height="9" fill="#1a1433" />
        <rect x="8" y="19" width="8" height="9" fill="#1f7058" />
        <rect x="8" y="27" width="8" height="1" fill="#1b564b" />
        <rect x="8" y="22" width="1" height="5" fill="#1b564b" />
        <rect x="15" y="22" width="1" height="5" fill="#1b564b" />
        <rect x="11" y="19" width="2" height="1" fill="#e4bc9f" />
        <rect x="9" y="19" width="1" height="2" fill="#F8FAFC" />
        <rect x="14" y="19" width="1" height="2" fill="#F8FAFC" />
        <rect x="11" y="20" width="2" height="3" fill="#F8FAFC" />
        <rect x="11" y="20" width="1" height="2" fill="#1b564b" />

        </g>

        {/* === ARMS: in pockets or crossed at rest, waving on hover, typing behind the laptop when swarming === */}
        {swarming ? (
          <>
            <g ref={leftArmRef}>
              <Pixels runs={LAPTOP_ARMS[0]} />
            </g>
            <g ref={rightArmRef}>
              <Pixels runs={LAPTOP_ARMS[1]} />
            </g>
          </>
        ) : isWaving ? (
          <>
            <Pixels runs={LEFT_ARM_DOWN} />
            {WAVE_FRAMES.map((runs, i) => (
              <g
                key={i}
                ref={(g) => {
                  waveRefs.current[i] = g
                }}
                style={{ visibility: i === 0 ? "visible" : "hidden" }}
              >
                <Pixels runs={runs} />
              </g>
            ))}
          </>
        ) : armsCrossed ? (
          <Pixels runs={CROSSED_ARMS} />
        ) : (
          <>
            {POCKET_ARMS.map((runs, i) => (
              <Pixels key={i} runs={runs} />
            ))}
            {/* Pocket fronts cover the hands */}
            <rect x="8" y="32" width="2" height="2" fill="#3B6EA5" />
            <rect x="14" y="32" width="2" height="2" fill="#3B6EA5" />
            <rect x="8" y="32" width="2" height="1" fill="#6E9CCB" />
            <rect x="14" y="32" width="2" height="1" fill="#6E9CCB" />
          </>
        )}

        {/* === OPEN SILVER MACBOOK (appears on 2-3 quick clicks) === */}
        {swarming && (
          <g transform="translate(0 2)">
            {/* Aluminum lid */}
            <rect x="7" y="20" width="10" height="6" fill="#CBD5E1" />
            <rect x="7" y="20" width="10" height="1" fill="#E2E8F0" />
            <rect x="7" y="25" width="10" height="1" fill="#94A3B8" />
            {/* Lid outline */}
            <rect x="6" y="20" width="1" height="7" fill="#1a1433" />
            <rect x="17" y="20" width="1" height="7" fill="#1a1433" />
            <rect x="7" y="19" width="10" height="1" fill="#1a1433" />
            <rect x="7" y="26" width="10" height="1" fill="#1a1433" />
            {/* Small Apple logo on lid: one path, so the tiny pixels join without seams */}
            <path d={APPLE_PATH} transform="translate(10.74 21.56) scale(0.36)" fill="#334155" shapeRendering="geometricPrecision" />
            {/* MacBook base edge */}
            <rect x="7" y="26" width="10" height="1" fill="#94A3B8" />
            <rect x="6" y="27" width="12" height="1" fill="#1a1433" />
          </g>
        )}

        {/* === HEAD, HAIR, GLASSES & CURSOR-TRACKING EYES === */}
        <g ref={headRef} style={{ transformOrigin: "12px 20px" }}>
          {HEAD_RUNS.map((r) => (
            <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
          ))}

          {/* Small soft smile; happiness shows as a blush, not a wider mouth */}
          {isShushing ? (
            <rect x="9" y="17" width="5" height="1" fill="#b9806c" />
          ) : (
            <>
              <rect x="10" y="17" width="3" height="1" fill="#b9806c" />
              <rect x="9" y="16" width="1" height="1" fill="#dcae97" />
              <rect x="13" y="16" width="1" height="1" fill="#dcae97" />
            </>
          )}
          {(hovered || heartActive || swarming) && (
            <>
              <rect x="7" y="16" width="1" height="1" fill="#f2b3a2" />
              <rect x="15" y="16" width="1" height="1" fill="#f2b3a2" />
            </>
          )}

          {/* Eyes (lens glint + sub-pixel smooth cursor-following pupils + natural blink) */}
          <g className="animate-pixel-blink" style={{ transformOrigin: "12px 14px" }}>
            <rect x="8" y="13" width="2" height="2" fill="#fcf1e7" />
            <rect x="13" y="13" width="2" height="2" fill="#fcf1e7" />
            <g ref={eyesRef} shapeRendering="geometricPrecision" className="will-change-transform">
              <rect x="9" y="13" width="1" height="2" fill="#1a1433" />
              <rect x="14" y="13" width="1" height="2" fill="#1a1433" />
            </g>
          </g>

          {/* See-through glasses with light grey rims + subtle screen reflection when swarming */}
          <g fill="#b4bcc6">
            <rect x="7" y="12" width="4" height="1" />
            <rect x="7" y="15" width="4" height="1" />
            <rect x="7" y="13" width="1" height="2" />
            <rect x="10" y="13" width="1" height="2" />
            <rect x="12" y="12" width="4" height="1" />
            <rect x="12" y="15" width="4" height="1" />
            <rect x="12" y="13" width="1" height="2" />
            <rect x="15" y="13" width="1" height="2" />
            <rect x="6" y="13" width="1" height="1" />
            <rect x="11" y="13" width="1" height="1" />
            <rect x="16" y="13" width="1" height="1" />
          </g>
          {swarming && (
            <g opacity="0.28">
              <rect x="8" y="13" width="2" height="2" fill="#38BDF8" />
              <rect x="13" y="13" width="2" height="2" fill="#38BDF8" />
            </g>
          )}

        </g>

        {/* === FINGER ON LIPS: the forearm comes up from behind the laptop === */}
        {isShushing && (
          <>
            <rect x="9" y="19" width="6" height="2" fill={OUTLINE} />
            <rect x="10" y="19" width="4" height="2" fill={SKIN} />
            <rect x="12" y="20" width="2" height="1" fill={SKIN_SHADE} />
            <rect x="11" y="16" width="1" height="3" fill="#ffeadb" />
            <rect x="12" y="16" width="1" height="3" fill={SKIN_SHADE} />
          </>
        )}
      </svg>
    </span>
  )
}
