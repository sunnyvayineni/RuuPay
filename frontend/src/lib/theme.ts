export const THEMES = { system: 'Automatic', light: 'Light', dark: 'Dark' } as const;
export type Theme = keyof typeof THEMES;

const KEY = 'ruupay-theme';

/** Runs before the page is drawn, so a dark page never flashes white */
export const THEME_SCRIPT = `(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const show = () => {
    let wanted;
    try { wanted = localStorage.getItem('${KEY}'); } catch {}
    const on = wanted ? wanted === 'dark' : dark.matches;
    document.documentElement.dataset.theme = on ? 'dark' : 'light';
    dispatchEvent(new Event('ruupay-theme'));
  };
  show();
  dark.addEventListener('change', show);
  addEventListener('storage', show);
})()`;

export function wantedTheme(): Theme {
  try {
    const wanted = localStorage.getItem(KEY);
    return wanted === 'light' || wanted === 'dark' ? wanted : 'system';
  } catch {
    return 'system';
  }
}

export function setTheme(theme: Theme) {
  try {
    if (theme === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {}
  dispatchEvent(new Event('storage')); // the script above listens to it
}
