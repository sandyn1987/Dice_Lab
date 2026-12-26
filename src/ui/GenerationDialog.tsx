import { useState } from 'react'
import { baseOrientation } from '../game/dice'
import type { Orientation } from '../game/dice'
import type { Color } from '../game/pieces'
import { Dialog } from './Dialogs'
import { Palette } from './DiceFace'
import { OrientationFields } from './OrientationFields'

export interface GenerationOptions {
  count: number
  color: Color
  orientation: Orientation | null
  seed: string
}

export function GenerationDialog({ capacity, onClose, onGenerate }: {
  capacity: number; onClose: () => void; onGenerate: (options: GenerationOptions) => void
}) {
  const [count, setCount] = useState(String(Math.min(6, capacity)))
  const [color, setColor] = useState<Color>('white')
  const [random, setRandom] = useState(true)
  const [orientation, setOrientation] = useState(baseOrientation)
  const [seed, setSeed] = useState('')
  const canGenerate = Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= capacity

  return (
    <Dialog title="初期盤面を生成" onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (canGenerate) onGenerate({ count: Number(count), color, orientation: random ? null : orientation, seed: seed.trim() })
      }}>
        <p>{capacity ? `障害物を除いた ${capacity} マスから配置先を抽選します。` : '障害物のないマスを用意してください。'}</p>
        <label>配置する個数<input type="number" min="1" max={Math.max(1, capacity)} required value={count} onChange={(event) => setCount(event.target.value)} /></label>
        <Palette label="生成するサイコロの色" value={color} onChange={setColor} />
        <div>
          <label htmlFor="generation-orientation">生成時の向き</label>
          <select id="generation-orientation" value={random ? 'random' : 'fixed'} onChange={(event) => setRandom(event.target.value === 'random')}>
            <option value="random">すべてランダム</option><option value="fixed">上面と北面を指定</option>
          </select>
        </div>
        {!random && <OrientationFields orientation={orientation} onChange={setOrientation} />}
        <label>乱数シード<input maxLength={100} value={seed} onChange={(event) => setSeed(event.target.value)} placeholder="空欄で毎回抽選" /></label>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>キャンセル</button>
          <button type="submit" className="button primary" disabled={!canGenerate}>生成</button>
        </div>
      </form>
    </Dialog>
  )
}
