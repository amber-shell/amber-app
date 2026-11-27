'use client'
// Large animated emoji: Noto Animated Emoji (Google, CC BY 4.0) as Lottie JSON, self-hosted in public/emoji/
// (no requests to Google from the user's device; the "latest" URL upstream may change the artwork).
// The player (lottie-web light build: SVG renderer, no expressions, no eval - fits the CSP) is loaded lazily on the
// first emoji, the JSON of each emoji - once per session. Decorative by default (aria-hidden); pass `label` otherwise.
// Plays only while visible and while the app is in the foreground. With "reduce motion" it plays once and stops.
// While loading the box is empty (no jump from the system emoji font); on a load error - the system emoji glyph.
import { useEffect, useRef, useState } from 'react';

export const EMOJI = {
    graduation: '🎓',
    wave: '👋',
    handshake: '🤝',
    seedling: '🌱',
    chick: '🐣',
    lock: '🔒',
    confetti: '🎊',
    trophy: '🏆',
    bangbang: '‼️',
    scales: '⚖️',
    hourglass: '⏳',
    lifebuoy: '🛟',
    party: '🥳',
};

let playerPromise = null;
const dataCache = new Map();   // name -> Promise<string> (JSON text: lottie mutates the parsed object, so parse per instance)

function loadPlayer() {
    if (!playerPromise) {
        playerPromise = import('lottie-web/build/player/lottie_light')
            .then((m) => m.default || m)
            .catch((e) => { playerPromise = null; throw e; });
    }
    return playerPromise;
}

function loadData(name) {
    if (!dataCache.has(name)) {
        dataCache.set(name, fetch(`/emoji/${name}.json`)
            .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); })
            .catch((e) => { dataCache.delete(name); throw e; }));
    }
    return dataCache.get(name);
}

// Warm up the player and the given emoji (e.g. before a celebration that is shown for only ~2 s).
export function preloadEmoji(...names) {
    loadPlayer().catch(() => {});
    names.forEach((n) => EMOJI[n] && loadData(n).catch(() => {}));
}

export default function AnimatedEmoji({ name, size = 96, loop = true, label, className = '', style }) {
    const box = useRef(null);
    const [state, setState] = useState('loading');   // loading | ready | error

    useEffect(() => {
        if (!EMOJI[name]) { setState('error'); return undefined; }
        setState('loading');
        let anim = null;
        let cancelled = false;
        let visible = true;
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        const sync = () => {
            if (!anim || reduce) return;
            if (visible && document.visibilityState === 'visible') anim.play();
            else anim.pause();
        };

        Promise.all([loadPlayer(), loadData(name)]).then(([lottie, text]) => {
            if (cancelled || !box.current) return;
            anim = lottie.loadAnimation({
                container: box.current,
                renderer: 'svg',
                loop: reduce ? false : loop,
                autoplay: false,
                animationData: JSON.parse(text),
                rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: true },
            });
            anim.addEventListener('DOMLoaded', () => { if (!cancelled) setState('ready'); });
            if (reduce) anim.play();
            else sync();
        }).catch(() => { if (!cancelled) setState('error'); });

        let io = null;
        if (typeof IntersectionObserver !== 'undefined' && box.current) {
            io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
            io.observe(box.current);
        }
        document.addEventListener('visibilitychange', sync);
        return () => {
            cancelled = true;
            io?.disconnect();
            document.removeEventListener('visibilitychange', sync);
            anim?.destroy();
        };
    }, [name, loop]);

    return (
        <span className={`anim-emoji ${className}`} data-state={state} style={{ width: size, height: size, ...style }}
            role={label ? 'img' : undefined} aria-label={label || undefined} aria-hidden={label ? undefined : true}>
            <span ref={box} className='anim-emoji__player' />
            {state === 'error' && (
                <span className='anim-emoji__glyph' style={{ fontSize: Math.round(size * 0.78) }}>{EMOJI[name]}</span>
            )}
        </span>
    );
}
