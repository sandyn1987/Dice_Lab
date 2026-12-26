import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { maxSize, minSize } from '../game/board'
import type { Board, BoardAction } from '../game/board'

export type ResetMode = 'pieces' | 'board' | 'initial'

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const element = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = element.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog ref={element} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }}>
      <h2 id="dialog-title">{title}</h2>
      {children}
    </dialog>
  )
}

interface SettingsProps {
  board: Board
  onClose: () => void
  onApply: (action: Extract<BoardAction, { type: 'configure' }>) => void
  onReset: (mode: ResetMode) => void
}

export function SettingsDialog({ board, onClose, onApply, onReset }: SettingsProps) {
  const [width, setWidth] = useState(board.width)
  const [height, setHeight] = useState(board.height)
  const [settings, setSettings] = useState(board.settings)
  const sizes = Array.from({ length: maxSize - minSize + 1 }, (_, index) => minSize + index)

  return (
    <Dialog title="設定" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); onApply({ type: 'configure', width, height, settings }) }}>
        <div className="field-pair">
          <div>
            <label htmlFor="board-width">列数</label>
            <select id="board-width" value={width} onChange={(event) => setWidth(Number(event.target.value))}>
              {sizes.map((size) => <option key={size}>{size}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="board-height">行数</label>
            <select id="board-height" value={height} onChange={(event) => setHeight(Number(event.target.value))}>
              {sizes.map((size) => <option key={size}>{size}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="face-display">サイコロの表示</label>
          <select id="face-display" value={settings.faceDisplay} onChange={(event) => setSettings({ ...settings, faceDisplay: event.target.value === 'number' ? 'number' : 'pips' })}>
            <option value="pips">サイコロの目</option><option value="number">数字</option>
          </select>
        </div>
        <div>
          <label htmlFor="carry-piece">コマが乗ったサイコロ</label>
          <select id="carry-piece" value={settings.carryPiece ? 'carry' : 'block'} onChange={(event) => setSettings({ ...settings, carryPiece: event.target.value === 'carry' })}>
            <option value="block">回転不可</option><option value="carry">コマと一緒に回転</option>
          </select>
        </div>
        <div>
          <label htmlFor="stock-rotation">ストックの配置時の向き</label>
          <select id="stock-rotation" value={settings.stockRotation} onChange={(event) => setSettings({ ...settings, stockRotation: event.target.value === 'horizontal' ? 'horizontal' : 'fixed' })}>
            <option value="fixed">向き固定</option><option value="horizontal">水平回転可能</option>
          </select>
        </div>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>キャンセル</button>
          <button type="submit" className="button primary">適用</button>
        </div>
      </form>
      <div className="reset-controls">
        <h3>リセット</h3>
        <button type="button" className="button danger-text" disabled={!board.pieces.length} onClick={() => onReset('pieces')}>コマを全消去</button>
        <button type="button" className="button danger-text" disabled={!board.dice.length && !board.stock.length && !board.tiles.length} onClick={() => onReset('board')}>盤面を全消去</button>
        <button type="button" className="button" onClick={() => onReset('initial')}>初期状態に戻す</button>
      </div>
    </Dialog>
  )
}
