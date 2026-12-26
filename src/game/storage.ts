import { contains, maxPieceLabel, maxSize, maxStock, maxTileIcon, maxTileLabel, minSize, validTileStyle } from './board'
import type { Board, Die, Settings, StockDie, Tile } from './board'
import { validOrientation } from './dice'
import { isColor } from './pieces'
import type { Piece, Player } from './pieces'
import type { Session } from './history'

const schemaVersion = 1
const autoKey = 'dice-lab.autosave'
const libraryKey = 'dice-lab.saved-boards'
export const maxSaveName = 40
export const maxImportBytes = 1024 * 1024

type StoragePort = { getItem(key: string): string | null; setItem(key: string, value: string): void }
export type SavedBoard = Readonly<{ name: string; board: Board }>

function invalid(field: string): never {
  throw new Error(`${field}のデータが正しくありません。`)
}

function object(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return invalid(field)
  return value as Record<string, unknown>
}

function list(value: unknown, max: number, field: string): unknown[] {
  if (!Array.isArray(value) || value.length > max) return invalid(field)
  return value
}

function string(value: unknown, max: number, field: string, required = false): string {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) return invalid(field)
  return value
}

function integer(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return invalid(field)
  return value
}

function unique<T>(items: readonly T[], key: (entry: T) => string, field: string): Set<string> {
  const keys = new Set(items.map(key))
  if (keys.size !== items.length) return invalid(field)
  return keys
}

function parse(text: string): unknown {
  try { return JSON.parse(text) as unknown } catch { throw new Error('JSON の形式が正しくありません。') }
}

function versioned(input: unknown): Record<string, unknown> {
  const value = object(input, '保存')
  if (value.schemaVersion !== schemaVersion) throw new Error('対応していない保存データのバージョンです。')
  return value
}

function readDie(value: Record<string, unknown>, field: string): StockDie {
  const id = string(value.id, 100, field, true)
  const orientation = validOrientation(value.orientation)
  if (!orientation || !isColor(value.color)) return invalid(field)
  return { id, orientation, color: value.color }
}

function readSettings(input: unknown): Settings {
  const { carryPiece, faceDisplay, stockRotation } = object(input, '設定')
  if (typeof carryPiece !== 'boolean' || (faceDisplay !== 'pips' && faceDisplay !== 'number') ||
      (stockRotation !== 'fixed' && stockRotation !== 'horizontal' && stockRotation !== 'manual')) return invalid('設定')
  return { carryPiece, faceDisplay, stockRotation }
}

function readBoard(input: unknown): Board {
  const value = object(input, '盤面')
  const width = integer(value.width, '列数')
  const height = integer(value.height, '行数')
  const size = { width, height }
  if (width < minSize || width > maxSize || height < minSize || height > maxSize) return invalid('盤面サイズ')

  const tiles = list(value.tiles, width * height, '特殊マス').map((entry): Tile => {
    const tile = object(entry, '特殊マス')
    const position = { x: integer(tile.x, '特殊マス'), y: integer(tile.y, '特殊マス') }
    const kind = tile.kind
    if (kind !== 'start' && kind !== 'goal' && kind !== 'base' && kind !== 'obstacle') return invalid('特殊マス')
    const result: Tile = {
      ...position, kind, color: string(tile.color, 7, '特殊マス', true),
      icon: string(tile.icon, maxTileIcon, '特殊マス'), label: string(tile.label, maxTileLabel, '特殊マス'),
    }
    if (!contains(size, position) || !validTileStyle(result)) return invalid('特殊マス')
    return result
  })
  const positionKey = ({ x, y }: { x: number; y: number }) => `${x},${y}`
  unique(tiles, positionKey, '特殊マスの座標')
  const obstacles = new Set(tiles.filter(({ kind }) => kind === 'obstacle').map(positionKey))

  const dice = list(value.dice, width * height, 'サイコロ').map((entry): Die => {
    const die = object(entry, 'サイコロ')
    const position = { x: integer(die.x, 'サイコロ'), y: integer(die.y, 'サイコロ') }
    if (!contains(size, position) || obstacles.has(positionKey(position)) || typeof die.fixed !== 'boolean') return invalid('サイコロ')
    return { ...readDie(die, 'サイコロ'), ...position, fixed: die.fixed }
  })
  unique(dice, positionKey, 'サイコロの座標')
  const diceIds = unique(dice, ({ id }) => id, 'サイコロのID')

  const stock = list(value.stock, maxStock, 'ストック').map((entry) => readDie(object(entry, 'ストック'), 'ストック'))
  unique([...dice, ...stock], ({ id }) => id, 'サイコロとストックのID')

  const pieces = list(value.pieces, dice.length, 'コマ').map((entry): Piece => {
    const { id, dieId, label, color } = object(entry, 'コマ')
    if (typeof dieId !== 'string' || !diceIds.has(dieId) || !isColor(color)) return invalid('コマ')
    return { id: string(id, 100, 'コマ', true), dieId, label: string(label, maxPieceLabel, 'コマ', true), color }
  })
  unique(pieces, ({ id }) => id, 'コマのID')
  unique(pieces, ({ dieId }) => dieId, 'コマの配置')

  const players = list(value.players, 100, 'プレイヤー').map((entry): Player => {
    const { id, name, color, score, ap } = object(entry, 'プレイヤー')
    if (!isColor(color)) return invalid('プレイヤー')
    return {
      id: string(id, 100, 'プレイヤー', true), name: string(name, 100, 'プレイヤー', true), color,
      score: integer(score, '得点'), ap: integer(ap, 'AP'),
    }
  })
  unique(players, ({ id }) => id, 'プレイヤーのID')

  return { ...size, dice, stock, pieces, tiles, players, settings: readSettings(value.settings) }
}

export function exportBoard(board: Board): string {
  return JSON.stringify({ schemaVersion, board }, null, 2)
}

export function importBoard(text: string): Board {
  return readBoard(versioned(parse(text)).board)
}

export function loadAutoSave(storage: StoragePort): Session | null {
  const text = storage.getItem(autoKey)
  if (text === null) return null
  const value = versioned(parse(text))
  return { board: readBoard(value.board), initialBoard: readBoard(value.initialBoard) }
}

export function writeAutoSave(storage: StoragePort, session: Session): void {
  storage.setItem(autoKey, JSON.stringify({ schemaVersion, ...session }))
}

export function readLibrary(storage: StoragePort): readonly SavedBoard[] {
  const text = storage.getItem(libraryKey)
  if (text === null) return []
  const items = list(versioned(parse(text)).entries, Number.MAX_SAFE_INTEGER, '保存一覧').map((entry) => {
    const { name, board } = object(entry, '保存済み盤面')
    return { name: string(name, maxSaveName, '保存名', true), board: readBoard(board) }
  })
  unique(items, ({ name }) => name, '保存名')
  return items
}

export function saveNamedBoard(storage: StoragePort, name: string, board: Board, overwrite = false): boolean {
  const trimmed = string(name.trim(), maxSaveName, '保存名', true)
  const entries = readLibrary(storage)
  const previous = entries.find((entry) => entry.name === trimmed)
  if (previous && !overwrite) return false
  const updated = [{ name: trimmed, board }, ...entries.filter((entry) => entry !== previous)]
  storage.setItem(libraryKey, JSON.stringify({ schemaVersion, entries: updated }))
  return true
}
