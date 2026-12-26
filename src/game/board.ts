import { directions, orientations, roll, steps } from './dice'
import type { Direction, Orientation } from './dice'
import { colors, pieceOn } from './pieces'
import type { Color, Piece } from './pieces'

export interface Position {
  readonly x: number
  readonly y: number
}

export interface Die extends Position {
  readonly id: string
  readonly color: Color
  readonly orientation: Orientation
  readonly fixed: boolean
}

export interface Settings {
  readonly carryPiece: boolean
  readonly faceDisplay: 'pips' | 'number'
}

export interface Board {
  readonly width: number
  readonly height: number
  readonly dice: readonly Die[]
  readonly pieces: readonly Piece[]
  readonly settings: Settings
}

export type BoardAction =
  | { type: 'placeDie'; id: string; position: Position; color: Color; orientation: Orientation }
  | { type: 'rollDie'; id: string; direction: Direction }
  | { type: 'removeDie'; id: string }
  | { type: 'colorDie'; id: string; color: Color }
  | { type: 'placePiece'; piece: Piece }
  | { type: 'movePiece'; id: string; dieId: string }
  | { type: 'editPiece'; id: string; label: string; color: Color }
  | { type: 'removePiece'; id: string }
  | { type: 'configure'; width: number; height: number; settings: Settings }

export const minSize = 3
export const maxSize = 10
export const maxPieceLabel = 16

export function createBoard(): Board {
  return { width: 6, height: 6, dice: [], pieces: [], settings: { carryPiece: false, faceDisplay: 'pips' } }
}

export function contains(board: Pick<Board, 'width' | 'height'>, { x, y }: Position): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < board.width && y >= 0 && y < board.height
}

export function dieAt(board: Board, { x, y }: Position): Die | undefined {
  return board.dice.find((die) => die.x === x && die.y === y)
}

export function diceOutside(board: Board, width: number, height: number): readonly Die[] {
  return board.dice.filter((die) => !contains({ width, height }, die))
}

export function rolledDie(board: Board, id: string, direction: Direction): Die | undefined {
  const die = board.dice.find((entry) => entry.id === id)
  if (!die || die.fixed || (!board.settings.carryPiece && pieceOn(board.pieces, id))) return

  const step = steps[direction]
  const position = { x: die.x + step.x, y: die.y + step.y }
  if (!contains(board, position) || dieAt(board, position)) return

  return { ...die, ...position, orientation: roll(die.orientation, direction) }
}

export function rollPreviews(board: Board, id: string) {
  return directions.flatMap((direction) => {
    const die = rolledDie(board, id, direction)
    return die ? [{ direction, die }] : []
  })
}

export function applyBoardAction(board: Board, action: BoardAction): Board {
  switch (action.type) {
    case 'placeDie': {
      const { id, position, color, orientation } = action
      const validOrientation = orientations.find((entry) =>
        entry.top === orientation.top && entry.bottom === orientation.bottom &&
        entry.north === orientation.north && entry.south === orientation.south &&
        entry.east === orientation.east && entry.west === orientation.west,
      )
      if (!id || !validOrientation || !colors.includes(color) || board.dice.some((die) => die.id === id) ||
          !contains(board, position) || dieAt(board, position)) return board
      const die = { id, x: position.x, y: position.y, color, orientation: validOrientation, fixed: false }
      return { ...board, dice: [...board.dice, die] }
    }
    case 'rollDie': {
      const die = rolledDie(board, action.id, action.direction)
      if (!die) return board
      return { ...board, dice: board.dice.map((entry) => entry.id === die.id ? die : entry) }
    }
    case 'removeDie':
      if (!board.dice.some((die) => die.id === action.id)) return board
      return {
        ...board,
        dice: board.dice.filter((die) => die.id !== action.id),
        pieces: board.pieces.filter((piece) => piece.dieId !== action.id),
      }
    case 'colorDie':
      if (!colors.includes(action.color) || !board.dice.some((die) => die.id === action.id && die.color !== action.color)) return board
      return { ...board, dice: board.dice.map((die) => die.id === action.id ? { ...die, color: action.color } : die) }
    case 'placePiece': {
      const { id, dieId, color, label } = action.piece
      const trimmed = label.trim()
      if (!id || !trimmed || trimmed.length > maxPieceLabel || !colors.includes(color) ||
          !board.dice.some((die) => die.id === dieId) || pieceOn(board.pieces, dieId) ||
          board.pieces.some((piece) => piece.id === id)) return board
      return { ...board, pieces: [...board.pieces, { id, dieId, color, label: trimmed }] }
    }
    case 'movePiece':
      if (!board.dice.some((die) => die.id === action.dieId) || pieceOn(board.pieces, action.dieId) ||
          !board.pieces.some((piece) => piece.id === action.id)) return board
      return { ...board, pieces: board.pieces.map((piece) => piece.id === action.id ? { ...piece, dieId: action.dieId } : piece) }
    case 'editPiece': {
      const label = action.label.trim()
      if (!label || label.length > maxPieceLabel || !colors.includes(action.color) ||
          !board.pieces.some((piece) => piece.id === action.id && (piece.label !== label || piece.color !== action.color))) return board
      return {
        ...board,
        pieces: board.pieces.map((piece) => piece.id === action.id ? { ...piece, label, color: action.color } : piece),
      }
    }
    case 'removePiece':
      if (!board.pieces.some((piece) => piece.id === action.id)) return board
      return { ...board, pieces: board.pieces.filter((piece) => piece.id !== action.id) }
    case 'configure': {
      const { width, height, settings } = action
      if (![width, height].every((size) => Number.isInteger(size) && size >= minSize && size <= maxSize)) return board
      const dice = board.dice.filter((die) => contains({ width, height }, die))
      const ids = new Set(dice.map((die) => die.id))
      return { width, height, settings: { ...settings }, dice, pieces: board.pieces.filter((piece) => ids.has(piece.dieId)) }
    }
  }
}
