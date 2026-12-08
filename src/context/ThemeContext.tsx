import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACCENT_PRESETS,
  createTheme,
  CustomThemeColors,
  isValidHexColor,
  Theme,
  ThemeMode,
} from '../constants/theme';
import { STORAGE_KEYS } from '../constants/config';

interface ThemeContextType {
  theme: Theme;
  mode: ThemeMode;
  accentId: string;
  customColors: CustomThemeColors;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  setAccentId: (accentId: string) => void;
  setCustomColor: (key: keyof CustomThemeColors, value: string) => void;
  resetCustomColors: () => void;
}

const DEFAULT_LIGHT_THEME = createTheme('light', 'cobalt');

const ThemeContext = createContext<ThemeContextType>({
  theme: DEFAULT_LIGHT_THEME,
  mode: 'light',
  accentId: 'cobalt',
  customColors: {},
  toggleTheme: () => {},
  setMode: () => {},
  setAccentId: () => {},
  setCustomColor: () => {},
  resetCustomColors: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(systemScheme === 'dark' ? 'dark' : 'light');
  const [accentId, setAccentIdState] = useState<string>('cobalt');
  const [customColors, setCustomColorsState] = useState<CustomThemeColors>({});

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.THEME_PREFERENCE)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark') {
          setModeState(saved);
        }
      })
      .catch(() => {});

    AsyncStorage.getItem(STORAGE_KEYS.ACCENT_COLOR)
      .then((saved) => {
        if (saved && (saved in ACCENT_PRESETS || isValidHexColor(saved))) {
          setAccentIdState(saved);
        }
      })
      .catch(() => {});

    AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_THEME_COLORS)
      .then((saved) => {
        if (saved) {
          const parsed = JSON.parse(saved) as CustomThemeColors;
          if (parsed && typeof parsed === 'object') {
            setCustomColorsState(parsed);
          }
        }
      })
      .catch(() => {});
  }, []);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    AsyncStorage.setItem(STORAGE_KEYS.THEME_PREFERENCE, newMode).catch(() => {});
  }, []);

  const setAccentId = useCallback((newAccent: string) => {
    setAccentIdState(newAccent);
    setCustomColorsState((prev) => {
      const next = { ...prev, primary: newAccent };
      AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_THEME_COLORS, JSON.stringify(next)).catch(() => {});
      return next;
    });
    AsyncStorage.setItem(STORAGE_KEYS.ACCENT_COLOR, newAccent).catch(() => {});
  }, []);

  const setCustomColor = useCallback((key: keyof CustomThemeColors, value: string) => {
    if (key === 'primary') {
      setAccentIdState(value);
      AsyncStorage.setItem(STORAGE_KEYS.ACCENT_COLOR, value).catch(() => {});
    }
    setCustomColorsState((prev) => {
      const next = { ...prev, [key]: value };
      AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_THEME_COLORS, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetCustomColors = useCallback(() => {
    setAccentIdState('cobalt');
    setCustomColorsState({});
    AsyncStorage.removeItem(STORAGE_KEYS.ACCENT_COLOR).catch(() => {});
    AsyncStorage.removeItem(STORAGE_KEYS.CUSTOM_THEME_COLORS).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      AsyncStorage.setItem(STORAGE_KEYS.THEME_PREFERENCE, next).catch(() => {});
      return next;
    });
  }, []);

  const theme = useMemo(
    () => createTheme(mode, accentId, customColors),
    [mode, accentId, customColors]
  );

  const value = useMemo(
    () => ({
      theme,
      mode,
      accentId,
      customColors,
      toggleTheme,
      setMode,
      setAccentId,
      setCustomColor,
      resetCustomColors,
    }),
    [theme, mode, accentId, customColors, toggleTheme, setMode, setAccentId, setCustomColor, resetCustomColors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
