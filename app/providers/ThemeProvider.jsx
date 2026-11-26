'use client'
// Interface theme. The user's choice: 'system' (as in Telegram) | 'light' | 'dark'.
// Stored in the Telegram cloud (moves between devices) and in localStorage (to apply it before the first render -
// done by the script in layout.jsx). The theme goes into <html data-theme>, colors - in styles/tokens.css.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cloudGet, cloudSet, localGet, localSet, paintTelegramChrome, tg } from '../lib/telegram';

export const THEME_KEY = 'ambershell_theme';
const PREFS = ['system', 'light', 'dark'];

const ThemeContext = createContext({ pref: 'system', theme: 'dark', setPref: () => {} });

function systemTheme() {
    const scheme = tg()?.colorScheme;
    if (scheme === 'light' || scheme === 'dark') return scheme;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: light)').matches) return 'light';
    return 'dark';
}

function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    // Telegram header color = page background (the value is taken from the tokens, so colors are not kept in two places)
    const chrome = getComputedStyle(document.documentElement).getPropertyValue('--tg-chrome').trim();
    paintTelegramChrome(chrome);
}

export function ThemeProvider({ children }) {
    const [pref, setPrefState] = useState('system');
    const [theme, setTheme] = useState('dark');

    // The first value - from localStorage (the same the script in layout applied), then - from the Telegram cloud
    useEffect(() => {
        const local = localGet(THEME_KEY);
        if (PREFS.includes(local)) setPrefState(local);
        cloudGet(THEME_KEY).then((cloud) => {
            if (PREFS.includes(cloud) && cloud !== local) {
                setPrefState(cloud);
                localSet(THEME_KEY, cloud);
            }
        });
    }, []);

    useEffect(() => {
        const resolve = () => {
            const next = pref === 'system' ? systemTheme() : pref;
            setTheme(next);
            apply(next);
        };
        resolve();
        if (pref !== 'system') return undefined;
        // The user changed the Telegram theme while the app is open
        const app = tg();
        app?.onEvent?.('themeChanged', resolve);
        const media = window.matchMedia?.('(prefers-color-scheme: light)');
        media?.addEventListener?.('change', resolve);
        return () => {
            app?.offEvent?.('themeChanged', resolve);
            media?.removeEventListener?.('change', resolve);
        };
    }, [pref]);

    const setPref = useCallback((next) => {
        if (!PREFS.includes(next)) return;
        setPrefState(next);
        localSet(THEME_KEY, next);
        cloudSet(THEME_KEY, next);
    }, []);

    return <ThemeContext.Provider value={{ pref, theme, setPref }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    return useContext(ThemeContext);
}
