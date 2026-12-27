import light1 from '../../assets/art/light-1.webp'
import light2 from '../../assets/art/light-2.webp'
import valley from '../../assets/art/valley.webp'
import valleyOpen from '../../assets/art/valley-open.webp'

const SPARKS = Array.from({ length: 9 }, (_, i) => ({ left: `${8 + ((i * 37) % 86)}%`, animationDelay: `${-1.7 * i}s`, animationDuration: `${8 + ((i * 5) % 7)}s` }))

/** The moving valley, behind the first screens and behind the open vault. `open` is the one behind the
    open vault: its left side is lighter, because the sidebar has no panel. `sparks` rise from the forest.
    Decorative: it is never the only sign of anything, and it stands still when someone asks for less motion. */
export function Scene({ open, sparks, className = '' }: { open?: boolean; sparks?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={`scene ${open ? 'scene-open' : ''} ${className}`}>
      <img src={open ? valleyOpen : valley} alt="" className="scene-land" />
      <img src={light2} alt="" className="scene-wave-2" />
      <img src={light1} alt="" className="scene-wave" />
      {sparks && SPARKS.map((style) => <span key={style.left} className="spark" style={style} />)}
    </div>
  )
}
