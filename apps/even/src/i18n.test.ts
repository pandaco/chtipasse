import { describe, expect, it } from 'vitest'
import { chooseLang, choiceLabel, parseLangChoice, strings } from './i18n.ts'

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

  it("says the core's French kinds of transport in English, the emoji kept", () => {
    expect(choiceLabel('🚇 Métro', strings.en)).toBe('🚇 Metro')
    expect(choiceLabel('Métro 1', strings.en)).toBe('Metro 1')
    expect(choiceLabel("🚲 Vélo (V'Lille)", strings.en)).toBe("🚲 Bike (V'Lille)")
    expect(choiceLabel('Métro 1', strings.fr)).toBe('Métro 1')
    expect(choiceLabel('Gare Lille Flandres', strings.en)).toBe('Gare Lille Flandres')
  })
})
