'use client'
// A deal row in a list. Two kinds: regular (title, status, amount) and "awaiting action" (what to do and how much time is left).
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import StatusPill from '../ui/StatusPill';
import { formatAmount } from '../ui/Amount';
import { timeLeft } from '../lib/format';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

export function DealRow({ deal, attention }) {
    const amount = deal.role === 'executor' ? deal.payout_amount || deal.amount : deal.amount;
    return (
        <Link href={`/deals/${deal.id}`} className='ui-list__row' onClick={() => haptic.select()}>
            <span className='ui-list__main'>
                <span className='row' style={{ gap: 8, minWidth: 0 }}>
                    {attention && <span className='attn-dot' title={attention.label} aria-label={attention.label} role='img' />}
                    <span className='ui-list__title'>{deal.title}</span>
                </span>
                <span className='row' style={{ gap: 8 }}>
                    <StatusPill status={deal.status} variant='dot' />
                    <span className='ui-list__sub mono' style={{ fontSize: 12 }}>{deal.number}</span>
                </span>
            </span>
            <span className='deal-row__amount'>
                <span className='mono'>{formatAmount(amount)}</span>
                <span className='deal-row__role'>{deal.role === 'executor' ? t('deals.asExecutor') : t('deals.asCustomer')}</span>
            </span>
        </Link>
    );
}

export function AttentionRow({ deal, attention, now }) {
    const Icon = attention.icon;
    const left = attention.deadline ? timeLeft(attention.deadline, now) : null;
    return (
        <Link href={`/deals/${deal.id}`} className='attention-row' onClick={() => haptic.select()}>
            <span className='ui-icon-tile' data-tone={attention.tone}><Icon size={19} aria-hidden='true' /></span>
            <span className='ui-list__main'>
                <span className='ui-list__title' style={{ fontWeight: 600 }}>{attention.label}</span>
                <span className='ui-list__sub'>
                    {deal.title} · <span className='mono'>{formatAmount(deal.amount)} USDT</span>
                </span>
            </span>
            {left && (
                <span className={`mono attention-row__left${left.overdue || attention.tone === 'red' ? ' is-urgent' : ''}`}>
                    {left.text.split(' ')[0]}
                </span>
            )}
            <ChevronRight size={18} className='muted' aria-hidden='true' />
        </Link>
    );
}
