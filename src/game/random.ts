import { canPlaceDie, maxRollCount, maxStock } from './board'
import type { Board, Die, Position, StockDie } from './board'
import { orientations } from './dice'
import type { Orientation } from './dice'
import type { Color } from './pieces'

const uint32Range = 2 ** 32

// A seeded source for reproducing scenarios across sessions.
export function seededRandom(seed: string): () => number {
  let state = 2166136261
  for (let index = 0; index < seed.length; index++) {
    state = Math.imul(state ^ seed.charCodeAt(index), 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return ((bits ^ (bits >>> 14)) >>> 0) / uint32Range
  }
}

function randomIndex(size: number, random: () => number): number {
  // Exclude the partial bucket so each index has the same number of inputs.
  const limit = uint32Range - uint32Range % size
  let value: number
  do {
    value = Math.floor(random() * uint32Range)
  } while (value >= limit)
  return value % size
}

export function randomOrientation(random: () => number): Orientation {
  return orientations[randomIndex(orientations.length, random)]
}

export function idSequence(prefix: string, entries: readonly { id: string }[]): () => string {
  const used = new Set(entries.map(({ id }) => id))
  let number = 1
  return () => {
    let id: string
    do { id = `${prefix}-${number++}` } while (used.has(id))
    return id
  }
}

export function rollStock(board: Board, count: number, color: Color, random: () => number): readonly StockDie[] {
  if (!Number.isInteger(count) || count < 1 || count > maxRollCount || board.stock.length + count > maxStock) return []
  const nextId = idSequence('die', [...board.dice, ...board.stock])
  return Array.from({ length: count }, () => ({ id: nextId(), color, orientation: randomOrientation(random) }))
}

export function generationPositions(board: Board): readonly Position[] {
  const empty = { ...board, dice: [] }
  return Array.from({ length: board.width * board.height }, (_, index) => ({
    x: index % board.width,
    y: Math.floor(index / board.width),
  })).filter((position) => canPlaceDie(empty, position))
}

export function generateDice(
  board: Board, count: number, color: Color, orientation: Orientation | null, random: () => number,
): readonly Die[] {
  const positions = [...generationPositions(board)]
  if (!Number.isInteger(count) || count < 1 || count > positions.length) return []
  const nextId = idSequence('die', board.stock)
  return Array.from({ length: count }, (_, index) => {
    const swap = index + randomIndex(positions.length - index, random)
    const chosen = positions[swap]
    positions[swap] = positions[index]
    positions[index] = chosen
    return { ...positions[index], id: nextId(), color, orientation: orientation ?? randomOrientation(random), fixed: false }
  })
}
