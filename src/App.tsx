import { useEffect, useEffectEvent, useState } from 'react'
import { contains, diceOutside, dieAt, maxPieceLabel, rollPreviews, rotationBlockedBy, stockOrientation, tileAt } from './game/board'
import type { Board, BoardAction, Position, StockRotation, TileStyle } from './game/board'
import { baseOrientation, turnClockwise } from './game/dice'
import type { Orientation } from './game/dice'
import { pieceOn } from './game/pieces'
import type { Color } from './game/pieces'
import { generateDice, generationPositions, idSequence, rollStock, seededRandom } from './game/random'
import { BoardGrid, coordinateLabel } from './ui/BoardGrid'
import { Details } from './ui/Details'
import { DiceFace, Palette } from './ui/DiceFace'
import { Dialog, SettingsDialog } from './ui/Dialogs'
import type { ResetMode } from './ui/Dialogs'
import { FilesDialog } from './ui/FilesDialog'
import { GenerationDialog } from './ui/GenerationDialog'
import type { GenerationOptions } from './ui/GenerationDialog'
import { OrientationDiagram } from './ui/OrientationDiagram'
import { OrientationFields } from './ui/OrientationFields'
import { StockPanel } from './ui/StockPanel'
import { StockRotationField } from './ui/StockRotationField'
import { TileTool } from './ui/TileTool'
import { useBoardSession } from './ui/useBoardSession'

const modes = [
  { id: 'place', label: '配置', icon: '+', hint: '空きマスを押してサイコロを配置します。' },
  { id: 'roll', label: '回転', icon: '↻', hint: 'サイコロを選び、回転先のマスを押します。' },
  { id: 'remove', label: '除去', icon: '−', hint: '取り除くサイコロを押します。' },
  { id: 'piece', label: 'コマ', icon: '●', hint: 'サイコロを押してコマを配置・選択します。' },
  { id: 'tile', label: '特殊マス', icon: '◇', hint: '属性を設定するマスを選びます。' },
  { id: 'fix', label: '固定', icon: '▣', hint: 'サイコロを押すたびに固定・解除を切り替えます。' },
] as const
type Mode = (typeof modes)[number]['id']

type Confirmation = { title: string; message: string; button: string; apply: () => void }

