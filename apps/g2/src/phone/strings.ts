// Phone page wording in French and English. The question steps and proposals come from the core,
// in French: the usual steps are translated here, the stop and line names need not be.
import type { Lang } from '../i18n.ts'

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
  steps: {},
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
}

export const phoneStrings: Record<Lang, PhoneStrings> = { fr, en }
