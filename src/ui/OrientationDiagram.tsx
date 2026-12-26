import type { Orientation } from '../game/dice'
import type { Color } from '../game/pieces'
import { DiceFace } from './DiceFace'

const faces = [
  ['top', '上面'], ['north', '北'], ['west', '西'], ['east', '東'], ['south', '南'], ['bottom', '下面'],
] as const

export function OrientationDiagram({ orientation, color, label = 'サイコロの6面' }: {
  orientation: Orientation; color: Color; label?: string
}) {
  return (
    <div className="orientation-grid" role="group" aria-label={label}>
      {faces.map(([face, name]) => (
        <div className={`orientation-face orientation-${face}`} key={face}>
          <DiceFace color={color} value={orientation[face]} numeric />
          <span>{name}<span className="visually-hidden"> {orientation[face]}</span></span>
        </div>
      ))}
    </div>
  )
}
