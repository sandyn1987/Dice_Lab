import { useRef, useState } from 'react'
import { applyBoardAction, createBoard, diceOutside, dieAt, maxPieceLabel, rollPreviews } from './game/board'
import type { BoardAction, Position } from './game/board'
import { baseOrientation, faces, orientations } from './game/dice'
import type { Face } from './game/dice'
import { pieceOn } from './game/pieces'
import type { Color } from './game/pieces'
import { BoardGrid, coordinateLabel } from './ui/BoardGrid'
import { Details } from './ui/Details'
import { DiceFace, Palette } from './ui/DiceFace'
import { Dialog, SettingsDialog } from './ui/Dialogs'

const modes = [
  { id: 'place', label: '配置', icon: '+', hint: '空きマスを押してサイコロを配置します。' },
  { id: 'roll', label: '回転', icon: '↻', hint: 'サイコロを選び、回転先のマスを押します。' },
  { id: 'remove', label: '除去', icon: '−', hint: '取り除くサイコロを押します。' },
  { id: 'piece', label: 'コマ', icon: '●', hint: 'サイコロを押してコマを配置・選択します。' },
] as const
type Mode = (typeof modes)[number]['id']

type Confirmation = { title: string; message: string; button: string; apply: () => void }

export default function App() {
  const [board, setBoard] = useState(createBoard)
  const [mode, setMode] = useState<Mode>('place')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [color, setColor] = useState<Color>('white')
  const [orientation, setOrientation] = useState(baseOrientation)
  const [pieceColor, setPieceColor] = useState<Color>('purple')
  const [pieceLabel, setPieceLabel] = useState('')
  const [message, setMessage] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const nextId = useRef({ die: 1, piece: 1 })

  const selected = board.dice.find((die) => die.id === selectedId)
  const selectedPiece = selected && pieceOn(board.pieces, selected.id)
  const previews = mode === 'roll' && selected ? rollPreviews(board, selected.id) : []
  const currentMode = modes.find((tool) => tool.id === mode)!

  function dispatch(action: BoardAction) {
    setBoard((current) => applyBoardAction(current, action))
  }

  function chooseMode(nextMode: Mode) {
    if (nextMode === mode) return
    setMode(nextMode)
    setSelectedId(null)
    setMessage('')
  }

  function clickCell(position: Position) {
    const die = dieAt(board, position)
    const location = coordinateLabel(position)
    setMessage('')

    switch (mode) {
      case 'place': {
        if (die) {
          setSelectedId(die.id)
          setMessage(`${location} にはサイコロがあります。`)
          return
        }
        const id = `die-${nextId.current.die++}`
        dispatch({ type: 'placeDie', id, position, color, orientation })
        setSelectedId(id)
        setMessage(`${location} にサイコロを配置しました。`)
        return
      }
      case 'roll': {
        if (die) {
          setSelectedId(die.id === selectedId ? null : die.id)
          return
        }
        const preview = previews.find(({ die }) => die.x === position.x && die.y === position.y)
        if (selected && preview) {
          dispatch({ type: 'rollDie', id: selected.id, direction: preview.direction })
          setMessage(`${location} に回転しました。上面は ${preview.die.orientation.top} です。`)
        }
        return
      }
      case 'remove': {
        if (!die) return
        const remove = () => {
          dispatch({ type: 'removeDie', id: die.id })
          if (selectedId === die.id) setSelectedId(null)
          setMessage(`${location} のサイコロを除去しました。`)
        }
        if (pieceOn(board.pieces, die.id)) {
          setConfirmation({ title: 'サイコロを除去しますか？', message: `${location} のサイコロと、その上のコマが除去されます。`, button: '除去', apply: remove })
        } else remove()
        return
      }
      case 'piece': {
        if (!die) return
        const piece = pieceOn(board.pieces, die.id)
        if (piece) {
          setSelectedId(die.id === selectedId ? null : die.id)
        } else if (selectedPiece) {
          dispatch({ type: 'movePiece', id: selectedPiece.id, dieId: die.id })
          setSelectedId(die.id)
          setMessage(`${selectedPiece.label} を ${location} に移動しました。`)
        } else {
          const number = nextId.current.piece++
          const label = pieceLabel.trim() || `P${number}`
          dispatch({ type: 'placePiece', piece: { id: `piece-${number}`, dieId: die.id, color: pieceColor, label } })
          setMessage(`${location} に ${label} を配置しました。`)
        }
      }
    }
  }

  function configure(action: Extract<BoardAction, { type: 'configure' }>) {
    const outside = diceOutside(board, action.width, action.height)
    const pieces = outside.filter((die) => pieceOn(board.pieces, die.id)).length
    const apply = () => {
      dispatch(action)
      if (outside.some((die) => die.id === selectedId)) setSelectedId(null)
      setMessage('設定を適用しました。')
    }
    setSettingsOpen(false)
    if (outside.length) {
      setConfirmation({
        title: '盤面を縮小しますか？',
        message: `新しい盤面の外にあるサイコロ ${outside.length} 個とコマ ${pieces} 個が除去されます。`,
        button: '縮小', apply,
      })
    } else apply()
  }

  let boardHint: string = currentMode.hint
  if (mode === 'roll' && selected) {
    if (selectedPiece && !board.settings.carryPiece) boardHint = 'このサイコロにはコマが乗っているため回転できません。'
    else boardHint = previews.length ? '点線で示したマスを押すと、その方向に転がします。' : 'このサイコロには回転できる空きマスがありません。'
  }
  if (mode === 'piece' && selectedPiece) boardHint = '移動先のサイコロを押します。別のコマを押すと選択が切り替わります。'

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark"><DiceFace value={5} color="white" /></span>
            <div><h1>Dice Lab</h1><p>ボードゲーム検証ツール</p></div>
          </div>
          <button type="button" className="button settings-button" onClick={() => setSettingsOpen(true)}><span aria-hidden="true">⚙</span>設定</button>
        </div>
      </header>

      <main className="workspace">
        <section className="panel tool-panel" aria-labelledby="tool-heading">
          <h2 id="tool-heading">操作ツール</h2>
          <div className="tool-buttons" role="group" aria-label="操作モード">
            {modes.map((tool) => (
              <button key={tool.id} type="button" aria-pressed={mode === tool.id} onClick={() => chooseMode(tool.id)}>
                <span className={`tool-icon icon-${tool.id}`} aria-hidden="true">{tool.icon}</span>{tool.label}
              </button>
            ))}
          </div>
          {(mode === 'place' || mode === 'piece') && <details className="tool-options" open>
            <summary>{currentMode.label}オプション</summary>
            <div className="panel-body">
              {mode === 'place' && (
                <>
                  <Palette label="サイコロの色" value={color} onChange={setColor} />
                  <div className="field-pair">
                    <div>
                      <label htmlFor="placement-top">上面</label>
                      <select id="placement-top" value={orientation.top} onChange={(event) => {
                        const top = Number(event.target.value) as Face
                        const candidates = orientations.filter((entry) => entry.top === top)
                        setOrientation(candidates.find((entry) => entry.north === orientation.north) ?? candidates[0])
                      }}>{faces.map((face) => <option key={face}>{face}</option>)}</select>
                    </div>
                    <div>
                      <label htmlFor="placement-north">北面</label>
                      <select id="placement-north" value={orientation.north} onChange={(event) => {
                        const north = Number(event.target.value)
                        const next = orientations.find((entry) => entry.top === orientation.top && entry.north === north)
                        if (next) setOrientation(next)
                      }}>{faces.filter((face) => face !== orientation.top && face + orientation.top !== 7).map((face) => <option key={face}>{face}</option>)}</select>
                    </div>
                  </div>
                  <div className="placement-sample"><DiceFace value={orientation.top} color={color} numeric={board.settings.faceDisplay === 'number'} /><span>配置時の上面</span></div>
                </>
              )}
              {mode === 'piece' && (selectedPiece ? (
                <div className="piece-selection"><p className="muted">選択中：{selectedPiece.label}</p><button type="button" className="button" onClick={() => { setSelectedId(null); setMessage('') }}>コマの選択を解除</button></div>
              ) : (
                <>
                  <Palette label="新しいコマの色" value={pieceColor} onChange={setPieceColor} />
                  <label>名前・識別番号<input value={pieceLabel} onChange={(event) => setPieceLabel(event.target.value)} placeholder="空欄で自動採番" maxLength={maxPieceLabel} /></label>
                </>
              ))}
            </div>
          </details>}
        </section>

        <section className="panel board-panel" aria-labelledby="board-heading">
          <div className="board-heading">
            <div><h2 id="board-heading">盤面</h2><p>{board.width} × {board.height} マス</p></div>
            <div className="board-counts"><span>サイコロ <strong>{board.dice.length}</strong></span><span>コマ <strong>{board.pieces.length}</strong></span></div>
          </div>
          <div className="board-surface"><BoardGrid board={board} selectedId={selected?.id ?? null} previews={previews} onCellClick={clickCell} /></div>
          <div className="board-footer">
            <p><span className="hint-icon" aria-hidden="true">i</span>{boardHint}</p>
            <p className="notice" aria-live="polite">{message}</p>
          </div>
        </section>

        <Details die={selected} piece={selectedPiece} dispatch={dispatch} />
      </main>

      {settingsOpen && <SettingsDialog board={board} onClose={() => setSettingsOpen(false)} onApply={configure} />}
      {confirmation && (
        <Dialog title={confirmation.title} onClose={() => setConfirmation(null)}>
          <p>{confirmation.message}</p>
          <div className="dialog-actions">
            <button type="button" className="button" onClick={() => setConfirmation(null)}>キャンセル</button>
            <button type="button" className="button danger" onClick={() => { confirmation.apply(); setConfirmation(null) }}>{confirmation.button}</button>
          </div>
        </Dialog>
      )}
    </>
  )
}
