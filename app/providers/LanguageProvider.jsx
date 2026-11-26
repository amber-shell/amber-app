'use client'
// Interface language. The user's choice: 'system' (the Telegram language) | 'en' | 'ru'. Stored in the Telegram cloud
// (moves between devices) and in localStorage. "System": language_code from Telegram - ru* gets Russian,
// everyone else - English (neutral: no default language is imposed, it can be changed in Profile).
//
// The app renders only after the language is chosen (useLayoutEffect - before the first browser paint),
// so English text does not flash: until then Telegram shows its own loading screen.
// Changing the language in Profile re-renders the whole app (key), because texts are taken by t() at render time.
// The choice is reported to the backend (POST /api/me/language) - the bot writes in this language; the source of truth
// is the choice on the device and in the Telegram cloud, so on a mismatch with /api/me ours is sent.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANGUAGES, setLanguage } from '../i18n';
import { cloudGet, cloudSet, localGet, localSet, tg } from '../lib/telegram';
import { useMe } from './MeProvider';
import { getTelegramInitData } from '../utils/telegram';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Language for bot messages. A network error is not critical: it is sent on the next mismatch
function saveLanguageOnServer(pref) {
    const initData = getTelegramInitData();
    if (!initData) return;
    fetch(`${API_URL}/api/me/language`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${initData}`, 'ngrok-skip-browser-warning': 'true' },
        body: JSON.stringify({ language: pref }),
    }).catch(() => {});
}

export const LANG_KEY = 'ambershell_lang';
const PREFS = ['system', ...LANGUAGES];

const LanguageContext = createContext({ pref: 'system', lang: 'en', setPref: () => {} });

function systemLanguage() {
    const code = (tg()?.initDataUnsafe?.user?.language_code
        || (typeof navigator !== 'undefined' ? navigator.language : '') || 'en').toLowerCase();
    return code.startsWith('ru') ? 'ru' : 'en';
}

const resolveLang = (pref) => (pref === 'system' ? systemLanguage() : pref);

export function LanguageProvider({ children }) {
    const [pref, setPrefState] = useState('system');
    const [lang, setLang] = useState(null);   // null - not chosen yet: render nothing
    const { me } = useMe();
    const sentRef = useRef(null);   // what has already been sent to the server (no repeated requests)

    // Before the first render: the choice from localStorage, otherwise the Telegram language
    useLayoutEffect(() => {
        const local = localGet(LANG_KEY);
        const p = PREFS.includes(local) ? local : 'system';
        const l = resolveLang(p);
        setLanguage(l);
        setPrefState(p);
        setLang(l);
    }, []);

    // Then - the choice from the Telegram cloud (if it was set differently on another device)
    useEffect(() => {
        cloudGet(LANG_KEY).then((cloud) => {
            if (!PREFS.includes(cloud) || cloud === localGet(LANG_KEY)) return;
            localSet(LANG_KEY, cloud);
            const l = resolveLang(cloud);
            setLanguage(l);
            setPrefState(cloud);
            setLang(l);
        });
    }, []);

    // The backend knows another choice (or none yet) - send ours
    useEffect(() => {
        if (me && lang && (me.language || 'system') !== pref && sentRef.current !== pref) {
            sentRef.current = pref;
            saveLanguageOnServer(pref);
        }
    }, [me, lang, pref]);

    const setPref = useCallback((next) => {
        if (!PREFS.includes(next)) return;
        localSet(LANG_KEY, next);
        cloudSet(LANG_KEY, next);
        sentRef.current = next;
        saveLanguageOnServer(next);
        const l = resolveLang(next);
        setLanguage(l);
        setPrefState(next);
        setLang(l);
    }, []);

    if (!lang) return null;
    return (
        <LanguageContext.Provider value={{ pref, lang, setPref }}>
            <div key={lang} style={{ display: 'contents' }}>{children}</div>
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    return useContext(LanguageContext);
}
