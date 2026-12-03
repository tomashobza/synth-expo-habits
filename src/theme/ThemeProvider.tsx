import { createContext, useContext, type ReactNode } from 'react';

import { darkTheme, lightTheme, type ColorScheme, type Theme } from './theme';

const ThemeContext = createContext<Theme>(lightTheme);

export function ThemeProvider({ scheme, children }: { scheme: ColorScheme; children: ReactNode }) {
  return <ThemeContext.Provider value={scheme === 'dark' ? darkTheme : lightTheme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
