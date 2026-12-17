// The phone page: the favorites shown on the glasses, their names and questions, typed with the
// core's proposals as on Android. Each change is saved at once in SDK storage.
import type { CoreClient } from '../core/client.ts'
import type { Suggestions } from '../core/protocol.ts'
import { favoritePictogram, nameProblem, phraseOf, summaryOf, type Favorite, type Pictogram } from '../favorites.ts'
import { choiceLabel, type LangChoice } from '../i18n.ts'
import { VERSION } from '../version.ts'
import type { Guide } from './guide.ts'
import type { PhoneStrings } from './strings.ts'
import { applyTheme, type ThemeChoice } from './theme.ts'

const EMOJI: Record<Pictogram, string> = { bus: '🚌', tram: '🚊', metro: 'Ⓜ️', bike: '🚲', dock: '🅿️' }
const SUGGEST_DELAY_MS = 150

/** A favorite being edited: `index` is null for a new one */
interface Draft {
  index: number | null
  name: string
  commands: string[]
}

type View =
  | { kind: 'list' }
  | { kind: 'favorite'; draft: Draft; error?: string }
  | { kind: 'question'; draft: Draft; question: number | null; text: string; error?: string }
  | { kind: 'guide'; guide: 'help' | 'about' }

type Child = Node | string | null | undefined | false

/** Small element builder: attributes, then children */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), props)
  for (const child of children) if (child) element.append(child)
  return element
}

export class PhonePage {
  private view: View = { kind: 'list' }
  private suggestTimer: number | undefined
  private suggestToken = 0

  constructor(
    private readonly root: HTMLElement,
    private favorites: Favorite[],
    /** True while the favorites shown are the demo ones, never saved */
    private demo: boolean,
    private readonly core: CoreClient,
    private t: PhoneStrings,
    private readonly save: (favorites: Favorite[]) => Promise<void>,
    /** The language chosen, and what to do when another is: the whole app follows */
    private language: LangChoice,
    private readonly chooseLanguage: (choice: LangChoice) => Promise<void>,
    /** The theme chosen, and where to keep another one */
    private theme: ThemeChoice,
    private readonly saveTheme: (choice: ThemeChoice) => Promise<void>,
  ) {}

  /** Another language chosen: the page follows at once, the demo favorites too while they show */
  setLanguage(language: LangChoice, t: PhoneStrings, demo: Favorite[]): void {
    this.language = language
    this.t = t
    if (this.demo) this.favorites = demo
    this.render()
  }

  /** True while the demo favorites show, none of the user's saved yet */
  get showsDemo(): boolean {
    return this.demo
  }

  render(): void {
    const view = this.view
    if (view.kind === 'list') this.root.replaceChildren(this.list())
    else if (view.kind === 'favorite') this.root.replaceChildren(this.favorite(view.draft, view.error))
    else if (view.kind === 'guide') this.root.replaceChildren(this.guide(this.t[view.guide], view.guide === 'about'))
    else this.root.replaceChildren(this.question(view))
  }

  private go(view: View): void {
    this.view = view
    this.render()
    window.scrollTo(0, 0)
  }

  private async commit(favorites: Favorite[]): Promise<void> {
    this.favorites = favorites
    this.demo = false
    await this.save(favorites)
  }

  /** The Even app's title bar: the title centred, an action on each side when there is one */
  private titleBar(title: string, left?: HTMLElement, right?: HTMLElement): HTMLElement {
    return h('header', { className: 'bar' }, left ?? h('span', {}), h('h1', {}, title), right ?? h('span', {}))
  }

  // List ---------------------------------------------------------------------------------

