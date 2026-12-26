import { describe, expect, it } from 'vitest'
import { applyBoardAction, createBoard, tileDefaults } from './board'
import type { Board } from './board'
import { baseOrientation } from './dice'
import { rollStock } from './random'
import { exportBoard, importBoard, loadAutoSave, readLibrary, saveNamedBoard, writeAutoSave } from './storage'

function memoryStorage() {
  const items = new Map<string, string>()
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, text: string) => { items.set(key, text) } }
}

function fixture(): Board {
  const base = createBoard()
  let board = applyBoardAction(base, {
    type: 'configure', width: 4, height: 7, settings: { carryPiece: true, faceDisplay: 'number', stockRotation: 'horizontal' },
  })
  board = applyBoardAction(board, { type: 'setTile', position: { x: 2, y: 2 }, tile: { ...tileDefaults.obstacle, label: '壁' } })
  board = applyBoardAction(board, { type: 'placeDie', position: { x: 3, y: 5 }, id: 'die-1', color: 'blue', orientation: baseOrientation })
  board = applyBoardAction(board, { type: 'fixDie', id: 'die-1', fixed: true })
  board = applyBoardAction(board, { type: 'placePiece', piece: { id: 'piece-1', dieId: 'die-1', label: '駒', color: 'purple' } })
  board = applyBoardAction(board, { type: 'addStock', dice: rollStock(board, 2, 'red', () => 0) })
  return { ...board, players: [{ id: 'p', name: 'Player', color: 'green', score: -2, ap: 4 }] }
}

describe('盤面の保存と検証', () => {
  it('JSON・自動保存・名前付きの保存から、盤面のすべての情報を復元する', () => {
    const source = fixture()
    const storage = memoryStorage()
    const session = { board: source, initialBoard: createBoard() }
    expect(importBoard(exportBoard(source))).toEqual(source)
    expect(loadAutoSave(storage)).toBeNull()
    writeAutoSave(storage, session)
    expect(loadAutoSave(storage)).toEqual(session)
    expect(readLibrary(storage)).toEqual([])
    expect(saveNamedBoard(storage, ' テスト ', source)).toBe(true)
    expect(saveNamedBoard(storage, 'テスト', createBoard())).toBe(false)
    expect(readLibrary(storage)).toEqual([{ name: 'テスト', board: source }])
    expect(saveNamedBoard(storage, 'テスト', createBoard(), true)).toBe(true)
    expect(readLibrary(storage)).toEqual([{ name: 'テスト', board: createBoard() }])
  })

  it.each(['{invalid', 'null', '{"schemaVersion":2,"board":{}}', '{"schemaVersion":1}'])('壊れた文書を拒否する %s', (text) => {
    expect(() => importBoard(text)).toThrow()
  })

  it('従来の版のJSONと手動で面を指定する設定を同じ形式で読み込める', () => {
    const board = fixture()
    for (const stockRotation of ['fixed', 'horizontal', 'manual'] as const) {
      const configured = { ...board, settings: { ...board.settings, stockRotation } }
      expect(importBoard(exportBoard(configured))).toEqual(configured)
    }
  })

  it('不正な座標・鏡像・重複・障害物上のダイス・切れたコマ参照を拒否する', () => {
    const source = fixture()
    const die = source.dice[0]
    const invalid: Board[] = [
      { ...source, width: 11 },
      { ...source, dice: [{ ...die, x: -1 }] },
      { ...source, dice: [{ ...die, orientation: { ...baseOrientation, east: 4, west: 3 } }] },
      { ...source, dice: [{ ...die, x: 2, y: 2 }] },
      { ...source, dice: [...source.dice, { ...die, id: 'another' }] },
      { ...source, stock: [{ ...source.stock[0], id: die.id }] },
      { ...source, tiles: [...source.tiles, source.tiles[0]] },
      { ...source, tiles: [{ ...source.tiles[0], color: 'not-a-color' }] },
      { ...source, pieces: [{ ...source.pieces[0], dieId: 'missing' }] },
    ]
    for (const data of invalid) expect(() => importBoard(exportBoard(data))).toThrow()
    expect(importBoard(exportBoard(source))).toEqual(source)
  })
})
