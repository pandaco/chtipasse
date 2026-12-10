// Glasses wording in French and English. The core answers in French: only its free-text error
// messages stay French in English mode, behind a short English line chosen from the error code.

export type Lang = 'fr' | 'en'

export interface Strings {
  favorites: string
  nearby: string
  search: string
  noFavorites: string
  loadingTimetable: string
  /** While an answer is on its way: departures, bikes or stops around */
  searching: string
  loadingFailed: string
  /** Search list: the item that runs the search typed so far, and the ones that turn the pages */
  showDepartures: string
  more: string
  previous: string
  back: string
  /** Nearby: while the phone looks for the position, when it has none, and the modes swiped through */
  locating: string
  noPosition: string
  noPositionHelp: string
  /** Nearby: no stop nor station within a kilometre */
  nothingNear: string
  nearbyModes: string[]
  /** The core's question steps (« Quel arrêt ? »…), translated when the core's French is not wanted */
  steps: Record<string, string>
  /** The core's French words at the start of a proposal (« Métro 1 », « Vélo (V'Lille) »), in this language */
  choiceWords: [RegExp, string][]
  realtime: string
  scheduled: string
  scheduledOnly: string
  staleTimetable: string
  noDeparture: string
  bikes: (n: number) => string
  docks: (n: number) => string
  outOfService: string
  unknownStatus: string
  updatedAgo: (minutes: number) => string
  /** Remaining time, `minutes` already rounded by the core */
  inMinutes: (minutes: number) => string
  /** Clock time "HH:MM" written the local way */
  clock: (hhmm: string) => string
  errorTitle: string
  errors: Record<string, string>
}

const fr: Strings = {
  favorites: 'Liste des favoris',
  nearby: 'À proximité',
  search: 'Chercher',
  noFavorites: 'Ajoutez vos favoris\nsur la page du téléphone',
  loadingTimetable: 'Chargement des horaires…',
  searching: 'Recherche…',
  loadingFailed: 'Horaires indisponibles',
  showDepartures: 'Voir les passages',
  more: 'Suite…',
  previous: '… Précédents',
  back: 'Retour',
  locating: 'Recherche de la position…',
  noPosition: 'Position indisponible',
  noPositionHelp: "Autorisez la localisation\npour Chtipasse dans l'appli Even",
  nothingNear: 'Rien à moins d’1 km',
  nearbyModes: ['Bus', 'Tram', 'Métro', "V'Lille"],
  // The app says « vous »: the core's first step says « tu »
  steps: { 'Que cherches-tu ?': 'Que cherchez-vous ?' },
  choiceWords: [],
  realtime: 'temps réel',
  scheduled: 'prévu',
  scheduledOnly: 'horaires prévus seulement',
  staleTimetable: 'horaires peut-être périmés',
  noDeparture: 'aucun passage',
  bikes: (n) => `${n} vélo${n > 1 ? 's' : ''}`,
  docks: (n) => `${n} place${n > 1 ? 's' : ''}`,
  outOfService: 'hors service',
  unknownStatus: 'état inconnu',
  updatedAgo: (m) => (m < 1 ? "à l'instant" : `il y a ${m} min`),
  inMinutes: (m) => (m < 1 ? 'à quai' : `${m} min`),
  clock: (hhmm) => hhmm.replace(':', ' h '),
  errorTitle: 'Oups',
  errors: {},
}

const en: Strings = {
  favorites: 'Favorites',
  nearby: 'Nearby',
  search: 'Search',
  noFavorites: 'Add your favorites\non the phone page',
  loadingTimetable: 'Loading timetable…',
  searching: 'Searching…',
  loadingFailed: 'Timetable unavailable',
  showDepartures: 'Show departures',
  more: 'More…',
  previous: '… Previous',
  back: 'Back',
  locating: 'Finding your position…',
  noPosition: 'Position unavailable',
  noPositionHelp: 'Allow location access\nfor Chtipasse in the Even app',
  nothingNear: 'Nothing within 1 km',
  nearbyModes: ['Bus', 'Tram', 'Metro', "V'Lille"],
  choiceWords: [
    [/^Métro\b/u, 'Metro'],
    [/^Vélo \(V'Lille\)/u, "Bike (V'Lille)"],
  ],
  steps: {
    'Que cherches-tu ?': 'What are you looking for?',
    'Quelle ligne ?': 'Which line?',
    'Quel métro ?': 'Which metro?',
    'Métro 1 ou 2 ?': 'Metro 1 or 2?',
    'Quel arrêt ?': 'Which stop?',
    'Vers quelle direction ?': 'Which direction?',
    'Direction ? (facultatif)': 'Direction? (optional)',
    'Quelle station ?': 'Which station?',
    'Prendre ou déposer ? (facultatif)': 'Take or return? (optional)',
    "C'est complet": 'Complete',
    "V'Lille injoignable": "V'Lille unreachable",
  },
  realtime: 'live',
  scheduled: 'scheduled',
  scheduledOnly: 'scheduled times only',
  staleTimetable: 'timetable may be outdated',
  noDeparture: 'no departure',
  bikes: (n) => `${n} bike${n === 1 ? '' : 's'}`,
  docks: (n) => `${n} dock${n === 1 ? '' : 's'}`,
  outOfService: 'out of service',
  unknownStatus: 'status unknown',
  updatedAgo: (m) => (m < 1 ? 'just now' : `${m} min ago`),
  inMinutes: (m) => (m < 1 ? 'now' : `${m} min`),
  clock: (hhmm) => hhmm,
  errorTitle: 'Oops',
  errors: {
    gtfs_unavailable: 'Timetable unavailable',
    unknown_line: 'Unknown line',
    missing_line: 'Line missing',
    unknown_metro: 'Unknown metro line',
    unknown_stop: 'Unknown stop',
    ambiguous_stop: 'Several stops match',
    unknown_direction: 'Unknown direction',
    stop_not_in_direction: 'Stop not served this way',
    missing_stop: 'Stop missing',
    unknown_station: "Unknown V'Lille station",
    missing_station: "V'Lille station missing",
    bike_service_unreachable: "V'Lille unreachable",
    unknown_command: 'Unknown search',
  },
}

export const strings: Record<Lang, Strings> = { fr, en }

/** French for French speakers, English for everyone else */
export function detectLang(locale: string | undefined): Lang {
  return locale?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

/** The language chosen on the phone page, in SDK storage: the phone's own when none is */
export const LANG_KEY = 'chtipasse.lang'
export type LangChoice = 'system' | Lang

export function parseLangChoice(stored: string): LangChoice {
  return stored === 'fr' || stored === 'en' ? stored : 'system'
}

export function chooseLang(choice: LangChoice, locale: string | undefined): Lang {
  return choice === 'system' ? detectLang(locale) : choice
}

/** A proposal's label in this language: an emoji in front is kept, the core's first words translated */
export function choiceLabel(label: string, t: Pick<Strings, 'choiceWords'>): string {
  const [, lead = '', text = label] = /^([^\p{L}\p{N}]*)(.*)$/su.exec(label) ?? []
  const translated = t.choiceWords.reduce((s, [word, said]) => s.replace(word, said), text)
  return lead + translated
}
