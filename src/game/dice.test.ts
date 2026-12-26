import { describe, expect, it } from 'vitest'
import { baseOrientation, directions, orientations, roll } from './dice'
import type { Direction } from './dice'

const opposite: Record<Direction, Direction> = { north: 'south', east: 'west', south: 'north', west: 'east' }

describe('立方体の向き', () => {
  it.each([
    ['north', { top: 5, bottom: 2, north: 1, south: 6, east: 3, west: 4 }],
    ['east', { top: 4, bottom: 3, north: 2, south: 5, east: 1, west: 6 }],
    ['south', { top: 2, bottom: 5, north: 6, south: 1, east: 3, west: 4 }],
    ['west', { top: 3, bottom: 4, north: 2, south: 5, east: 6, west: 1 }],
  ] as const)('%s へ転がした際に6面を更新する', (direction, expected) => {
    expect(roll(baseOrientation, direction)).toEqual(expected)
  })

  it('上面と北面で一意に指定できる24通りがある', () => {
    expect(orientations).toHaveLength(24)
    expect(new Set(orientations.map(({ top, north }) => `${top}-${north}`)).size).toBe(24)
    for (const { top, bottom, north, south, east, west } of orientations) {
      expect([top, bottom, north, south, east, west].sort()).toEqual([1, 2, 3, 4, 5, 6])
      expect([top + bottom, north + south, east + west]).toEqual([7, 7, 7])
    }
  })

  it.each(directions)('%s への繰り返しと逆回転でも24通りの範囲で元に戻る', (direction) => {
    for (const original of orientations) {
      const one = roll(original, direction)
      expect(orientations).toContainEqual(one)
      expect(roll(one, opposite[direction])).toEqual(original)
      expect(roll(roll(roll(one, direction), direction), direction)).toEqual(original)
    }
  })
})
