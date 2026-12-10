// The phone page's colours: the phone's light or dark mode, unless one is chosen on the page.
// The SDK does not tell the Even app's own theme, so the phone's mode is the only hint there is.

/** The theme chosen on the phone page, in SDK storage */
export const THEME_KEY = 'chtipasse.theme'
export type ThemeChoice = 'system' | 'light' | 'dark'

export function parseThemeChoice(stored: string): ThemeChoice {
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

/** The page's CSS follows the root's data-theme, or the phone's mode without one */
export function applyTheme(choice: ThemeChoice, root: HTMLElement = document.documentElement): void {
  if (choice === 'system') delete root.dataset.theme
  else root.dataset.theme = choice
}
