// G2 favorites: a named chain of searches, kept in SDK storage (only it survives a reload)

/** The five pictograms of the glasses home */
export type Pictogram = 'bus' | 'tram' | 'metro' | 'bike' | 'dock'

export interface Favorite {
  name: string
  /** chti searches, such as "tram croise laroche vers roubaix" */
  commands: string[]
}

export const FAVORITES_KEY = 'chtipasse.favorites'

/** Shown until the phone page saves the user's own: they also make the store screenshots */
export const DEMO_FAVORITES: Favorite[] = [
  { name: 'Travail', commands: ['tram croise laroche vers roubaix -n 3'] },
  { name: 'Rentrer à vélo', commands: ['velo gare lille europe --prendre', 'velo la madeleine gare --deposer'] },
  { name: 'Gare Flandres', commands: ['arret gare lille flandres -n 2'] },
  { name: 'Rihour', commands: ['velo rihour'] },
]

/** The same demo for English speakers: the searches stay in the core's words, the names do not */
const DEMO_FAVORITES_EN: Favorite[] = [
  { name: 'Work', commands: DEMO_FAVORITES[0]!.commands },
  { name: 'Bike home', commands: DEMO_FAVORITES[1]!.commands },
  { name: 'Lille Flandres', commands: DEMO_FAVORITES[2]!.commands },
  { name: 'Rihour', commands: DEMO_FAVORITES[3]!.commands },
]

export function demoFavorites(lang: 'fr' | 'en'): Favorite[] {
  return lang === 'fr' ? DEMO_FAVORITES : DEMO_FAVORITES_EN
}

/** Splits a search into chti arguments; the core asks for JSON output */
export function commandArgs(command: string): string[] {
  return ['--json', ...command.trim().split(/\s+/).filter(Boolean)]
}

const strip = (word: string) => word.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Pictogram of a search: its transport mode, a dock to return a bike, a bus otherwise */
export function pictogramOf(command: string): Pictogram {
  const words = command.trim().split(/\s+/).map(strip)
  switch (words[0]) {
    case 'tram':
      return 'tram'
    case 'metro':
      return 'metro'
    case 'velo':
    case 'vlille':
      return words.includes('--deposer') ? 'dock' : 'bike'
    default:
      return 'bus'
  }
}

/** A favorite takes the pictogram of its first search */
export function favoritePictogram(favorite: Favorite): Pictogram {
  return pictogramOf(favorite.commands[0] ?? '')
}

/** One home line about a favorite: its first search without options, and how many follow */
export function summaryOf(favorite: Favorite): string {
  const words = (favorite.commands[0] ?? '').trim().split(/\s+/)
  const firstOption = words.findIndex((w) => w.startsWith('-'))
  const kept = firstOption < 0 ? words : words.slice(0, firstOption)
  const more = favorite.commands.length - 1
  return more > 0 ? `${kept.join(' ')}  +${more}` : kept.join(' ')
}

/** Reads stored favorites; nothing stored (or unreadable) means the demo ones */
export function parseFavorites(stored: string | null | undefined, demo = DEMO_FAVORITES): Favorite[] {
  if (!stored) return demo
  try {
    const parsed = JSON.parse(stored) as unknown
    if (!Array.isArray(parsed)) return demo
    return parsed.filter(
      (f): f is Favorite =>
        typeof f?.name === 'string' &&
        Array.isArray(f.commands) &&
        f.commands.length > 0 &&
        f.commands.every((c: unknown) => typeof c === 'string'),
    )
  } catch {
    return demo
  }
}

/** What the phone page saves: an empty list stays empty, it no longer means the demo */
export function serializeFavorites(favorites: Favorite[]): string {
  return JSON.stringify(favorites.map(({ name, commands }) => ({ name, commands })))
}

/** A kept command written back as the sentence the proposals build, to edit it with them */
export function phraseOf(command: string): string {
  return command
    .trim()
    .split(/\s+/)
    .map((word) => {
      if (word === '--prendre') return 'pour prendre'
      if (word === '--deposer' || word === '--déposer') return 'pour déposer'
      if (word === '-d' || word === '--direction' || word === '--vers') return 'vers'
      return word
    })
    .join(' ')
}

/** Why a name cannot name a favorite among the others, or null when it can */
export function nameProblem(name: string, others: string[]): 'blank' | 'taken' | null {
  const wanted = name.trim().toLowerCase()
  if (!wanted) return 'blank'
  return others.some((other) => other.trim().toLowerCase() === wanted) ? 'taken' : null
}