export default function App() {
  const { board, storageError, dispatch, load, restore, canUndo, canRedo, undo, redo } = useBoardSession()
  const [mode, setMode] = useState<Mode>('place')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [color, setColor] = useState<Color>('white')
  const [orientation, setOrientation] = useState(baseOrientation)
  const [pieceColor, setPieceColor] = useState<Color>('purple')
  const [pieceLabel, setPieceLabel] = useState('')
  const [selectedTile, setSelectedTile] = useState<Position>()
  const [stockSelection, setStockSelection] = useState<{ id: string; turns: number; orientation?: Orientation }>()
  const [message, setMessage] = useState('')
  const [panel, setPanel] = useState<'settings' | 'generate' | 'save' | 'load' | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  const selected = board.dice.find((die) => die.id === selectedId)
  const selectedPiece = selected && pieceOn(board.pieces, selected.id)
  const stockDie = board.stock.find(({ id }) => id === stockSelection?.id)
  const stockFace = stockSelection && stockDie && stockOrientation(stockDie, board.settings, stockSelection.turns, stockSelection.orientation)
  const previews = mode === 'roll' && selected ? rollPreviews(board, selected.id) : []
  const rotationBlock = selected && rotationBlockedBy(board, selected)
  const currentMode = modes.find((tool) => tool.id === mode)!

  function clearSelection() {
    setSelectedId(null)
    setSelectedTile(undefined)
    setStockSelection(undefined)
  }

  function stepHistory(forward: boolean) {
    if (forward ? !canRedo : !canUndo) return
    if (forward) redo()
    else undo()
    clearSelection()
    setMessage(forward ? '操作をやり直しました。' : '操作を取り消しました。')
  }

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (panel || confirmation || event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return
    if (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.closest('input, textarea, select'))) return
    const key = event.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    event.preventDefault()
    stepHistory(key === 'y' || event.shiftKey)
  })

  useEffect(() => {
    const handle = (event: KeyboardEvent) => onShortcut(event)
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])

  function chooseMode(nextMode: Mode) {
    if (nextMode === mode) return
    setMode(nextMode)
    clearSelection()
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
        if (tileAt(board, position)?.kind === 'obstacle') {
          setMessage(`${location} は障害物のため配置できません。`)
          return
        }
        const id = stockDie?.id ?? idSequence('die', [...board.dice, ...board.stock])()
        if (stockDie && stockSelection) {
          dispatch({ type: 'placeStock', id, position, turns: stockSelection.turns, orientation: stockSelection.orientation })
          setStockSelection(undefined)
        } else dispatch({ type: 'placeDie', id, position, color, orientation })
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
          const id = idSequence('piece', board.pieces)()
          const label = pieceLabel.trim() || `P${id.slice('piece-'.length)}`
          dispatch({ type: 'placePiece', piece: { id, dieId: die.id, color: pieceColor, label } })
          setMessage(`${location} に ${label} を配置しました。`)
        }
        return
      }
      case 'tile':
        setSelectedTile(position)
        setSelectedId(die?.id ?? null)
        return
      case 'fix': {
        if (!die) return
        dispatch({ type: 'fixDie', id: die.id, fixed: !die.fixed })
        setSelectedId(die.id)
        setMessage(`${location} のサイコロを${die.fixed ? '固定解除' : '固定'}しました。`)
      }
    }
  }

  function turnSelected() {
    if (!selected || rotationBlock) return
    dispatch({ type: 'turnDie', id: selected.id })
    setMessage(`${coordinateLabel(selected)} で時計回りに90°回転しました。`)
  }

  function configure(action: Extract<BoardAction, { type: 'configure' }>) {
    const outside = diceOutside(board, action.width, action.height)
    const pieces = outside.filter((die) => pieceOn(board.pieces, die.id)).length
    const tiles = board.tiles.filter((tile) => !contains(action, tile)).length
    const apply = () => {
      dispatch(action)
      if (outside.some((die) => die.id === selectedId)) setSelectedId(null)
      if (selectedTile && !contains(action, selectedTile)) setSelectedTile(undefined)
      if (stockSelection && action.settings.stockRotation !== board.settings.stockRotation) {
        setStockSelection({ id: stockSelection.id, turns: 0 })
      }
      setMessage('設定を適用しました。')
    }
    setPanel(null)
    if (outside.length || tiles) {
      setConfirmation({
        title: '盤面を縮小しますか？',
        message: `新しい盤面の外にあるサイコロ ${outside.length} 個、コマ ${pieces} 個、特殊マス ${tiles} 個が除去されます。`,
        button: '縮小', apply,
      })
    } else apply()
  }

  function setTile(tile: TileStyle | null) {
    if (!selectedTile) return
    if (tile?.kind === 'obstacle' && dieAt(board, selectedTile)) {
      setMessage('障害物にするには、そのマスのサイコロを先に移動または除去してください。')
      return
    }
    dispatch({ type: 'setTile', position: selectedTile, tile })
    setMessage(`${coordinateLabel(selectedTile)} の属性を設定しました。`)
  }

  function selectStock(id: string) {
    setMode('place')
    setSelectedId(null)
    setSelectedTile(undefined)
    setStockSelection(stockSelection?.id === id ? undefined : { id, turns: 0 })
    setMessage('')
  }

  function changeStockRotation(stockRotation: StockRotation) {
    dispatch({ type: 'configure', width: board.width, height: board.height, settings: { ...board.settings, stockRotation } })
    setStockSelection((current) => current && { id: current.id, turns: 0 })
  }

  function editStockOrientation(orientation: Orientation) {
    setStockSelection((current) => current && { ...current, orientation })
  }

  function turnStock() {
    if (!stockFace) return
    if (board.settings.stockRotation === 'manual') editStockOrientation(turnClockwise(stockFace))
    else if (board.settings.stockRotation === 'horizontal') {
      setStockSelection((current) => current && { ...current, turns: (current.turns + 1) % 4 })
    }
  }

  function discardStock(id?: string) {
    const apply = () => {
      dispatch({ type: 'discardStock', id })
      if (!id || id === stockSelection?.id) setStockSelection(undefined)
      setMessage(id ? 'ストックのサイコロを破棄しました。' : 'ストックを空にしました。')
    }
    if (id) apply()
    else setConfirmation({ title: 'ストックを全破棄しますか？', message: `${board.stock.length} 個のサイコロをストックから取り除きます。`, button: '全破棄', apply })
  }

  function generate(options: GenerationOptions) {
    const apply = () => {
      const random = options.seed ? seededRandom(options.seed) : Math.random
      const dice = generateDice(board, options.count, options.color, options.orientation, random)
      dispatch({ type: 'replaceDice', dice }, true)
      clearSelection()
      setMessage(`サイコロ ${dice.length} 個の初期盤面を生成しました。`)
    }
    setPanel(null)
    if (board.dice.length || board.pieces.length) {
      setConfirmation({ title: '初期盤面を生成しますか？', message: '盤面上のサイコロとコマを取り除き、新しいサイコロを配置します。', button: '生成', apply })
    } else apply()
  }

  function reset(target: ResetMode) {
    setPanel(null)
    const changes = {
      pieces: ['コマをすべて消去しますか？', '盤面上のコマをすべて取り除きます。', '全消去'],
      board: ['盤面を消去しますか？', 'サイコロ、コマ、特殊マス、ストックをすべて消去します。', '全消去'],
      initial: ['初期状態に戻しますか？', '最後に生成または読み込んだ盤面に戻します。どちらも行っていない場合は、最初の空盤面に戻ります。', '戻す'],
    } as const
    const [title, message, button] = changes[target]
    setConfirmation({
      title, message, button,
      apply: () => {
        if (target === 'initial') restore()
        else dispatch({ type: target === 'pieces' ? 'clearPieces' : 'clearBoard' })
        clearSelection()
        setMessage(target === 'initial' ? '初期状態に戻しました。' : '消去しました。')
      },
    })
  }

  function loadBoard(next: Board, name: string) {
    const apply = () => {
      load(next)
      clearSelection()
      setMessage(`「${name}」を読み込みました。`)
    }
    setPanel(null)
    if (board.dice.length || board.pieces.length || board.tiles.length || board.stock.length || board.players.length) {
      setConfirmation({ title: '盤面を読み込みますか？', message: `現在の盤面を「${name}」の内容で置き換えます。`, button: '読み込む', apply })
    } else apply()
  }

  let boardHint: string = currentMode.hint
  if (mode === 'roll' && selected) {
    if (rotationBlock === 'fixed') boardHint = 'このサイコロは固定されているため回転できません。'
    else if (rotationBlock === 'piece') boardHint = 'このサイコロにはコマが乗っているため回転できません。'
    else boardHint = previews.length ? '点線のマスへ転がすか、その場で向きを変えられます。' : 'その場で向きを変えられます。転がせる空きマスはありません。'
  }
  if (mode === 'piece' && selectedPiece) boardHint = '移動先のサイコロを押します。別のコマを押すと選択が切り替わります。'
  if (mode === 'place' && stockDie) boardHint = '空きマスを押して選択中のストックを配置します。'

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-mark"><DiceFace value={5} color="white" /></span>
            <div><h1>Dice Lab</h1><p>ボードゲーム検証ツール</p></div>
          </div>
          <div className="top-actions" role="group" aria-label="盤面の管理">
            <div className="history-actions">
              <button type="button" className="button history-button" aria-label="元に戻す" title="元に戻す (Ctrl+Z)" disabled={!canUndo} onClick={() => stepHistory(false)}>↶</button>
              <button type="button" className="button history-button" aria-label="やり直す" title="やり直す (Ctrl+Shift+Z)" disabled={!canRedo} onClick={() => stepHistory(true)}>↷</button>
            </div>
            <button type="button" className="button" onClick={() => setPanel('save')}>保存</button>
            <button type="button" className="button" onClick={() => setPanel('load')}>読み込み</button>
            <button type="button" className="button settings-button" onClick={() => setPanel('settings')}><span aria-hidden="true">⚙</span>設定</button>
          </div>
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
          {(mode === 'place' || mode === 'piece' || (mode === 'tile' && selectedTile)) && <details className="tool-options" open>
            <summary>{currentMode.label}オプション</summary>
            <div className="panel-body">
              {mode === 'place' && (stockDie && stockFace ? (
                <div className="placement-options">
                  <div className="placement-controls">
                    <StockRotationField value={board.settings.stockRotation} onChange={changeStockRotation} />
                    {board.settings.stockRotation === 'manual' && <OrientationFields orientation={stockFace} onChange={editStockOrientation} />}
                    <div className="placement-actions">
                      {board.settings.stockRotation !== 'fixed' && <button type="button" className="button" onClick={turnStock}>水平回転 90°</button>}
                      <button type="button" className="button" onClick={() => setStockSelection(undefined)}>選択解除</button>
                    </div>
                  </div>
                  <div className="placement-orientation">
                    <p>配置時の6面</p>
                    <OrientationDiagram orientation={stockFace} color={stockDie.color} label="配置時の6面" />
                  </div>
                </div>
              ) : (
                <div className="placement-options">
                  <div className="placement-controls">
                    <Palette label="サイコロの色" value={color} onChange={setColor} />
                    <OrientationFields orientation={orientation} onChange={setOrientation} />
                  </div>
                  <div className="placement-orientation">
                    <p>配置時の6面</p>
                    <OrientationDiagram orientation={orientation} color={color} label="配置時の6面" />
                  </div>
                </div>
              ))}
              {mode === 'piece' && (selectedPiece ? (
                <div className="piece-selection"><p className="muted">選択中：{selectedPiece.label}</p><button type="button" className="button" onClick={() => { setSelectedId(null); setMessage('') }}>コマの選択を解除</button></div>
              ) : (
                <>
                  <Palette label="新しいコマの色" value={pieceColor} onChange={setPieceColor} />
                  <label>名前・識別番号<input value={pieceLabel} onChange={(event) => setPieceLabel(event.target.value)} placeholder="空欄で自動採番" maxLength={maxPieceLabel} /></label>
                </>
              ))}
              {mode === 'tile' && selectedTile && <TileTool key={coordinateLabel(selectedTile)} position={selectedTile} tile={tileAt(board, selectedTile)} onApply={setTile} />}
            </div>
          </details>}
        </section>

        <section className="panel board-panel" aria-labelledby="board-heading">
          <div className="board-heading">
            <div><h2 id="board-heading">盤面</h2><p>{board.width} × {board.height} マス</p></div>
            <div className="board-counts"><span>サイコロ <strong>{board.dice.length}</strong></span><span>コマ <strong>{board.pieces.length}</strong></span></div>
            {mode === 'roll' && (
              <div className="board-turn">
                <button type="button" className="button primary" onClick={turnSelected} disabled={!selected || !!rotationBlock}>その場で90°回転</button>
              </div>
            )}
          </div>
          <div className="board-surface"><BoardGrid board={board} selectedId={selected?.id ?? null} selectedTile={selectedTile} previews={previews} onCellClick={clickCell} /></div>
          <div className="board-footer">
            <p><span className="hint-icon" aria-hidden="true">i</span>{boardHint}</p>
            <p className="notice" aria-live="polite">{message}</p>
            {storageError && <p className="error-message" role="alert">{storageError}</p>}
          </div>
        </section>

        <aside className="side-panels" aria-label="ストックと選択内容">
          <StockPanel dice={board.stock} numeric={board.settings.faceDisplay === 'number'} selectedId={stockDie?.id}
            onRoll={(count, color) => {
              const dice = rollStock(board, count, color, Math.random)
              if (!dice.length) return
              dispatch({ type: 'addStock', dice })
              setMessage(`サイコロ ${dice.length} 個を振りました。`)
            }} onSelect={selectStock} onDiscard={discardStock} onGenerate={() => setPanel('generate')} />
          <Details die={selected} piece={selectedPiece} dispatch={dispatch} />
        </aside>
      </main>

      {panel === 'settings' && <SettingsDialog board={board} onClose={() => setPanel(null)} onApply={configure} onReset={reset} />}
      {panel === 'generate' && <GenerationDialog capacity={generationPositions(board).length} onClose={() => setPanel(null)} onGenerate={generate} />}
      {(panel === 'save' || panel === 'load') && <FilesDialog key={panel} mode={panel} board={board}
        onClose={() => setPanel(null)} onLoad={loadBoard} onSaved={(name) => {
          setPanel(null)
          setMessage(`「${name}」を保存しました。`)
        }} />}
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
