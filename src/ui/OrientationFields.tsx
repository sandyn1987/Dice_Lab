import { useId } from 'react'
import { faces, orientations } from '../game/dice'
import type { Orientation } from '../game/dice'

export function OrientationFields({ orientation, onChange }: { orientation: Orientation; onChange: (value: Orientation) => void }) {
  const id = useId()
  const candidates = orientations.filter(({ top }) => top === orientation.top)
  return (
    <div className="field-pair">
      <div>
        <label htmlFor={`${id}-top`}>上面</label>
        <select id={`${id}-top`} value={orientation.top} onChange={(event) => {
          const next = orientations.filter(({ top }) => top === Number(event.target.value))
          onChange(next.find(({ north }) => north === orientation.north) ?? next[0])
        }}>{faces.map((face) => <option key={face}>{face}</option>)}</select>
      </div>
      <div>
        <label htmlFor={`${id}-north`}>北面</label>
        <select id={`${id}-north`} value={orientation.north} onChange={(event) => {
          const next = candidates.find(({ north }) => north === Number(event.target.value))
          if (next) onChange(next)
        }}>{candidates.map(({ north }) => north).sort((a, b) => a - b).map((face) => <option key={face}>{face}</option>)}</select>
      </div>
    </div>
  )
}
