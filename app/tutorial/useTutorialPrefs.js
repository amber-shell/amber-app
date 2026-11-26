'use client'
// UX-05: whether the person hid the practice deal offer and whether they completed it. Stored in the Telegram cloud
// (moves between devices, like the theme) and in localStorage (available immediately at launch, before the cloud answers).
// The server does not know about it and should not: it is a personal interface setting.
import { useCallback, useEffect, useState } from 'react';
import { cloudGet, cloudRemove, cloudSet, localGet, localSet } from '../lib/telegram';

const HIDDEN = 'ambershell_tutorial_hidden';
const DONE = 'ambershell_tutorial_done';

function save(key) {
    localSet(key, '1');
    cloudSet(key, '1');
}

export function markTutorialDone() {
    save(DONE);
}

// Dev environment only (a button in Profile): show the offer on home again - for testing
export function resetTutorialPrefs() {
    try { window.localStorage.removeItem(HIDDEN); window.localStorage.removeItem(DONE); } catch { /* not critical */ }
    cloudRemove([HIDDEN, DONE]);
}

export function useTutorialPrefs() {
    const [state, setState] = useState({ loaded: false, hidden: false, done: false });

    useEffect(() => {
        let alive = true;
        const hidden = localGet(HIDDEN) === '1';
        const done = localGet(DONE) === '1';
        setState({ loaded: true, hidden, done });
        Promise.all([cloudGet(HIDDEN), cloudGet(DONE)]).then(([h, d]) => {
            if (!alive) return;
            if (h === '1') localSet(HIDDEN, '1');
            if (d === '1') localSet(DONE, '1');
            setState((s) => ({ ...s, hidden: s.hidden || h === '1', done: s.done || d === '1' }));
        });
        return () => { alive = false; };
    }, []);

    const hide = useCallback(() => {
        save(HIDDEN);
        setState((s) => ({ ...s, hidden: true }));
    }, []);

    return { ...state, hide };
}
