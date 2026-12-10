import { describe, expect, it } from 'vitest'
import {
  commandArgs,
  DEMO_FAVORITES,
  demoFavorites,
  favoritePictogram,
  nameProblem,
  parseFavorites,
  phraseOf,
  pictogramOf,
  serializeFavorites,
  summaryOf,
} from './favorites.ts'

describe('pictogramOf', () => {
  it('takes the transport mode of the search', () => {
    expect(pictogramOf('bus 10 marais')).toBe('bus')
    expect(pictogramOf('tram croise laroche')).toBe('tram')
    expect(pictogramOf('Métro 1 gare lille flandres')).toBe('metro')
  })

  it('shows a bike to take one, a dock to return it', () => {
    expect(pictogramOf('velo rihour --prendre')).toBe('bike')
    expect(pictogramOf('vélo rihour')).toBe('bike')
    expect(pictogramOf('velo la madeleine gare --deposer')).toBe('dock')
  })

  it('falls back to a bus for a stop search', () => {
    expect(pictogramOf('arret victoire')).toBe('bus')
  })
})

describe('favorites', () => {
  it('take the pictogram of their first search', () => {
    expect(favoritePictogram({ name: 'Rentrer', commands: ['velo europe --prendre', 'velo gare --deposer'] })).toBe('bike')
  })

  it('sum up their first search without options', () => {
    expect(summaryOf({ name: 'T', commands: ['tram croise laroche vers roubaix -n 3'] })).toBe('tram croise laroche vers roubaix')
    expect(summaryOf({ name: 'B', commands: ['bus 10 marais -d flandres', 'velo rihour --prendre'] })).toBe('bus 10 marais  +1')
  })

  it('split a search into JSON chti arguments', () => {
    expect(commandArgs('  tram croise laroche  -n 2 ')).toEqual(['--json', 'tram', 'croise', 'laroche', '-n', '2'])
  })

  it('fall back to the demo ones when nothing readable is stored', () => {
    expect(parseFavorites('')).toBe(DEMO_FAVORITES)
    expect(parseFavorites('not json')).toBe(DEMO_FAVORITES)
    expect(parseFavorites('{"name":"x"}')).toBe(DEMO_FAVORITES)
    expect(parseFavorites('', demoFavorites('en')).map((f) => f.name)).toEqual(['Work', 'Bike home', 'Lille Flandres', 'Rihour'])
  })

  it('drop malformed entries but keep an empty list', () => {
    expect(parseFavorites('[]')).toEqual([])
    expect(parseFavorites('[{"name":"A","commands":["bus 10"]},{"name":"B","commands":[]},{"name":3}]')).toEqual([
      { name: 'A', commands: ['bus 10'] },
    ])
  })
})

describe('phone page helpers', () => {
  it('saves an empty list as empty, not as the demo', () => {
    expect(parseFavorites(serializeFavorites([]))).toEqual([])
    const one = [{ name: 'Travail', commands: ['tram croise laroche vers roubaix'] }]
    expect(parseFavorites(serializeFavorites(one))).toEqual(one)
  })

  it('writes options back as words the proposals understand', () => {
    expect(phraseOf('velo rihour --prendre')).toBe('velo rihour pour prendre')
    expect(phraseOf('velo gare --deposer')).toBe('velo gare pour déposer')
    expect(phraseOf('bus 10 marais -d lille')).toBe('bus 10 marais vers lille')
  })

  it('refuses blank and duplicate names, whatever the case', () => {
    expect(nameProblem('  ', [])).toBe('blank')
    expect(nameProblem('travail ', ['Travail'])).toBe('taken')
    expect(nameProblem('Maison', ['Travail'])).toBeNull()
  })
})
