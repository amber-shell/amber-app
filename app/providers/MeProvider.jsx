'use client'
// "Who am I" (GET /api/me): roles, badge counters, whether the rules are accepted. One request for the whole app instead
// of separate ones in the menu, profile and rules window. Refreshed on navigation between sections (at most once per
// 15 sec) and via refresh() - e.g. right after "Accept the rules".
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getTelegramInitData } from '../utils/telegram';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const MIN_INTERVAL_MS = 15000;

const MeContext = createContext({ me: null, loaded: false, refresh: async () => {} });

export function MeProvider({ children }) {
    const pathname = usePathname();
    const [me, setMe] = useState(null);
    const [loaded, setLoaded] = useState(false);   // true - the request finished (successfully or not)
    const lastFetch = useRef(0);

    const refresh = useCallback(async () => {
        const initData = getTelegramInitData();
        if (!initData) {
            setLoaded(true);
            return null;
        }
        lastFetch.current = Date.now();
        try {
            const r = await fetch(`${API_URL}/api/me`, {
                headers: { 'Authorization': `Bearer ${initData}`, 'ngrok-skip-browser-warning': 'true' },
            });
            const data = r.ok ? await r.json() : null;
            if (data) setMe(data);
            return data;
        } catch {
            return null;
        } finally {
            setLoaded(true);
        }
    }, []);

    useEffect(() => {
        if (Date.now() - lastFetch.current < MIN_INTERVAL_MS && lastFetch.current) return;
        refresh();
    }, [pathname, refresh]);

    return <MeContext.Provider value={{ me, loaded, refresh }}>{children}</MeContext.Provider>;
}

export function useMe() {
    return useContext(MeContext);
}
