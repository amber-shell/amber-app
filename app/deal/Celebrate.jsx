'use client'
// A small celebration: a large animated emoji + amber sparks for ~2 s
// and a vibration - only at two happy moments: "Funded" (funded) and "Deal completed" (completed).
// Only for the deal parties, once per deal and moment (a localStorage mark), and only if the moment is fresh
// (the log event is younger than 3 days) - so an old completed deal does not "celebrate" on first open.
// Emoji: funded - lock; completed - confetti for the customer, trophy for the executor.
// A tap closes it right away; with "reduce motion" - no sparks, the emoji plays once.
// remember=false - the practice deal (UX-05): a celebration on every run-through, no localStorage mark.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { haptic, localGet, localSet } from '../lib/telegram';
import AnimatedEmoji, { preloadEmoji } from '../ui/AnimatedEmoji';
import { t } from '../i18n';

const MOMENTS = new Set(['funded', 'completed']);
const OPEN = new Set(['created', 'requested', 'accepted', 'funding', 'funded', 'in_progress', 'submitted', 'releasing']);
const FRESH_MS = 3 * 86400 * 1000;
const SHOW_MS = 2200;
// Sparks: direction (dx, dy in px) - evenly around a circle, slightly different lengths
const SPARKS = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    const r = 70 + (i % 3) * 14;
    return { dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r), d: (i % 4) * 40 };
});

function momentOf(deal) {
    if (!deal || !MOMENTS.has(deal.status) || !['customer', 'executor'].includes(deal.role)) return null;
    const ev = [...(deal.events || [])].reverse().find((e) => e.to_status === deal.status);
    if (!ev || Date.now() - new Date(ev.at).getTime() > FRESH_MS) return null;
    return `ambershell_cele_${deal.id}_${deal.status}`;
}

export default function Celebrate({ deal, remember = true }) {
    const [show, setShow] = useState(null);   // { key, status, role }
    const key = momentOf(deal);
    const party = ['customer', 'executor'].includes(deal?.role);

    // The celebration lasts ~2 s: load the emoji in advance while the deal is still open
    useEffect(() => {
        if (party && OPEN.has(deal?.status)) preloadEmoji('lock', deal.role === 'executor' ? 'trophy' : 'confetti');
    }, [party, deal?.status, deal?.role]);

    useEffect(() => {
        if (!key || (remember && localGet(key))) return undefined;
        if (remember) localSet(key, '1');
        setShow({ status: deal.status, role: deal.role });
        haptic.notify('success');
        const timer = setTimeout(() => setShow(null), SHOW_MS);
        return () => clearTimeout(timer);
    }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

    if (!show || typeof document === 'undefined') return null;
    const who = show.status === 'completed' && show.role === 'executor' ? 'executor' : show.role;
    const emoji = show.status === 'funded' ? 'lock' : show.role === 'executor' ? 'trophy' : 'confetti';
    return createPortal(
        <div className='celebrate' role='status' onClick={() => setShow(null)}>
            <div className='celebrate__card'>
                <div className='celebrate__burst' aria-hidden='true'>
                    {SPARKS.map((s, i) => (
                        <span key={i} className='celebrate__spark'
                            style={{ '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, animationDelay: `${120 + s.d}ms` }} />
                    ))}
                    <AnimatedEmoji name={emoji} size={96} className='celebrate__emoji' />
                </div>
                <b className='celebrate__title'>{t(`deal.celebrate.${show.status}Title`)}</b>
                <span className='celebrate__text'>
                    {t(`deal.celebrate.${show.status}_${who}`, { payout: deal.payout_amount })}
                </span>
            </div>
        </div>,
        document.body,
    );
}
