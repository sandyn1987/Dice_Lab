import { useId } from 'react'
import type { StockRotation } from '../game/board'

const options = [
  { value: 'fixed', label: '振った向きのまま' },
  { value: 'horizontal', label: '水平回転' },
  { value: 'manual', label: '上面・北面を指定' },
] as const

export function StockRotationField({ value, onChange }: { value: StockRotation; onChange: (value: StockRotation) => void }) {
  const id = useId()
  return (
    <div className="stock-rotation-field">
      <label htmlFor={id}>ストックの配置時の向き</label>
      <select id={id} value={value} onChange={(event) => {
        const option = options.find(({ value }) => value === event.target.value)
        if (option) onChange(option.value)
      }}>
        {options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
  )
}
