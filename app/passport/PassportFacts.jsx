'use client'
// GROW-05 "Deal passport": facts from the deal log as tiles (shared by the public page and Profile)
// and a short line for the deal header. No amounts - they would reveal income.
import { CalendarDays, CircleCheck, Scale, Timer, Undo2 } from 'lucide-react';
import { locale, t } from '../i18n';

function Tile({ icon: Icon, tone, value, label, sub }) {
    return (
        <div className='stat-tile'>
            <span className='ui-icon-tile' data-tone={tone}><Icon size={16} aria-hidden='true' /></span>
            <b className='mono stat-tile__value'>{value}</b>
            <span className='stat-tile__label'>{label}</span>
            {sub && <span className='stat-tile__label passport-tile__sub'>{sub}</span>}
        </div>
    );
}

export function memberSince(iso) {
    if (!iso) return '-';
    try {
        return new Intl.DateTimeFormat(locale(), { month: 'long', year: 'numeric' }).format(new Date(`${iso}T00:00:00Z`));
    } catch {
        return iso.slice(0, 7);
    }
}

export default function PassportFacts({ facts: f }) {
    if (!f) return null;
    const onTime = f.on_time_pct === null || f.on_time_pct === undefined ? '-' : `${f.on_time_pct}%`;
    return (
        <div className='stack' style={{ gap: 10 }}>
            <div className='stat-tiles passport-tiles'>
                <Tile icon={CircleCheck} tone='green' value={f.completed} label={t('passport.completed', { n: f.completed })}
                    sub={f.completed ? t('passport.withPeople', { n: f.counterparties }) : null} />
                <Tile icon={Timer} tone='amber' value={onTime} label={t('passport.onTime')}
                    sub={f.on_time_base ? t('passport.onTimeBase', { n: f.on_time_base }) : t('passport.onTimeNone')} />
                <Tile icon={Scale} tone={f.disputes_lost ? 'red' : 'indigo'} value={f.disputes} label={t('passport.disputes', { n: f.disputes })}
                    sub={f.disputes ? t('passport.disputesLost', { n: f.disputes_lost }) : null} />
                <Tile icon={Undo2} tone={f.refunded_as_executor ? 'gold' : 'neutral'} value={f.refunded_as_executor}
                    label={t('passport.refunded')} />
            </div>
            <div className='kv'>
                <div className='kv__row'>
                    <span className='kv__k'>{t('passport.roles')}</span>
                    <span className='kv__v'>{t('passport.rolesValue', { ex: f.as_executor, cu: f.as_customer })}</span>
                </div>
                {f.disputes_open > 0 && (
                    <div className='kv__row'>
                        <span className='kv__k'>{t('passport.disputesOpenLabel')}</span>
                        <span className='kv__v'>{f.disputes_open}</span>
                    </div>
                )}
                <div className='kv__row'>
                    <span className='kv__k'><CalendarDays size={13} aria-hidden='true' style={{ verticalAlign: '-2px', marginRight: 4 }} />{t('passport.since')}</span>
                    <span className='kv__v'>{memberSince(f.member_since)}</span>
                </div>
            </div>
        </div>
    );
}

// Short line for the deal header: "3 deals - 66 % on time - 1 dispute"
export function passportLine(f) {
    if (!f || !f.completed) return t('passport.lineNew');
    const parts = [t('passport.lineDeals', { n: f.completed })];
    if (f.on_time_pct !== null && f.on_time_pct !== undefined) parts.push(t('passport.lineOnTime', { pct: f.on_time_pct }));
    parts.push(f.disputes ? t('passport.lineDisputes', { n: f.disputes }) : t('passport.lineNoDisputes'));
    return parts.join(' · ');
}
