export type Face = 1 | 2 | 3 | 4 | 5 | 6
export type Direction = 'north' | 'south' | 'east' | 'west'
export type Orientation = Readonly<Record<'top' | 'bottom' | Direction, Face>>

export const faces: readonly Face[] = [1, 2, 3, 4, 5, 6]
export const directions: readonly Direction[] = ['north', 'east', 'south', 'west']
export const steps = {
  north: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  south: { x: 0, y: 1 },
  west: { x: -1, y: 0 },
} as const

export const baseOrientation: Orientation = Object.freeze({
  top: 1, bottom: 6, north: 2, south: 5, east: 3, west: 4,
})

export function roll(orientation: Orientation, direction: Direction): Orientation {
  const { top, bottom, north, south, east, west } = orientation

  switch (direction) {
    case 'north': return { top: south, bottom: north, north: top, south: bottom, east, west }
    case 'south': return { top: north, bottom: south, north: bottom, south: top, east, west }
    case 'east': return { top: west, bottom: east, east: top, west: bottom, north, south }
    case 'west': return { top: east, bottom: west, east: bottom, west: top, north, south }
  }
}

export function allOrientations(): readonly Orientation[] {
  const orientations = [baseOrientation]
  for (const orientation of orientations) {
    for (const direction of directions) {
      const next = roll(orientation, direction)
      if (!orientations.some(({ top, north }) => top === next.top && north === next.north)) {
        orientations.push(Object.freeze(next))
      }
    }
  }
  return Object.freeze(orientations)
}

export const orientations = allOrientations()

export function validOrientation(value: unknown): Orientation | undefined {
  if (typeof value !== 'object' || value === null) return
  const faces = value as Partial<Orientation>
  return orientations.find((entry) =>
    entry.top === faces.top && entry.bottom === faces.bottom &&
    entry.north === faces.north && entry.south === faces.south &&
    entry.east === faces.east && entry.west === faces.west,
  )
}

export function turnClockwise({ top, bottom, north, east, south, west }: Orientation): Orientation {
  return { top, bottom, north: west, east: north, south: east, west: south }
}
