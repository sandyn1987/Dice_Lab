import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { dieAt, tileAt } from '../game/board'
import type { Board, Position, rollPreviews } from '../game/board'
import { pieceOn } from '../game/pieces'
import { colorLabels, DiceFace } from './DiceFace'
import { tileLabels } from './tileLabels'

const columns = 'ABCDEFGHIJ'
const keySteps: Record<string, Position> = {
  ArrowUp: { x: 0, y: -1 }, ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 },
}

export function coordinateLabel({ x, y }: Position) {
  return `${columns[x]}${y + 1}`
}

interface Props {
  board: Board
  selectedId: string | null
  selectedTile?: Position
  previews: ReturnType<typeof rollPreviews>
  onCellClick: (position: Position) => void
}

export function BoardGrid({ board, selectedId, selectedTile, previews, onCellClick }: Props) {
  const [focusCell, setFocusCell] = useState<Position>({ x: 0, y: 0 })
  const cells = useRef<Array<HTMLButtonElement | null>>([])
  const focusX = Math.min(focusCell.x, board.width - 1)
  const focusY = Math.min(focusCell.y, board.height - 1)

  function moveFocus(event: KeyboardEvent, { x, y }: Position) {
    const step = keySteps[event.key]
    if (!step) return
    event.preventDefault()
    const column = Math.max(0, Math.min(board.width - 1, x + step.x))
    const row = Math.max(0, Math.min(board.height - 1, y + step.y))
    cells.current[row * board.width + column]?.focus()
  }

  return (
    <div className="board-coordinates" style={{ '--columns': board.width, '--rows': board.height } as CSSProperties}>
      <div className="column-labels" aria-hidden="true">
        {Array.from(columns.slice(0, board.width), (column) => <span key={column}>{column}</span>)}
      </div>
      <div className="row-labels" aria-hidden="true">
        {Array.from({ length: board.height }, (_, index) => <span key={index}>{index + 1}</span>)}
      </div>
      <div className="board-grid" role="group" aria-label="盤面">
        {Array.from({ length: board.width * board.height }, (_, index) => {
          const position = { x: index % board.width, y: Math.floor(index / board.width) }
          const { x, y } = position
          const coordinate = coordinateLabel(position)
          const die = dieAt(board, position)
          const tile = tileAt(board, position)
          const piece = die && pieceOn(board.pieces, die.id)
          const preview = previews.find((entry) => entry.die.x === x && entry.die.y === y)
          const face = die ?? preview?.die
          const selected = (!!die && die.id === selectedId) || (selectedTile?.x === x && selectedTile.y === y)
          const contentLabel = die
            ? `${colorLabels[die.color]}サイコロ、上面${die.orientation.top}${die.fixed ? '、固定中' : ''}${piece ? `、コマ ${piece.label}` : ''}`
            : preview ? `回転先、上面${preview.die.orientation.top}` : tile?.kind === 'obstacle' ? '' : '空き'
          const description = [
            contentLabel,
            tile && `${tileLabels[tile.kind]}${tile.label ? ` ${tile.label}` : ''}`,
            selected && '選択中',
          ].filter(Boolean).join('、')

          return (
            <button
              type="button" key={coordinate} ref={(element) => { cells.current[index] = element }}
              className={`cell${tile ? ` tile-${tile.kind}` : ''}${piece ? ' with-piece' : ''}${selected ? ' selected' : ''}${preview ? ' preview' : ''}`}
              style={tile ? { '--tile-color': tile.color } as CSSProperties : undefined}
              aria-label={`${coordinate} ${description}`}
              tabIndex={x === focusX && y === focusY ? 0 : -1}
              onFocus={() => setFocusCell(position)} onKeyDown={(event) => moveFocus(event, position)}
              onClick={() => onCellClick(position)}
            >
              {face && <DiceFace value={face.orientation.top} color={face.color} numeric={board.settings.faceDisplay === 'number'} />}
              {die?.fixed && <span className="lock-marker" aria-hidden="true">▣</span>}
              {piece && <span className={`piece-marker color-${piece.color}`} aria-hidden="true">{Array.from(piece.label).slice(0, 2).join('')}</span>}
              {tile && <span className={`tile-marker${face ? ' with-face' : ''}`} aria-hidden="true">
                {tile.icon && <span>{tile.icon}</span>}
                <span className="tile-name">{tile.label || tileLabels[tile.kind]}</span>
              </span>}
              {!face && !tile && <span className="cell-dot" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
