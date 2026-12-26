import type { Face } from '../game/dice'
import { colors } from '../game/pieces'
import type { Color } from '../game/pieces'

const pipPositions: Record<Face, readonly number[]> = {
  1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9],
}

export const colorLabels: Record<Color, string> = {
  white: '白', blue: '青', red: '赤', green: '緑', yellow: '黄', purple: '紫',
}

export function DiceFace({ value, color, numeric = false }: { value: Face; color: Color; numeric?: boolean }) {
  return (
    <span className={`die-face color-${color}${numeric ? ' die-number' : ''}`} aria-hidden="true">
      {numeric ? value : pipPositions[value].map((position) => (
        <span className="pip" key={position} style={{ gridArea: `${Math.ceil(position / 3) + 1} / ${(position - 1) % 3 + 2}` }} />
      ))}
    </span>
  )
}

export function Palette({ label, value, onChange }: { label: string; value: Color; onChange: (color: Color) => void }) {
  return (
    <fieldset className="palette">
      <legend>{label}</legend>
      <div className="swatches">
        {colors.map((color) => (
          <button
            type="button" key={color} className={`swatch color-${color}`} aria-pressed={value === color}
            aria-label={`${label}：${colorLabels[color]}`} title={colorLabels[color]} onClick={() => onChange(color)}
          ><span aria-hidden="true" /></button>
        ))}
      </div>
    </fieldset>
  )
}
