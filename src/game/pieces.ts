export const colors = ['white', 'blue', 'red', 'green', 'yellow', 'purple'] as const
export type Color = typeof colors[number]

export interface Piece {
  readonly id: string
  readonly dieId: string
  readonly color: Color
  readonly label: string
}

export function pieceOn(pieces: readonly Piece[], dieId: string): Piece | undefined {
  return pieces.find((piece) => piece.dieId === dieId)
}
