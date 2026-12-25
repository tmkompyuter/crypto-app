/**
 * Language + theme settings, persisted on the device with AsyncStorage.
 * Everything is local: no network, no accounts.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lang, translate, TParams } from '../i18n';

export type ThemeName = 'light' | 'dark';

export interface Palette {
  bg: string;
  card: string;
  cardAlt: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  border: string;
  danger: string;
  warn: string;
  ok: string;
  gridCell: string;
}

export const PALETTES: Record<ThemeName, Palette> = {
  light: {
    bg: '#F4F6FA',
    card: '#FFFFFF',
    cardAlt: '#EEF2F8',
    text: '#101828',
    muted: '#667085',
    primary: '#2E5AAC',
    primaryText: '#FFFFFF',
    border: '#DCE3EE',
    danger: '#C0392B',
    warn: '#B54708',
    ok: '#0F7B4F',
    gridCell: '#E4EBF6',
  },
  dark: {
    bg: '#0E1116',
    card: '#171C24',
    cardAlt: '#1F2630',
    text: '#F2F5F9',
    muted: '#98A2B3',
    primary: '#7BA5F5',
    primaryText: '#0E1116',
    border: '#2A3341',
    danger: '#FF7B72',
    warn: '#F5B84A',
    ok: '#4ADE80',
    gridCell: '#232C38',
  },
};

interface SettingsValue {
  lang: Lang;
  theme: ThemeName;
  palette: Palette;
  ready: boolean;
  setLang: (lang: Lang) => void;
  setTheme: (theme: ThemeName) => void;
  t: (key: string, params?: TParams) => string;
}

const SettingsContext = createContext<SettingsValue | undefined>(undefined);

const LANG_KEY = 'crypto.lang';
const THEME_KEY = 'crypto.theme';

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('tk');
  const [theme, setThemeState] = useState<ThemeName>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [storedLang, storedTheme] = await Promise.all([
          AsyncStorage.getItem(LANG_KEY),
          AsyncStorage.getItem(THEME_KEY),
        ]);
        if (!alive) return;
        if (storedLang === 'tk' || storedLang === 'ru' || storedLang === 'en') {
          setLangState(storedLang);
        }
        if (storedTheme === 'light' || storedTheme === 'dark') {
          setThemeState(storedTheme);
        }
      } catch {
        // storage unavailable: keep the defaults
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    AsyncStorage.setItem(LANG_KEY, next).catch(() => undefined);
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    AsyncStorage.setItem(THEME_KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo<SettingsValue>(
    () => ({
      lang,
      theme,
      palette: PALETTES[theme],
      ready,
      setLang,
      setTheme,
      t: (key: string, params?: TParams) => translate(lang, key, params),
    }),
    [lang, theme, ready, setLang, setTheme]
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
