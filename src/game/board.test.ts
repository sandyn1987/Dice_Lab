import { describe, expect, it } from 'vitest'
import { applyBoardAction, createBoard, diceOutside, dieAt, rollPreviews } from './board'
import type { Board } from './board'
import { baseOrientation } from './dice'

function placeDie(board: Board, id: string, x: number, y: number) {
  return applyBoardAction(board, { type: 'placeDie', id, position: { x, y }, color: 'white', orientation: baseOrientation })
}

const withDie = () => placeDie(createBoard(), 'first', 1, 0)
const withPiece = (board: Board) => applyBoardAction(board, {
  type: 'placePiece', piece: { id: 'piece', dieId: 'first', color: 'blue', label: ' A ' },
})

describe('盤面操作', () => {
  it('重複、盤外、鏡像の面配置を拒否する', () => {
    const board = withDie()
    expect(placeDie(board, 'other', 1, 0)).toBe(board)
    expect(placeDie(board, 'other', 6, 0)).toBe(board)
    expect(placeDie(board, 'first', 3, 3)).toBe(board)
    expect(applyBoardAction(board, {
      type: 'placeDie', id: 'other', position: { x: 2, y: 2 }, color: 'red',
      orientation: { ...baseOrientation, east: baseOrientation.west, west: baseOrientation.east },
    })).toBe(board)
  })

  it('盤外、使用中のマス、固定サイコロの回転を拒否する', () => {
    const board = placeDie(withDie(), 'second', 2, 0)
    expect(applyBoardAction(board, { type: 'rollDie', id: 'first', direction: 'north' })).toBe(board)
    expect(applyBoardAction(board, { type: 'rollDie', id: 'first', direction: 'east' })).toBe(board)
    expect(rollPreviews(board, 'first').map(({ direction }) => direction)).toEqual(['south', 'west'])

    const fixed = { ...board, dice: board.dice.map((die) => ({ ...die, fixed: true })) }
    expect(rollPreviews(fixed, 'first')).toEqual([])
    expect(applyBoardAction(fixed, { type: 'rollDie', id: 'first', direction: 'south' })).toBe(fixed)
  })

  it('回転プレビューと実際の位置・6面が一致する', () => {
    const board = withDie()
    expect(rollPreviews(board, 'first')).toHaveLength(3)
    for (const { direction, die } of rollPreviews(board, 'first')) {
      const rolled = applyBoardAction(board, { type: 'rollDie', id: 'first', direction })
      expect(dieAt(rolled, die)).toEqual(die)
      expect(dieAt(rolled, { x: 1, y: 0 })).toBeUndefined()
    }
    expect(board.dice[0].orientation).toEqual(baseOrientation)
  })

  it('コマが乗っている場合は設定に従って回転を判定する', () => {
    const board = withPiece(withDie())
    expect(rollPreviews(board, 'first')).toEqual([])
    expect(applyBoardAction(board, { type: 'rollDie', id: 'first', direction: 'south' })).toBe(board)
    const carry = { ...board, settings: { ...board.settings, carryPiece: true } }
    const rolled = applyBoardAction(carry, { type: 'rollDie', id: 'first', direction: 'south' })
    expect(rolled.dice[0].y).toBe(1)
    expect(rolled.pieces).toEqual(board.pieces)
    expect(applyBoardAction(rolled, { type: 'removeDie', id: 'first' }).pieces).toEqual([])
  })

  it('コマを配置・編集・移動・除去でき、複数のコマが重ならない', () => {
    const board = withPiece(placeDie(withDie(), 'second', 5, 5))
    expect(board.pieces[0].label).toBe('A')
    const anotherPiece = { id: 'other', dieId: 'first', label: 'B', color: 'yellow' } as const
    expect(applyBoardAction(board, { type: 'placePiece', piece: anotherPiece })).toBe(board)
    expect(applyBoardAction(board, { type: 'placePiece', piece: { ...anotherPiece, dieId: 'missing' } })).toBe(board)
    const updated = applyBoardAction(board, { type: 'editPiece', id: 'piece', label: 'C', color: 'green' })
    const moved = applyBoardAction(updated, { type: 'movePiece', id: 'piece', dieId: 'second' })
    expect(moved.pieces).toEqual([{ id: 'piece', dieId: 'second', color: 'green', label: 'C' }])
    expect(applyBoardAction(moved, { type: 'removePiece', id: 'piece' }).pieces).toEqual([])
  })

  it('独立した行列サイズで盤外のデータのみ取り除く', () => {
    const board = withPiece(placeDie(placeDie(createBoard(), 'first', 5, 4), 'second', 0, 0))
    const action = { type: 'configure', width: 4, height: 8, settings: board.settings } as const
    expect(diceOutside(board, 4, 8).map(({ id }) => id)).toEqual(['first'])
    expect(applyBoardAction(board, action)).toMatchObject({ width: 4, height: 8, dice: [{ id: 'second' }], pieces: [] })
    expect(applyBoardAction(board, { ...action, width: 2 })).toBe(board)
    expect(applyBoardAction(board, { ...action, height: 11 })).toBe(board)
    expect(applyBoardAction(board, { type: 'colorDie', id: 'first', color: 'purple' }).dice[0].color).toBe('purple')
  })
})
