import { describe, expect, it } from 'vitest'
import { applyBoardAction, createBoard, dieAt, rollPreviews, tileAt, tileDefaults } from './board'
import type { Board } from './board'
import { baseOrientation, orientations, turnClockwise } from './dice'
import { historyLimit, initializeHistory, record, redo, undo } from './history'
import { generateDice, randomOrientation, rollStock, seededRandom } from './random'

const first = { x: 0, y: 0 }
const east = { x: 1, y: 0 }
const obstacle = (board: Board) => applyBoardAction(board, { type: 'setTile', position: east, tile: tileDefaults.obstacle })

describe('特殊マスと固定', () => {
  it('障害物に対する配置・ストック配置・回転を拒否する', () => {
    const board = obstacle(createBoard())
    const place = { type: 'placeDie', id: 'die-1', color: 'white', orientation: baseOrientation } as const
    expect(applyBoardAction(board, { ...place, position: east })).toBe(board)
    const stock = rollStock(board, 1, 'white', () => 0)
    const stocked = applyBoardAction(board, { type: 'addStock', dice: stock })
    expect(applyBoardAction(stocked, { type: 'placeStock', id: stock[0].id, position: east, turns: 0 })).toBe(stocked)
    const placed = applyBoardAction(board, { ...place, position: first })
    expect(rollPreviews(placed, 'die-1').map(({ direction }) => direction)).toEqual(['south'])
    expect(applyBoardAction(placed, { type: 'rollDie', id: 'die-1', direction: 'east' })).toBe(placed)
    expect(applyBoardAction(placed, { type: 'setTile', position: first, tile: tileDefaults.obstacle })).toBe(placed)
  })

  it('その他の特殊マスへ回転でき、固定解除で回転先が復活する', () => {
    const board = applyBoardAction(createBoard(), { type: 'setTile', position: east, tile: { ...tileDefaults.goal, label: '終点' } })
    const placed = applyBoardAction(board, { type: 'placeDie', id: 'd', position: first, color: 'white', orientation: baseOrientation })
    const fixed = applyBoardAction(placed, { type: 'fixDie', id: 'd', fixed: true })
    expect(rollPreviews(fixed, 'd')).toEqual([])
    const released = applyBoardAction(fixed, { type: 'fixDie', id: 'd', fixed: false })
    const rolled = applyBoardAction(released, { type: 'rollDie', id: 'd', direction: 'east' })
    expect(dieAt(rolled, east)?.id).toBe('d')
    expect(tileAt(rolled, east)?.label).toBe('終点')
    expect(tileAt(applyBoardAction(rolled, { type: 'setTile', position: east, tile: null }), east)).toBeUndefined()
  })

  it('隣接する行き先がなくても、同じ位置で時計回りに6面を更新する', () => {
    const eastBlocked = obstacle(createBoard())
    const board = applyBoardAction(eastBlocked, { type: 'setTile', position: { x: 0, y: 1 }, tile: tileDefaults.obstacle })
    const placed = applyBoardAction(board, { type: 'placeDie', id: 'd', position: first, color: 'red', orientation: baseOrientation })
    expect(rollPreviews(placed, 'd')).toEqual([])
    const turned = applyBoardAction(placed, { type: 'turnDie', id: 'd' })
    expect(dieAt(turned, first)).toEqual({
      ...placed.dice[0], orientation: { top: 1, bottom: 6, north: 4, east: 2, south: 3, west: 5 },
    })
  })

  it('その場での回転にも固定とコマの回転制限を適用する', () => {
    const placed = applyBoardAction(createBoard(), { type: 'placeDie', id: 'd', position: first, color: 'blue', orientation: baseOrientation })
    const fixed = applyBoardAction(placed, { type: 'fixDie', id: 'd', fixed: true })
    const action = { type: 'turnDie', id: 'd' } as const
    expect(applyBoardAction(fixed, action)).toBe(fixed)
    const occupied = applyBoardAction(placed, { type: 'placePiece', piece: { id: 'p', dieId: 'd', color: 'white', label: 'A' } })
    expect(applyBoardAction(occupied, action)).toBe(occupied)
    const carrying = { ...occupied, settings: { ...occupied.settings, carryPiece: true } }
    expect(applyBoardAction(carrying, action)).toEqual({
      ...carrying, dice: [{ ...placed.dice[0], orientation: turnClockwise(baseOrientation) }],
    })
  })

  it('縮小した盤面の外にある属性を取り除く', () => {
    const tiles = applyBoardAction(obstacle(createBoard()), { type: 'setTile', position: { x: 5, y: 5 }, tile: tileDefaults.start })
    const smaller = applyBoardAction(tiles, { type: 'configure', width: 3, height: 4, settings: tiles.settings })
    expect(smaller.tiles).toEqual([{ ...tileDefaults.obstacle, ...east }])
  })
})