  private list(): HTMLElement {
    const t = this.t
    const rows = this.favorites.map((favorite, index) =>
      h(
        'li',
        { className: 'card' },
        h(
          'button',
          { className: 'card-main', onclick: () => this.edit(index) },
          h('span', { className: 'pictogram', ariaHidden: 'true' }, EMOJI[favoritePictogram(favorite)]),
          h(
            'span',
            { className: 'card-text' },
            h('span', { className: 'card-title' }, favorite.name),
            h('span', { className: 'card-caption' }, summaryOf(favorite)),
          ),
        ),
        h(
          'span',
          { className: 'order' },
          h('button', { className: 'icon', ariaLabel: t.moveUp, disabled: index === 0, onclick: () => void this.move(index, -1) }, '↑'),
          h(
            'button',
            {
              className: 'icon',
              ariaLabel: t.moveDown,
              disabled: index === this.favorites.length - 1,
              onclick: () => void this.move(index, 1),
            },
            '↓',
          ),
        ),
      ),
    )
    return h(
      'section',
      {},
      this.titleBar(t.title),
      h('p', { className: 'caption' }, t.intro),
      this.demo && h('p', { className: 'note' }, t.demoNote),
      rows.length > 0 ? h('ul', { className: 'cards' }, ...rows) : h('p', { className: 'caption' }, t.empty),
      h('button', { className: 'primary', onclick: () => this.go({ kind: 'favorite', draft: { index: null, name: '', commands: [] } }) }, t.addFavorite),
      this.languagePicker(),
      this.themePicker(),
      h(
        'div',
        { className: 'pair' },
        h('button', { className: 'secondary', onclick: () => this.go({ kind: 'guide', guide: 'help' }) }, t.help.title),
        h('button', { className: 'secondary', onclick: () => this.go({ kind: 'guide', guide: 'about' }) }, t.about.title),
      ),
    )
  }

  /** Help or About: sections of text, examples apart; About ends with the version */
  private guide(guide: Guide, withVersion: boolean): HTMLElement {
    return h(
      'section',
      { className: 'guide' },
      this.titleBar(guide.title, h('button', { className: 'link', onclick: () => this.go({ kind: 'list' }) }, `← ${this.t.close}`)),
      h('p', { className: 'lead' }, guide.intro),
      ...guide.sections.flatMap((s) => [
        h('h2', {}, s.title),
        ...s.paragraphs.map((p) => h('p', {}, p)),
        s.examples && h('ul', { className: 'examples' }, ...s.examples.map((e) => h('li', {}, e))),
        s.address && h('p', { className: 'address' }, s.address),
      ]),
      withVersion && h('p', { className: 'caption version' }, `Chtipasse ${VERSION}`),
    )
  }

  /** Languages are named in themselves, so that anyone finds theirs */
  private languagePicker(): HTMLElement {
    const options: [LangChoice, string][] = [
      ['system', this.t.systemLanguage],
      ['fr', 'Français'],
      ['en', 'English'],
    ]
    const select = h('select', {}, ...options.map(([value, label]) => h('option', { value, selected: value === this.language }, label)))
    select.addEventListener('change', () => void this.chooseLanguage(select.value as LangChoice))
    return h('label', { className: 'label' }, this.t.language, select)
  }

  /** The phone's light or dark mode, or one chosen: the colours change at once */
  private themePicker(): HTMLElement {
    const options: [ThemeChoice, string][] = [
      ['system', this.t.systemLanguage],
      ['light', this.t.lightTheme],
      ['dark', this.t.darkTheme],
    ]
    const select = h('select', {}, ...options.map(([value, label]) => h('option', { value, selected: value === this.theme }, label)))
    select.addEventListener('change', () => {
      this.theme = select.value as ThemeChoice
      applyTheme(this.theme)
      void this.saveTheme(this.theme)
    })
    return h('label', { className: 'label' }, this.t.theme, select)
  }

  private edit(index: number): void {
    const { name, commands } = this.favorites[index]!
    this.go({ kind: 'favorite', draft: { index, name, commands: [...commands] } })
  }

  private async move(index: number, step: number): Promise<void> {
    const favorites = [...this.favorites]
    const [moved] = favorites.splice(index, 1)
    favorites.splice(index + step, 0, moved!)
    await this.commit(favorites)
    this.render()
  }

  // One favorite -------------------------------------------------------------------------

  private favorite(draft: Draft, error?: string): HTMLElement {
    const t = this.t
    const name = h('input', { type: 'text', value: draft.name, placeholder: t.namePlaceholder, autocapitalize: 'sentences' })
    name.addEventListener('input', () => (draft.name = name.value))
    const questions = draft.commands.map((command, i) =>
      h(
        'li',
        { className: 'card' },
        h(
          'button',
          { className: 'card-main', onclick: () => this.go({ kind: 'question', draft, question: i, text: `${phraseOf(command)} ` }) },
          h('span', { className: 'pictogram', ariaHidden: 'true' }, EMOJI[favoritePictogram({ name: '', commands: [command] })]),
          h('span', { className: 'card-text' }, h('span', { className: 'card-title small' }, phraseOf(command))),
        ),
        h(
          'button',
          {
            className: 'icon',
            ariaLabel: t.remove,
            onclick: () => {
              draft.commands.splice(i, 1)
              this.render()
            },
          },
          '✕',
        ),
      ),
    )
    return h(
      'section',
      {},
      this.titleBar(
        draft.index === null ? t.newFavorite : draft.name || t.newFavorite,
        h('button', { className: 'link', onclick: () => this.go({ kind: 'list' }) }, t.cancel),
        h('button', { className: 'link strong', onclick: () => void this.saveDraft(draft) }, t.save),
      ),
      h('label', { className: 'label' }, t.name, name),
      h('p', { className: 'label' }, t.questions),
      questions.length > 0 && h('ul', { className: 'cards' }, ...questions),
      h('button', { className: 'secondary', onclick: () => this.go({ kind: 'question', draft, question: null, text: '' }) }, t.addQuestion),
      draft.commands.length > 1 && h('p', { className: 'caption' }, t.questionsHint),
      error && h('p', { className: 'error', role: 'alert' }, error),
      draft.index !== null &&
        h('button', { className: 'danger', onclick: () => void this.remove(draft) }, t.deleteFavorite),
    )
  }

