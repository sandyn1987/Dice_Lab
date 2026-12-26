import { useState } from 'react'
import { maxRollCount, maxStock } from '../game/board'
import type { StockDie } from '../game/board'
import { colors } from '../game/pieces'
import type { Color } from '../game/pieces'
import { colorLabels, DiceFace } from './DiceFace'

export function StockPanel({ dice, numeric, selectedId, onRoll, onSelect, onDiscard, onGenerate }: {
  dice: readonly StockDie[]; numeric: boolean; selectedId?: string;
  onRoll: (count: number, color: Color) => void; onSelect: (id: string) => void;
  onDiscard: (id?: string) => void; onGenerate: () => void;
}) {
  const [count, setCount] = useState('1')
  const [color, setColor] = useState<Color>('white')
  const limit = Math.min(maxRollCount, maxStock - dice.length)
  const canRoll = Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= limit

  return (
    <details className="panel stock-panel" open>
      <summary>ストック <span className="coordinate-tag">{dice.length}</span></summary>
      <div className="panel-body stock-body">
        <form className="roll-form" onSubmit={(event) => { event.preventDefault(); if (canRoll) onRoll(Number(count), color) }}>
          <label>振る個数<input type="number" min="1" max={Math.max(1, limit)} step="1" required value={count} onChange={(event) => setCount(event.target.value)} /></label>
          <div>
            <label htmlFor="stock-color">生成色</label>
            <select id="stock-color" value={color} onChange={(event) => {
              const selected = colors.find((color) => color === event.target.value)
              if (selected) setColor(selected)
            }}>{colors.map((color) => <option key={color} value={color}>{colorLabels[color]}</option>)}</select>
          </div>
          <button type="submit" className="button primary" disabled={!canRoll}>振る</button>
        </form>
        <p className="muted">{limit ? `あと ${maxStock - dice.length} 個追加できます。` : 'ストックが上限に達しました。'}</p>
        {dice.length > 0 && (
          <>
            <ul className="stock-list" aria-label="ストック内のサイコロ">
              {dice.map((die, index) => (
                <li key={die.id} className="stock-item">
                  <button type="button" className="stock-choice" aria-pressed={selectedId === die.id} onClick={() => onSelect(die.id)}>
                    <DiceFace value={die.orientation.top} color={die.color} numeric={numeric} />
                    <span>{index + 1}. 上 {die.orientation.top}・北 {die.orientation.north}</span>
                  </button>
                  <button type="button" className="stock-discard" aria-label={`ストック ${index + 1} を破棄`} onClick={() => onDiscard(die.id)}>×</button>
                </li>
              ))}
            </ul>
            <button type="button" className="button danger-text" onClick={() => onDiscard()}>ストックを全破棄</button>
          </>
        )}
        <button type="button" className="button" onClick={onGenerate}>初期盤面を生成</button>
      </div>
    </details>
  )
}