describe('抽選とストック', () => {
  it('同じ大きさの抽選区間から24通りのそれぞれを選べる', () => {
    const uint32Range = 2 ** 32
    const draws = Array.from({ length: 24 }, (_, index) => randomOrientation(() => index / uint32Range))
    expect(draws).toEqual(orientations)
    const random = seededRandom('盤面 A')
    for (let index = 0; index < 200; index++) expect(orientations).toContain(randomOrientation(random))
  })

  it('水平回転を4回行うと同じ向きに戻り、上下面を維持する', () => {
    for (const orientation of orientations) {
      let next = orientation
      for (let count = 0; count < 4; count++) {
        next = turnClockwise(next)
        expect(orientations).toContainEqual(next)
        expect([next.top, next.bottom]).toEqual([orientation.top, orientation.bottom])
      }
      expect(next).toEqual(orientation)
    }
  })

  it('設定どおりに向きを保つか水平回転し、配置した項目だけをストックから消す', () => {
    const board = createBoard()
    const dice = rollStock(board, 2, 'blue', () => 0)
    const stocked = applyBoardAction(board, { type: 'addStock', dice })
    const action = { type: 'placeStock', id: dice[0].id, position: first, turns: 1 } as const
    const fixed = applyBoardAction(stocked, action)
    expect(fixed.dice[0].orientation).toEqual(baseOrientation)
    const horizontal = applyBoardAction({ ...stocked, settings: { ...board.settings, stockRotation: 'horizontal' } }, action)
    expect(horizontal.dice[0].orientation).toEqual(turnClockwise(baseOrientation))
    expect(horizontal.stock).toEqual([dice[1]])
    expect(applyBoardAction(horizontal, { type: 'discardStock', id: dice[1].id }).stock).toEqual([])
    expect(applyBoardAction(stocked, { type: 'discardStock' }).stock).toEqual([])
    expect(applyBoardAction(stocked, { type: 'addStock', dice })).toBe(stocked)
  })

  it('面指定で合法な任意の向きを使い、鏡像の指定を拒否する', () => {
    const board = createBoard()
    const dice = rollStock(board, 2, 'red', () => 0)
    const stocked = applyBoardAction(board, { type: 'addStock', dice })
    const chosen = orientations.find(({ top, north }) => top === 6 && north === 3)!
    const action = { type: 'placeStock', id: dice[0].id, position: first, turns: 0, orientation: chosen } as const
    expect(applyBoardAction(stocked, action).dice[0].orientation).toEqual(baseOrientation)
    const manual = { ...stocked, settings: { ...board.settings, stockRotation: 'manual' as const } }
    const placed = applyBoardAction(manual, action)
    expect(placed.dice[0]).toMatchObject({ ...dice[0], orientation: chosen })
    expect(placed.stock).toEqual([dice[1]])
    expect(applyBoardAction(manual, {
      ...action, orientation: { ...chosen, east: chosen.west, west: chosen.east },
    })).toBe(manual)
  })

  it('シード付き生成で障害物と重複を避け、既存盤面とコマを一括置換する', () => {
    let board = obstacle(createBoard())
    const dice = generateDice(board, 35, 'yellow', null, seededRandom('fixture'))
    expect(dice).toEqual(generateDice(board, 35, 'yellow', null, seededRandom('fixture')))
    expect(dice).toHaveLength(35)
    expect(new Set(dice.map(({ x, y }) => `${x},${y}`)).size).toBe(35)
    expect(dice).not.toContainEqual(expect.objectContaining(east))
    expect(generateDice(board, 36, 'white', null, seededRandom('fixture'))).toEqual([])
    board = applyBoardAction(board, { type: 'replaceDice', dice })
    board = applyBoardAction(board, { type: 'placePiece', piece: { id: 'piece', label: 'P1', color: 'red', dieId: dice[0].id } })
    const second = generateDice(board, 3, 'green', baseOrientation, seededRandom('new'))
    const replaced = applyBoardAction(board, { type: 'replaceDice', dice: second })
    expect(replaced).toMatchObject({ dice: second, pieces: [], tiles: board.tiles })
    expect(second.every(({ color, orientation }) => color === 'green' && orientation === baseOrientation)).toBe(true)
    expect(applyBoardAction(board, { type: 'replaceDice', dice: [...second, second[0]] })).toBe(board)
  })
})

describe('Undo・Redo', () => {
  it('抽選・ストック配置・設定・リセットを記録し、抽選済みの結果を復元する', () => {
    const empty = createBoard()
    const rolled = applyBoardAction(empty, { type: 'addStock', dice: rollStock(empty, 3, 'yellow', seededRandom('stock')) })
    const placed = applyBoardAction(rolled, { type: 'placeStock', id: rolled.stock[1].id, position: first, turns: 2 })
    const generated = applyBoardAction(placed, { type: 'replaceDice', dice: generateDice(placed, 2, 'blue', null, seededRandom('board')) })
    const cleared = applyBoardAction(generated, { type: 'clearBoard' })
    const afterRoll = record(initializeHistory(empty), rolled)
    const afterPlace = record(afterRoll, placed)
    const afterGenerate = record(afterPlace, generated, generated)
    const history = record(afterGenerate, cleared)
    const restored = undo(undo(undo(history)))
    expect(restored.present.board).toBe(rolled)
    expect(redo(redo(redo(restored))).present).toEqual(history.present)
    expect(undo(history).present.initialBoard).toBe(generated)
    expect(undo(undo(history)).present.initialBoard).toBe(empty)
    expect(record(restored, restored.present.board)).toBe(restored)
    expect(record(restored, obstacle(rolled)).future).toEqual([])
  })

  it('履歴の上限を守る', () => {
    let history = initializeHistory()
    for (let index = 0; index < historyLimit + 1; index++) history = record(history, createBoard())
    expect(history.past).toHaveLength(historyLimit)
  })
})