  private async saveDraft(draft: Draft): Promise<void> {
    const others = this.favorites.filter((_, i) => i !== draft.index).map((f) => f.name)
    const problem = nameProblem(draft.name, others)
    if (problem) return this.go({ kind: 'favorite', draft, error: this.t.nameErrors[problem] })
    if (draft.commands.length === 0) return this.go({ kind: 'favorite', draft, error: this.t.noQuestion })
    const favorite = { name: draft.name.trim(), commands: draft.commands }
    const favorites = [...this.favorites]
    if (draft.index === null) favorites.push(favorite)
    else favorites[draft.index] = favorite
    await this.commit(favorites)
    this.go({ kind: 'list' })
  }

  private async remove(draft: Draft): Promise<void> {
    if (draft.index === null || !window.confirm(this.t.confirmDelete(draft.name))) return
    await this.commit(this.favorites.filter((_, i) => i !== draft.index))
    this.go({ kind: 'list' })
  }

  // One question -------------------------------------------------------------------------

  private question(view: View & { kind: 'question' }): HTMLElement {
    const t = this.t
    const input = h('input', {
      type: 'text',
      value: view.text,
      placeholder: t.questionPlaceholder,
      autocapitalize: 'none',
      autocomplete: 'off',
      spellcheck: false,
      enterKeyHint: 'done',
    })
    const step = h('p', { className: 'label' }, t.loading)
    const proposals = h('ul', { className: 'proposals' })
    const back = () => this.go({ kind: 'favorite', draft: view.draft })
    const choose = (text: string) => {
      input.value = text
      view.text = text
      this.suggest(text, step, proposals, choose)
      input.focus()
    }
    input.addEventListener('input', () => {
      view.text = input.value
      this.suggest(input.value, step, proposals, choose)
    })
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void this.keep(view)
    })
    this.suggest(view.text, step, proposals, choose)
    queueMicrotask(() => {
      input.focus()
      input.setSelectionRange(input.value.length, input.value.length)
    })
    return h(
      'section',
      {},
      this.titleBar(
        t.question,
        h('button', { className: 'link', onclick: back }, t.back),
        h('button', { className: 'link strong', onclick: () => void this.keep(view) }, t.keep),
      ),
      input,
      view.error && h('p', { className: 'error', role: 'alert' }, view.error),
      step,
      proposals,
    )
  }

  /** Asks the core for proposals a moment after the last letter, and shows only the latest */
  private suggest(text: string, step: HTMLElement, list: HTMLElement, choose: (text: string) => void): void {
    window.clearTimeout(this.suggestTimer)
    const token = ++this.suggestToken
    this.suggestTimer = window.setTimeout(async () => {
      let suggestions: Suggestions
      try {
        suggestions = await this.core.suggest(text)
      } catch {
        return
      }
      if (token !== this.suggestToken) return
      step.textContent = this.t.steps[suggestions.step] ?? suggestions.step
      list.replaceChildren(
        ...suggestions.items.map((item) =>
          h('li', {}, h('button', { className: 'proposal', onclick: () => choose(item.text) }, choiceLabel(item.label, this.t))),
        ),
      )
    }, SUGGEST_DELAY_MS)
  }

  private async keep(view: View & { kind: 'question' }): Promise<void> {
    const result = await this.core.favoriteCommand(view.text)
    if ('error' in result) return this.go({ ...view, error: this.t.commandErrors[result.error] })
    if (view.question === null) view.draft.commands.push(result.command)
    else view.draft.commands[view.question] = result.command
    this.go({ kind: 'favorite', draft: view.draft })
  }
}
