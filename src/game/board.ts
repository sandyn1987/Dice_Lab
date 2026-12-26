import { directions, roll, steps, turnClockwise, validOrientation } from './dice'
import type { Direction, Orientation } from './dice'
import { isColor, pieceOn } from './pieces'
import type { Color, Piece, Player } from './pieces'

export interface Position {
  readonly x: number
  readonly y: number
}

export interface StockDie {
  readonly id: string
  readonly color: Color
  readonly orientation: Orientation
}

export interface Die extends Position, StockDie {
  readonly fixed: boolean
}

export const tileKinds = ['start', 'goal', 'base', 'obstacle'] as const
export type TileKind = typeof tileKinds[number]
export type TileStyle = Readonly<{ kind: TileKind; color: string; icon: string; label: string }>
export interface Tile extends Position, TileStyle {}

export const tileDefaults: Record<TileKind, TileStyle> = {
  start: { kind: 'start', color: '#c4e7fc', icon: '⚑', label: '' },
  goal: { kind: 'goal', color: '#ffe2a4', icon: '★', label: '' },
  base: { kind: 'base', color: '#d7cdf8', icon: '◆', label: '' },
  obstacle: { kind: 'obstacle', color: '#c5cddd', icon: '×', label: '' },
}

export type StockRotation = 'fixed' | 'horizontal' | 'manual'

export interface Settings {
  readonly carryPiece: boolean
  readonly faceDisplay: 'pips' | 'number'
  readonly stockRotation: StockRotation
}

export interface Board {
  readonly width: number
  readonly height: number
  readonly dice: readonly Die[]
  readonly pieces: readonly Piece[]
  readonly tiles: readonly Tile[]
  readonly stock: readonly StockDie[]
  readonly players: readonly Player[]
  readonly settings: Settings
}

export type BoardAction =
  | { type: 'placeDie'; id: string; position: Position; color: Color; orientation: Orientation }
  | { type: 'rollDie'; id: string; direction: Direction }
  | { type: 'turnDie'; id: string }
  | { type: 'removeDie'; id: string }
  | { type: 'colorDie'; id: string; color: Color }
  | { type: 'fixDie'; id: string; fixed: boolean }
  | { type: 'setTile'; position: Position; tile: TileStyle | null }
  | { type: 'addStock'; dice: readonly StockDie[] }
  | { type: 'placeStock'; id: string; position: Position; turns: number; orientation?: Orientation }
  | { type: 'discardStock'; id?: string }
  | { type: 'replaceDice'; dice: readonly Die[] }
  | { type: 'clearPieces' }
  | { type: 'clearBoard' }
  | { type: 'placePiece'; piece: Piece }
  | { type: 'movePiece'; id: string; dieId: string }
  | { type: 'editPiece'; id: string; label: string; color: Color }
  | { type: 'removePiece'; id: string }
  | { type: 'configure'; width: number; height: number; settings: Settings }

export const minSize = 3
export const maxSize = 10
export const maxPieceLabel = 16
export const maxTileLabel = 24
export const maxTileIcon = 12
export const maxStock = 200
export const maxRollCount = 100

export function createBoard(): Board {
  return {
    width: 6, height: 6, dice: [], pieces: [], tiles: [], stock: [], players: [],
    settings: { carryPiece: false, faceDisplay: 'pips', stockRotation: 'fixed' },
  }
}

export function validTileStyle(tile: TileStyle): boolean {
  return tileKinds.includes(tile.kind) && /^#[\da-f]{6}$/i.test(tile.color) &&
    tile.icon.length <= maxTileIcon && tile.label.length <= maxTileLabel
}

export function contains(board: Pick<Board, 'width' | 'height'>, { x, y }: Position): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < board.width && y >= 0 && y < board.height
}

export function dieAt(board: Board, { x, y }: Position): Die | undefined {
  return board.dice.find((die) => die.x === x && die.y === y)
}

export function tileAt(board: Board, { x, y }: Position): Tile | undefined {
  return board.tiles.find((tile) => tile.x === x && tile.y === y)
}

export function canPlaceDie(board: Board, position: Position): boolean {
  return contains(board, position) && tileAt(board, position)?.kind !== 'obstacle' && !dieAt(board, position)
}

export function stockOrientation(die: StockDie, settings: Settings, turns: number, manual?: Orientation): Orientation {
  if (settings.stockRotation === 'manual') return validOrientation(manual) ?? die.orientation
  let orientation = die.orientation
  if (settings.stockRotation === 'horizontal' && Number.isInteger(turns) && turns >= 0 && turns < 4) {
    for (let turn = 0; turn < turns; turn++) orientation = turnClockwise(orientation)
  }
  return orientation
}

export function rotationBlockedBy(board: Board, die: Die): 'fixed' | 'piece' | undefined {
  if (die.fixed) return 'fixed'
  if (!board.settings.carryPiece && pieceOn(board.pieces, die.id)) return 'piece'
}

export function diceOutside(board: Board, width: number, height: number): readonly Die[] {
  return board.dice.filter((die) => !contains({ width, height }, die))
}

