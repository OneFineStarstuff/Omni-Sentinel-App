import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeMode = 'Dark-Mode' | 'Cyberpunk' | 'High-Contrast';
export type ThemeCssClass = 'default' | 'cyberpunk' | 'high-contrast';

interface ThemeContextType {
  theme: ThemeMode;
  themeCssClass: ThemeCssClass;
  setTheme: (theme: ThemeMode | ThemeCssClass) => void;
  cycleTheme: () => void;
  themeClasses: {
    appBg: string;
    headerBg: string;
    sidebarBg: string;
    mainBg: string;
    cardBorder: string;
    accentText: string;
    dragHandleBg: string;
  };
}

const STORAGE_KEY = 'omni_sentinel_global_theme';

const THEME_ORDER: ThemeMode[] = ['Dark-Mode', 'Cyberpunk', 'High-Contrast'];

export function toThemeMode(input: ThemeMode | ThemeCssClass | string): ThemeMode {
  const normalized = input.toLowerCase();
  if (normalized === 'cyberpunk') return 'Cyberpunk';
  if (normalized === 'high-contrast') return 'High-Contrast';
  return 'Dark-Mode';
}

export function toThemeCssClass(mode: ThemeMode): ThemeCssClass {
  switch (mode) {
    case 'Cyberpunk':
      return 'cyberpunk';
    case 'High-Contrast':
      return 'high-contrast';
    case 'Dark-Mode':
    default:
      return 'default';
  }
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return toThemeMode(saved);
      }
    } catch (e) {
      console.warn('Failed to read theme preference from localStorage', e);
    }
    return 'Dark-Mode';
  });

  const setTheme = (newThemeInput: ThemeMode | ThemeCssClass) => {
    const resolved = toThemeMode(newThemeInput);
    setThemeState(resolved);
    try {
      localStorage.setItem(STORAGE_KEY, resolved);
    } catch (e) {
      console.warn('Failed to persist theme preference to localStorage', e);
    }
  };

  const cycleTheme = () => {
    const nextIdx = (THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length;
    setTheme(THEME_ORDER[nextIdx]);
  };

  const themeCssClass = toThemeCssClass(theme);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-theme-class', themeCssClass);
    root.classList.remove(
      'theme-dark-mode',
      'theme-cyberpunk',
      'theme-high-contrast',
      'default',
      'cyberpunk',
      'high-contrast'
    );
    body.classList.remove('default', 'cyberpunk', 'high-contrast');

    root.classList.add(themeCssClass);
    body.classList.add(themeCssClass);

    if (theme === 'Cyberpunk') {
      root.classList.add('theme-cyberpunk');
    } else if (theme === 'High-Contrast') {
      root.classList.add('theme-high-contrast');
    } else {
      root.classList.add('theme-dark-mode');
    }
  }, [theme, themeCssClass]);

  const themeClasses = React.useMemo(() => {
    switch (theme) {
      case 'Cyberpunk':
        return {
          appBg: 'cyberpunk bg-[#090214] text-fuchsia-100 selection:bg-fuchsia-900/60',
          headerBg: 'bg-[#120428] border-b border-fuchsia-500/60 shadow-[0_0_20px_rgba(217,70,239,0.2)]',
          sidebarBg: 'bg-[#100322]/90 border-fuchsia-500/50',
          mainBg: 'bg-[#0b0218] border-fuchsia-500/50 shadow-[0_0_25px_rgba(6,182,212,0.18)]',
          cardBorder: 'border-fuchsia-500/50',
          accentText: 'text-fuchsia-400',
          dragHandleBg: 'bg-[#1e063d] text-fuchsia-300 border-b border-fuchsia-500/40',
        };
      case 'High-Contrast':
        return {
          appBg: 'high-contrast bg-black text-white selection:bg-yellow-400 selection:text-black',
          headerBg: 'bg-black border-b-2 border-yellow-400',
          sidebarBg: 'bg-black border-2 border-yellow-400',
          mainBg: 'bg-black border-2 border-white',
          cardBorder: 'border-2 border-yellow-400',
          accentText: 'text-yellow-300',
          dragHandleBg: 'bg-neutral-900 text-yellow-300 border-b-2 border-yellow-400 font-bold',
        };
      case 'Dark-Mode':
      default:
        return {
          appBg: 'default bg-slate-950 text-slate-200 selection:bg-cyan-900/50',
          headerBg: 'bg-slate-900 border-b border-cyan-900/50',
          sidebarBg: 'bg-slate-900/50 border-slate-800',
          mainBg: 'bg-slate-950 border-slate-800',
          cardBorder: 'border-slate-800',
          accentText: 'text-cyan-400',
          dragHandleBg: 'bg-slate-800 text-cyan-400',
        };
    }
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{ theme, themeCssClass, setTheme, cycleTheme, themeClasses }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
