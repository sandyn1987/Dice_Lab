import { createBoard } from './board'
import type { Board } from './board'

export interface Session {
  readonly board: Board
  readonly initialBoard: Board
}

export interface History {
  readonly past: readonly Session[]
  readonly present: Session
  readonly future: readonly Session[]
}

export const historyLimit = 100

export function initializeHistory(board = createBoard(), initialBoard = board): History {
  return { past: [], present: { board, initialBoard }, future: [] }
}

export function record(history: History, board: Board, initialBoard = history.present.initialBoard): History {
  if (history.present.board === board && history.present.initialBoard === initialBoard) return history
  return {
    past: [...history.past.slice(1 - historyLimit), history.present],
    present: { board, initialBoard },
    future: [],
  }
}

export function undo(history: History): History {
  const present = history.past.at(-1)
  return present ? { past: history.past.slice(0, -1), present, future: [history.present, ...history.future] } : history
}

export function redo(history: History): History {
  const [present, ...future] = history.future
  return present ? { past: [...history.past, history.present], present, future } : history
}
