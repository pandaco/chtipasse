// Help and About pages of the phone page, in French and English: what Chtipasse does, how the
// glasses are used, how favorites are written, where the data comes from
import type { Lang } from '../i18n.ts'

const PRIVACY_URL = 'https://github.com/pandaco/chtipasse/blob/main/apps/even/PRIVACY.md'

export interface GuideSection {
  title: string
  paragraphs: string[]
  /** Questions to copy as they are, shown apart */
  examples?: string[]
  /** An address to copy, shown as text: a link would take the page out of the Even app */
  address?: string
}

export interface Guide {
  title: string
  intro: string
  sections: GuideSection[]
}

const helpFr: Guide = {
  title: 'Aide',
  intro: 'Chtipasse affiche dans vos lunettes les prochains passages des métros, trams et bus de la Métropole lilloise, et les vélos V’Lille.',
  sections: [
    {
      title: 'Sur les lunettes',
      paragraphs: [
        'Glissez vers le haut ou le bas pour changer de favori, ou de page dans une réponse.',
        'Touchez une fois pour ouvrir, deux fois pour revenir en arrière. Deux fois sur l’accueil ferme l’appli.',
        'Une réponse se met à jour toute seule toutes les 30 secondes ; touchez-la pour la mettre à jour tout de suite.',
      ],
    },
    {
      title: 'Favoris',
      paragraphs: [
        'Un favori regroupe les questions que vous posez souvent, par exemple votre trajet du matin. Ouvert sur les lunettes, il montre toutes ses réponses sur une seule page, d’un coup d’œil.',
        '● : passage en temps réel, donné par le réseau. ○ : horaire prévu.',
        'Créez-les ici, sur le téléphone : « Ajouter un favori », un nom, puis une ou plusieurs questions. L’ordre de la liste est celui des lunettes.',
      ],
    },
    {
      title: 'Écrire une question',
      paragraphs: [
        'Pas de syntaxe à apprendre : en tapant, des propositions apparaissent (le mode, la ligne, l’arrêt, la direction). Touchez-les pour compléter la question.',
        'Pour un V’Lille, demandez des vélos pour en prendre un, des places pour le déposer, ou les deux.',
      ],
      examples: ['tram croise laroche vers roubaix', 'metro 1 rihour', 'bus 10 gare lille flandres', 'velo rihour'],
    },
    {
      title: 'À proximité',
      paragraphs: [
        'La première page, le Radar, dessine autour de vous les arrêts et stations V’Lille proches, le nord en haut, jusqu’à 500 m, et nomme les six plus proches. Glissez ensuite : tout ce qui est à moins d’1 km, un type de transport après l’autre, le plus proche d’abord, avec les prochains passages de chaque ligne, sur autant de pages qu’il en faut ; une ligne de bus n’est montrée qu’à son arrêt le plus proche.',
        'Votre position n’est demandée qu’à ce moment-là, puis toutes les 2 minutes tant que le Radar est affiché ; touchez-le pour la reprendre tout de suite. Autorisez la localisation pour Chtipasse dans l’appli Even.',
      ],
    },
    {
      title: 'Chercher',
      paragraphs: [
        'Pour une question ponctuelle, sans favori : choisissez le mode, la ligne, l’arrêt puis la direction, en glissant et en touchant.',
      ],
    },
  ],
}

const helpEn: Guide = {
  title: 'Help',
  intro: 'Chtipasse shows the next metros, trams and buses around Lille, France, and V’Lille bikes, right in your glasses.',
  sections: [
    {
      title: 'On the glasses',
      paragraphs: [
        'Swipe up or down to move between favorites, or between the pages of an answer.',
        'Tap once to open, twice to go back. Twice on the home screen closes the app.',
        'An answer refreshes by itself every 30 seconds; tap it to refresh it now.',
      ],
    },
    {
      title: 'Favorites',
      paragraphs: [
        'A favorite gathers the questions you ask often, such as your morning commute. Opened on the glasses, it shows all their answers on one page, at a glance.',
        '●: live departure, from the network. ○: scheduled time.',
        'Create them here, on the phone: “Add a favorite”, a name, then one or more questions. The glasses list them in the same order.',
      ],
    },
    {
      title: 'Writing a question',
      paragraphs: [
        'No syntax to learn: as you type, proposals show up (kind of transport, line, stop, direction). Tap them to complete the question. Questions use the French names of lines and stops.',
        'For a V’Lille station, ask for bikes to take one, docks to leave one, or both.',
      ],
      examples: ['tram croise laroche vers roubaix', 'metro 1 rihour', 'bus 10 gare lille flandres', 'velo rihour'],
    },
    {
      title: 'Nearby',
      paragraphs: [
        'The first page, the Radar, draws the stops and V’Lille stations around you, north up, up to 500 m, and names the six nearest. Then swipe: everything within 1 km, one kind of transport after the other, the nearest first, with the next departures of every line, over as many pages as it takes; a bus line is shown at its nearest stop only.',
        'Your position is only asked for then, and every 2 minutes while the Radar is shown; tap it to take it again now. Allow location access for Chtipasse in the Even app.',
      ],
    },
    {
      title: 'Search',
      paragraphs: [
        'For a one-off question, without a favorite: pick the kind of transport, the line, the stop and the direction, with swipes and taps.',
      ],
    },
  ],
}

const aboutFr: Guide = {
  title: 'À propos',
  intro:
    'Chtipasse met dans vos lunettes les transports de la Métropole lilloise, dans le nord de la France : Lille et les communes qui l’entourent, Roubaix, Tourcoing, Villeneuve-d’Ascq… Métros, trams et bus du réseau Ilévia, et vélos en libre-service V’Lille.',
  sections: [
    {
      title: 'Données',
      paragraphs: [
        'Horaires, passages en temps réel et disponibilité des V’Lille viennent des données ouvertes officielles d’Ilévia, aussi publiées sur transport.data.gouv.fr. Les horaires sont téléchargés puis lus sur le téléphone ; les passages en temps réel sont mis à jour toutes les 30 secondes.',
      ],
    },
    {
      title: 'Vie privée',
      paragraphs: [
        'Votre position ne sert qu’à « À proximité », quand vous l’ouvrez, et ne quitte jamais le téléphone. Vos favoris restent dans l’appli Even. Aucun compte, aucune publicité, aucun suivi. La politique de confidentialité complète :',
      ],
      address: PRIVACY_URL,
    },
  ],
}

const aboutEn: Guide = {
  title: 'About',
  intro:
    'Chtipasse puts the public transport of the Lille metropolitan area, in northern France, in your glasses: Lille and the towns around it, Roubaix, Tourcoing, Villeneuve-d’Ascq… Metros, trams and buses of the Ilévia network, and V’Lille self-service bikes.',
  sections: [
    {
      title: 'Data',
      paragraphs: [
        'Timetables, live departures and V’Lille availability come from Ilévia’s official open data, also published on transport.data.gouv.fr. Timetables are downloaded and read on the phone; live departures refresh every 30 seconds.',
      ],
    },
    {
      title: 'Privacy',
      paragraphs: [
        'Your position is only used for Nearby, when you open it, and never leaves your phone. Your favorites stay in the Even app. No account, no ads, no tracking. The full privacy policy:',
      ],
      address: PRIVACY_URL,
    },
  ],
}

export const help: Record<Lang, Guide> = { fr: helpFr, en: helpEn }
export const about: Record<Lang, Guide> = { fr: aboutFr, en: aboutEn }
