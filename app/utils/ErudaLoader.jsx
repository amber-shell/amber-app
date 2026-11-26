'use client'
// Eruda - a debug console inside the Telegram WebView. SEC-09: loaded ONLY with NEXT_PUBLIC_DEBUG=1.
// The version is pinned, integrity (SRI) - the browser will not run the file if it is swapped on the CDN.
// The hash was verified: jsdelivr and unpkg serve the same file (499 928 bytes).
import Script from 'next/script';

const DEBUG = process.env.NEXT_PUBLIC_DEBUG === '1';
export const ERUDA_SRC = 'https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js';
const ERUDA_SRI = 'sha384-weDBY9jeIj4NqaiZF9f6PMAMMY4lIu+0CAI+TjBIE73RctCQOxDoEHltYnstRszI';

export default function ErudaLoader() {
    if (!DEBUG) return null;
    return (
        <Script
            src={ERUDA_SRC}
            integrity={ERUDA_SRI}
            crossOrigin='anonymous'
            strategy='afterInteractive'
            onLoad={() => {
                if (window.eruda) {
                    window.eruda.init();
                    console.log('[ERUDA] Initialized');
                }
            }}
            onError={(e) => console.error('[ERUDA] Failed to load:', e)}
        />
    );
}
