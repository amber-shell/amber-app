'use client'
// The Telegram system "Back" button (in the Mini App header) instead of own buttons on screen.
// Menu tabs do not have it; other screens do. If there is nothing behind in the app (the screen was opened directly
// via a link), "Back" goes to home rather than nowhere. Screen accounting - shell/navStack.js.
//
// On Android the TON Connect modal adds its own entry to the browser history by default (history.pushState) and removes
// it itself on close; router.back() could "eat" that entry instead of the screen. Hence: (1) this TON Connect feature
// is disabled (enableAndroidBackHandler: false in WalletProvider); (2) if the TON Connect modal is open, "Back"
// closes it rather than leaving the page; (3) fallback - if the URL did not change after router.back(),
// navigate to the previous screen explicitly.
import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTonConnectUI } from '@tonconnect/ui-react';
import { isTabRoute } from './routes';
import { canGoBack, markBack, markReplace, previousPath, recordPath } from './navStack';
import { haptic, tg, tgVersionAtLeast } from '../lib/telegram';

const BACK_CHECK_MS = 700;   // within this time a history navigation manages to change the URL

export function useTelegramBackButton() {
    const pathname = usePathname();
    const router = useRouter();
    const [tonConnectUI] = useTonConnectUI();
    const pathRef = useRef(pathname);

    useEffect(() => { pathRef.current = pathname; recordPath(pathname); }, [pathname]);

    useEffect(() => {
        const app = tg();
        if (!app || !tgVersionAtLeast('6.1')) return undefined;
        const button = app.BackButton;
        if (isTabRoute(pathname)) {
            button.hide();
            return undefined;
        }
        const onBack = () => {
            haptic.impact('light');
            if (tonConnectUI?.modalState?.status === 'opened') {
                tonConnectUI.closeModal('action-cancelled');
                return;
            }
            if (!canGoBack()) {
                markReplace();
                router.replace('/');
                return;
            }
            const from = pathname;
            const target = previousPath();
            router.back();
            setTimeout(() => {
                if (pathRef.current !== from) return;
                markBack();
                router.replace(target);
            }, BACK_CHECK_MS);
        };
        button.show();
        button.onClick(onBack);
        return () => button.offClick(onBack);
    }, [pathname, router, tonConnectUI]);
}
