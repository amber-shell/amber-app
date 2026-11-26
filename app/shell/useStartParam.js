'use client'
// Mini App launch link (startapp=deal_<uuid> | invite_<code> | offer_<code> | passport_<code> | control | ref_<label>) - handled ONCE per launch.
// start_param stays in initDataUnsafe for the whole session: without a mark the home screen would redirect on it every time.
// Once handled - remembered in sessionStorage (survives a page reload within the same launch).
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { tg } from '../lib/telegram';
import { markReplace } from './navStack';

const HANDLED_KEY = 'ambershell_start_handled';
let handledInThisLoad = false;   // fallback if sessionStorage is unavailable

function alreadyHandled(param) {
    if (handledInThisLoad) return true;
    try { return window.sessionStorage.getItem(HANDLED_KEY) === param; } catch { return false; }
}
function markHandled(param) {
    handledInThisLoad = true;
    try { window.sessionStorage.setItem(HANDLED_KEY, param); } catch { /* not critical */ }
}

export function useStartParam() {
    const router = useRouter();
    useEffect(() => {
        const param = tg()?.initDataUnsafe?.start_param;
        if (!param || alreadyHandled(param)) return;
        markHandled(param);
        if (param.startsWith('deal_')) {
            markReplace();   // home is replaced by the deal - "Back" from the deal must go to home
            router.replace(`/deals/${param.slice('deal_'.length)}`);
        } else if (param.startsWith('invite_')) {
            // "Deal with me": the create form for a deal with the link owner (addressed deal)
            markReplace();
            router.replace(`/createdeal/new?invite=${encodeURIComponent(param.slice('invite_'.length))}`);
        } else if (param.startsWith('offer_')) {
            // Service by link: the service card - the client reads the terms and orders
            markReplace();
            router.replace(`/services/${encodeURIComponent(param.slice('offer_'.length))}`);
        } else if (param.startsWith('passport_')) {
            // "Deal passport" (GROW-05): the public page of facts about a person
            markReplace();
            router.replace(`/passport/${encodeURIComponent(param.slice('passport_'.length))}`);
        } else if (param === 'control') {
            // The "Open Control" button in the digest and urgent bot messages
            markReplace();
            router.replace('/control');
        }
        // ref_<label> (GROW-03) - only a source label: stay on home. The SERVER records the source
        // from the signed launch data on the user's first visit (app/sources.py), the frontend sends nothing.
    }, [router]);
}
