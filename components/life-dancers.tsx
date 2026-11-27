import "./life-dancers.css"

// Peanuts gang dancing at the foot of /life ("Linus and Lucy", A Charlie Brown Christmas).
// Transparent animated WebPs with a thin white outline so the black ink reads on a dark page.
// Users who prefer reduced motion get a still first frame instead.
const DANCERS = [
  { src: "snoopy", w: 238 },
  { src: "linus-sally", w: 343 },
  { src: "frieda", w: 249 },
  { src: "purple-dress-girl", w: 246 },
  { src: "orange-shirt-boy", w: 156 },
] as const

const H = 248

export function LifeDancers() {
  return (
    <div className="life-dancers" aria-hidden="true">
      {DANCERS.map(({ src, w }) => (
        <picture key={src}>
          <source media="(prefers-reduced-motion: reduce)" srcSet={`/life/dancers/${src}-still.webp`} />
          <img
            className="life-dancer"
            src={`/life/dancers/${src}.webp`}
            alt=""
            width={w}
            height={H}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </picture>
      ))}
    </div>
  )
}
