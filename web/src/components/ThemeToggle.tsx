import { useState } from 'react';

type Theme = 'dark' | 'light';

// Roda já no import (antes do 1º render) para não "piscar" o tema errado.
// Ordem: escolha salva > preferência do sistema operacional.
const initial: Theme = (localStorage.getItem('theme') as Theme)
  ?? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
document.documentElement.dataset.theme = initial;

const SUN = ['M12 2v2', 'M12 20v2', 'm4.93 4.93 1.41 1.41', 'm17.66 17.66 1.41 1.41', 'M2 12h2', 'M20 12h2', 'm6.34 17.66-1.41 1.41', 'm19.07 4.93-1.41 1.41'];
const MOON = 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z';

export function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme as Theme) ?? initial);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; // o CSS troca as variáveis via [data-theme]
    localStorage.setItem('theme', next);
    setTheme(next);
  }

  const label = theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro';
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label}
      className={`theme-toggle${floating ? ' floating' : ''}`}>
      <span key={theme} className="theme-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {theme === 'dark'
            ? <><circle cx="12" cy="12" r="4" />{SUN.map(d => <path key={d} d={d} />)}</>
            : <path d={MOON} />}
        </svg>
      </span>
    </button>
  );
}
