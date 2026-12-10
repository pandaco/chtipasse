// Phone page wording in French and English. The question steps and proposals come from the core,
// in French: the usual steps are translated (shared with the glasses), the stop and line names need not be.
import { strings, type Lang } from '../i18n.ts'
import { about, help, type Guide } from './guide.ts'

export interface PhoneStrings {
  title: string
  intro: string
  demoNote: string
  empty: string
  addFavorite: string
  moveUp: string
  moveDown: string
  back: string
  cancel: string
  save: string
  newFavorite: string
  name: string
  namePlaceholder: string
  questions: string
  questionsHint: string
  addQuestion: string
  remove: string
  deleteFavorite: string
  confirmDelete: (name: string) => string
  question: string
  questionPlaceholder: string
  keep: string
  loading: string
  nameErrors: Record<'blank' | 'taken', string>
  noQuestion: string
  commandErrors: Record<'empty' | 'not_understood' | 'nearby' | 'incomplete', string>
  steps: Record<string, string>
  choiceWords: [RegExp, string][]
  language: string
  /** « Système »: the phone's own language or theme */
  systemLanguage: string
  theme: string
  help: Guide
  about: Guide
  close: string
  lightTheme: string
  darkTheme: string
}

const fr: PhoneStrings = {
  title: 'Favoris',
  intro: 'Les favoris sont affichés sur les lunettes, dans cet ordre.',
  demoNote: 'Ce sont des exemples : modifiez-les ou ajoutez les vôtres.',
  empty: 'Aucun favori pour le moment.',
  addFavorite: '+ Ajouter un favori',
  moveUp: 'Monter',
  moveDown: 'Descendre',
  back: '← Retour',
  cancel: 'Annuler',
  save: 'Enregistrer',
  newFavorite: 'Nouveau favori',
  name: 'Nom',
  namePlaceholder: 'Travail, Rentrer à vélo…',
  questions: 'Questions',
  questionsHint: 'Sur les lunettes, un glissement passe à la question suivante.',
  addQuestion: '+ Ajouter une question',
  remove: 'Retirer',
  deleteFavorite: 'Supprimer ce favori',
  confirmDelete: (name) => `Supprimer « ${name} » ?`,
  question: 'Question',
  questionPlaceholder: 'tram croise laroche vers roubaix',
  keep: 'Valider',
  loading: 'Chargement des horaires…',
  nameErrors: { blank: 'Donnez un nom au favori.', taken: 'Un autre favori porte déjà ce nom.' },
  noQuestion: 'Ajoutez au moins une question.',
  commandErrors: {
    empty: 'Écrivez une question.',
    not_understood: 'Je ne comprends pas cette question : choisissez parmi les propositions.',
    nearby: '« À proximité » dépend de l’endroit où vous êtes : posez-la depuis les lunettes.',
    incomplete: 'Question incomplète : choisissez parmi les propositions.',
  },
  steps: strings.fr.steps,
  choiceWords: strings.fr.choiceWords,
  language: 'Langue',
  systemLanguage: 'Système',
  theme: 'Thème',
  help: help.fr,
  about: about.fr,
  close: 'Fermer',
  lightTheme: 'Clair',
  darkTheme: 'Sombre',
}

const en: PhoneStrings = {
  title: 'Favorites',
  intro: 'Favorites show on the glasses, in this order.',
  demoNote: 'These are examples: edit them or add your own.',
  empty: 'No favorites yet.',
  addFavorite: '+ Add a favorite',
  moveUp: 'Move up',
  moveDown: 'Move down',
  back: '← Back',
  cancel: 'Cancel',
  save: 'Save',
  newFavorite: 'New favorite',
  name: 'Name',
  namePlaceholder: 'Work, Ride home…',
  questions: 'Questions',
  questionsHint: 'On the glasses, a swipe moves to the next question.',
  addQuestion: '+ Add a question',
  remove: 'Remove',
  deleteFavorite: 'Delete this favorite',
  confirmDelete: (name) => `Delete “${name}”?`,
  question: 'Question',
  questionPlaceholder: 'tram croise laroche vers roubaix',
  keep: 'Done',
  loading: 'Loading timetable…',
  nameErrors: { blank: 'Give the favorite a name.', taken: 'Another favorite already has this name.' },
  noQuestion: 'Add at least one question.',
  commandErrors: {
    empty: 'Type a question.',
    not_understood: 'This question is not understood: pick from the proposals.',
    nearby: '“Nearby” depends on where you are: ask it from the glasses.',
    incomplete: 'Incomplete question: pick from the proposals.',
  },
  steps: strings.en.steps,
  choiceWords: strings.en.choiceWords,
  language: 'Language',
  systemLanguage: 'System',
  theme: 'Theme',
  help: help.en,
  about: about.en,
  close: 'Close',
  lightTheme: 'Light',
  darkTheme: 'Dark',
}

export const phoneStrings: Record<Lang, PhoneStrings> = { fr, en }
