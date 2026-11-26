// Stage bar: where the deal is now and what comes next.
// Six icons: completed ones filled with color, the current one "breathes",
// future ones grey; a line between them. The caption - only the status and "step N of 6" (stage names - for screen readers).
import { BadgeCheck, Eye, FilePen, Hammer, Lock, UserCheck } from 'lucide-react';
import { statusInfo } from '../ui/statuses';
import { progress, TOTAL_STEPS } from './flow';
import { t, tl } from '../i18n';

const ICONS = [FilePen, UserCheck, Lock, Hammer, Eye, BadgeCheck];

export default function DealProgress({ deal }) {
    const p = progress(deal);
    const names = tl('deal.steps');
    const nextName = p.current !== null && p.current + 1 < TOTAL_STEPS ? names[p.current + 1] : null;
    return (
        <section className='ui-card ui-card--compact deal-progress fx-rise' style={{ '--i': 1 }}
            aria-label={t('deal.stepOf', { n: (p.current ?? p.done) + 1, total: TOTAL_STEPS })}>
            <div className='row-between deal-progress__head'>
                <span className='deal-progress__title'>{statusInfo(deal.status).label}</span>
                {p.current !== null && (
                    <span className='mono muted deal-progress__meta'>
                        {t('deal.stepOf', { n: p.current + 1, total: TOTAL_STEPS })}
                        {nextName && ` · ${t('deal.next', { step: nextName.toLowerCase() })}`}
                    </span>
                )}
            </div>
            <ol className='stepper' data-tone={p.tone}>
                {ICONS.map((Icon, i) => {
                    const state = i < p.done ? 'done' : i === p.current ? 'current' : 'todo';
                    return (
                        <li key={i} className='stepper__item' data-state={state}>
                            {i > 0 && <span className='stepper__line' data-filled={i <= p.done || undefined} aria-hidden='true' />}
                            <span className={`stepper__node${state === 'current' ? ' fx-breathe' : ''}`}>
                                <Icon size={15} aria-hidden='true' />
                            </span>
                            <span className='visually-hidden'>{names[i]}{state === 'done' ? ' ✓' : state === 'current' ? ' ←' : ''}</span>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
