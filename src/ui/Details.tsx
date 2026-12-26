import { useState } from 'react'
import { maxPieceLabel } from '../game/board'
import type { BoardAction, Die } from '../game/board'
import type { Piece } from '../game/pieces'
import { coordinateLabel } from './BoardGrid'
import { DiceFace, Palette } from './DiceFace'

const orientationFaces = [
  ['top', '上面'], ['north', '北'], ['west', '西'], ['east', '東'], ['south', '南'], ['bottom', '下面'],
] as const

function PieceEditor({ piece, dispatch }: { piece: Piece; dispatch: (action: BoardAction) => void }) {
  const [label, setLabel] = useState(piece.label)
  const [color, setColor] = useState(piece.color)

  return (
    <form className="piece-editor" onSubmit={(event) => {
      event.preventDefault()
      setLabel(label.trim())
      dispatch({ type: 'editPiece', id: piece.id, label, color })
    }}>
      <label>コマの名前・識別番号<input value={label} maxLength={maxPieceLabel} onChange={(event) => setLabel(event.target.value)} required /></label>
      <Palette label="コマの色" value={color} onChange={setColor} />
      <div className="editor-actions">
        <button className="button primary" type="submit" disabled={!label.trim() || (label.trim() === piece.label && color === piece.color)}>更新</button>
        <button className="button danger-text" type="button" onClick={() => dispatch({ type: 'removePiece', id: piece.id })}>コマを除去</button>
      </div>
    </form>
  )
}

export function Details({ die, piece, dispatch }: { die?: Die; piece?: Piece; dispatch: (action: BoardAction) => void }) {
  return (
    <details className="panel detail-panel" open>
      <summary>選択内容{die && <span className="coordinate-tag">{coordinateLabel(die)}{die.fixed && '・固定'}</span>}</summary>
      <div className="panel-body">
        {die ? (
          <>
            <div className="orientation-grid">
              {orientationFaces.map(([face, name]) => (
                <div className={`orientation-face orientation-${face}`} key={face}>
                  <DiceFace color={die.color} value={die.orientation[face]} numeric />
                  <span>{name}<span className="visually-hidden"> {die.orientation[face]}</span></span>
                </div>
              ))}
            </div>
            <Palette label="配置済みの色" value={die.color} onChange={(color) => dispatch({ type: 'colorDie', id: die.id, color })} />
            {piece && <PieceEditor key={piece.id} piece={piece} dispatch={dispatch} />}
          </>
        ) : <div className="empty-detail"><DiceFace value={5} color="white" /><p>サイコロを配置するか、回転ツールで選択してください。</p></div>}
      </div>
    </details>
  )
}
