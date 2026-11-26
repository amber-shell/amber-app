'use client';

import { useEffect } from 'react';

export function useTelegramViewport() {
    useEffect(() => {
        const tg = window.Telegram?.WebApp;
        if (!tg) return;

        // Expand the Mini App to the maximum
        tg.expand();

        const updateViewport = () => {
            // viewportStableHeight is stable against swipes and keyboard animations
            const stableHeight = tg.viewportStableHeight || window.innerHeight;
            const height = tg.viewportHeight || window.innerHeight;

            document.documentElement.style.setProperty('--tg-viewport-height', `${height}px`);
            document.documentElement.style.setProperty('--tg-viewport-stable-height', `${stableHeight}px`);
        };

        // Initial setup
        updateViewport();

        // Subscribe to window height changes in Telegram
        tg.onEvent('viewportChanged', updateViewport);

        return () => {
            tg.offEvent('viewportChanged', updateViewport);
        };
    }, []);
}