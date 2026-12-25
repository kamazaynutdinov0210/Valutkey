import light1 from '../../assets/art/light-1.webp'
import light2 from '../../assets/art/light-2.webp'
import valley from '../../assets/art/valley.webp'
import valleySide from '../../assets/art/valley-side.webp'

const SPARKS = Array.from({ length: 9 }, (_, i) => ({ left: `${8 + ((i * 37) % 86)}%`, animationDelay: `${-1.7 * i}s`, animationDuration: `${8 + ((i * 5) % 7)}s` }))

/** The moving valley. `side` is the upright picture, which fades out at the top. `sparks` rise from its forest.
    Decorative: it is never the only sign of anything, and it stands still when someone asks for less motion. */
export function Scene({ side, sparks, className = '' }: { side?: boolean; sparks?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={`scene ${side ? 'scene-side' : ''} ${className}`}>
      <img src={side ? valleySide : valley} alt="" className="scene-land" />
      <img src={light2} alt="" className="scene-wave-2" />
      <img src={light1} alt="" className="scene-wave" />
      {sparks && SPARKS.map((style) => <span key={style.left} className="spark" style={style} />)}
    </div>
  )
}

/** A faint band of the same light in the corner behind a screen. */
export function CornerLight() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed right-0 top-0 -z-10 hidden h-[26rem] w-[44rem] max-w-[60vw] overflow-hidden opacity-30 md:block">
      <img src={light2} alt="" className="corner-light absolute -right-10 -top-24 w-full max-w-none" />
    </div>
  )
}
