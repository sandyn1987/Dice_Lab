export const colors = ['white', 'blue', 'red', 'green', 'yellow', 'purple'] as const
export type Color = typeof colors[number]

export function isColor(value: unknown): value is Color {
  return colors.some((color) => color === value)
}

export interface Piece {
  readonly id: string
  readonly dieId: string
  readonly color: Color
  readonly label: string
}

export interface Player {
  readonly id: string
  readonly name: string
  readonly color: Color
  readonly score: number
  readonly ap: number
}

export function pieceOn(pieces: readonly Piece[], dieId: string): Piece | undefined {
  return pieces.find((piece) => piece.dieId === dieId)
}
