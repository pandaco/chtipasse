import { describe, expect, it } from 'vitest'
import { chooseLang, parseLangChoice } from './i18n.ts'

describe('language', () => {
  it("follows the phone's language until one is chosen", () => {
    expect(chooseLang(parseLangChoice(''), 'fr-FR')).toBe('fr')
    expect(chooseLang(parseLangChoice(''), 'de-DE')).toBe('en')
    expect(chooseLang(parseLangChoice('zz'), 'fr-FR')).toBe('fr')
  })

  it('keeps the language chosen whatever the phone says', () => {
    expect(chooseLang(parseLangChoice('en'), 'fr-FR')).toBe('en')
    expect(chooseLang(parseLangChoice('fr'), 'en-GB')).toBe('fr')
  })
})
