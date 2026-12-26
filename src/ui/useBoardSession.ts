import { useEffect, useRef, useState } from 'react'
import { applyBoardAction } from '../game/board'
import type { Board, BoardAction } from '../game/board'
import { initializeHistory, record, redo, undo } from '../game/history'
import { loadAutoSave, writeAutoSave } from '../game/storage'

function initialize() {
  try {
    const save = loadAutoSave(localStorage)
    return { history: initializeHistory(save?.board, save?.initialBoard), error: '' }
  } catch {
    return { history: initializeHistory(), error: '自動保存を読み込めませんでした。' }
  }
}

export function useBoardSession() {
  const [initial] = useState(initialize)
  const [history, setHistory] = useState(initial.history)
  const [storageError, setStorageError] = useState(initial.error)
  const written = useRef(initial.history.present)

  useEffect(() => {
    if (written.current === history.present) return
    try {
      writeAutoSave(localStorage, history.present)
      written.current = history.present
      setStorageError('')
    } catch {
      setStorageError('自動保存できませんでした。JSON エクスポートで保存できます。')
    }
  }, [history.present])

  function dispatch(action: BoardAction, checkpoint = false) {
    setHistory((current) => {
      const next = applyBoardAction(current.present.board, action)
      if (next === current.present.board) return current
      return record(current, next, checkpoint ? next : current.present.initialBoard)
    })
  }

  function load(board: Board) {
    setHistory((current) => record(current, board, board))
  }

  function restore() {
    setHistory((current) => record(current, current.present.initialBoard))
  }

  return {
    board: history.present.board, storageError, dispatch, load, restore,
    canUndo: !!history.past.length, canRedo: !!history.future.length,
    undo: () => setHistory(undo), redo: () => setHistory(redo),
  }
}
