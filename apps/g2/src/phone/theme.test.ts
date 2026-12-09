import { describe, expect, it } from 'vitest'
import { parseThemeChoice } from './theme.ts'

describe('theme', () => {
  it("follows the phone's mode until light or dark is chosen", () => {
    expect(parseThemeChoice('')).toBe('system')
    expect(parseThemeChoice('blue')).toBe('system')
    expect(parseThemeChoice('light')).toBe('light')
    expect(parseThemeChoice('dark')).toBe('dark')
  })
})