export function rolledDie(board: Board, id: string, direction: Direction): Die | undefined {
  const die = board.dice.find((entry) => entry.id === id)
  if (!die || rotationBlockedBy(board, die)) return

  const step = steps[direction]
  const position = { x: die.x + step.x, y: die.y + step.y }
  if (!canPlaceDie(board, position)) return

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
      const physical = validOrientation(orientation)
      if (!id || !physical || !isColor(color) || [...board.dice, ...board.stock].some((die) => die.id === id) ||
          !canPlaceDie(board, position)) return board
      const die = { id, x: position.x, y: position.y, color, orientation: physical, fixed: false }
      return { ...board, dice: [...board.dice, die] }
    }
    case 'rollDie': {
      const die = rolledDie(board, action.id, action.direction)
      if (!die) return board
      return { ...board, dice: board.dice.map((entry) => entry.id === die.id ? die : entry) }
    }
    case 'turnDie': {
      const die = board.dice.find((entry) => entry.id === action.id)
      if (!die || rotationBlockedBy(board, die)) return board
      const turned = { ...die, orientation: turnClockwise(die.orientation) }
      return { ...board, dice: board.dice.map((entry) => entry === die ? turned : entry) }
    }
    case 'removeDie':
      if (!board.dice.some((die) => die.id === action.id)) return board
      return {
        ...board,
        dice: board.dice.filter((die) => die.id !== action.id),
        pieces: board.pieces.filter((piece) => piece.dieId !== action.id),
      }
    case 'colorDie':
      if (!isColor(action.color) || !board.dice.some((die) => die.id === action.id && die.color !== action.color)) return board
      return { ...board, dice: board.dice.map((die) => die.id === action.id ? { ...die, color: action.color } : die) }
    case 'fixDie':
      if (!board.dice.some((die) => die.id === action.id && die.fixed !== action.fixed)) return board
      return { ...board, dice: board.dice.map((die) => die.id === action.id ? { ...die, fixed: action.fixed } : die) }
    case 'setTile': {
      const { position, tile } = action
      if (!contains(board, position) || (tile && !validTileStyle(tile)) ||
          (tile?.kind === 'obstacle' && dieAt(board, position))) return board
      const previous = tileAt(board, position)
      if ((!previous && !tile) || (previous && tile && previous.kind === tile.kind &&
          previous.color === tile.color && previous.icon === tile.icon && previous.label === tile.label)) return board
      const tiles = board.tiles.filter((entry) => entry !== previous)
      if (tile) tiles.push({ ...tile, x: position.x, y: position.y })
      return { ...board, tiles }
    }
    case 'addStock': {
      if (!action.dice.length || action.dice.length > maxRollCount || board.stock.length + action.dice.length > maxStock) return board
      const ids = new Set([...board.dice, ...board.stock].map(({ id }) => id))
      for (const die of action.dice) {
        if (!die.id || ids.has(die.id) || !isColor(die.color) || !validOrientation(die.orientation)) return board
        ids.add(die.id)
      }
      return { ...board, stock: [...board.stock, ...action.dice] }
    }
    case 'placeStock': {
      const die = board.stock.find(({ id }) => id === action.id)
      if (!die) return board
      if (board.settings.stockRotation === 'manual' && action.orientation !== undefined && !validOrientation(action.orientation)) return board
      const remaining = { ...board, stock: board.stock.filter((entry) => entry !== die) }
      const placed = applyBoardAction(remaining, {
        type: 'placeDie', id: die.id, position: action.position, color: die.color,
        orientation: stockOrientation(die, board.settings, action.turns, action.orientation),
      })
      return placed === remaining ? board : placed
    }
    case 'discardStock': {
      const stock = action.id === undefined ? [] : board.stock.filter(({ id }) => id !== action.id)
      return stock.length === board.stock.length ? board : { ...board, stock }
    }
    case 'replaceDice': {
      if (!action.dice.length) return board
      let next: Board = { ...board, dice: [], pieces: [] }
      for (const die of action.dice) {
        const placed = applyBoardAction(next, {
          type: 'placeDie', id: die.id, position: die, color: die.color, orientation: die.orientation,
        })
        if (placed === next) return board
        next = placed
      }
      return next
    }
    case 'clearPieces':
      return board.pieces.length ? { ...board, pieces: [] } : board
    case 'clearBoard':
      return board.dice.length || board.pieces.length || board.tiles.length || board.stock.length
        ? { ...board, dice: [], pieces: [], tiles: [], stock: [] } : board
    case 'placePiece': {
      const { id, dieId, color, label } = action.piece
      const trimmed = label.trim()
      if (!id || !trimmed || trimmed.length > maxPieceLabel || !isColor(color) ||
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
      if (!label || label.length > maxPieceLabel || !isColor(action.color) ||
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
      if (width === board.width && height === board.height && settings.carryPiece === board.settings.carryPiece &&
          settings.faceDisplay === board.settings.faceDisplay && settings.stockRotation === board.settings.stockRotation) return board
      return {
        ...board, width, height, settings: { ...settings }, dice,
        pieces: board.pieces.filter((piece) => ids.has(piece.dieId)),
        tiles: board.tiles.filter((tile) => contains({ width, height }, tile)),
      }
    }
  }
}
