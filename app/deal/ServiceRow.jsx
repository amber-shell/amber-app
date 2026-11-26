'use client'
// Service by link: the status badge and the service row in "Deals -> Services".
import Link from 'next/link';
import { formatAmount } from '../ui/Amount';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

const STATUS_TONE = { active: 'green', paused: 'gold', closed: 'neutral' };

export function ServiceStatus({ status, variant = 'full' }) {
    const classes = ['ui-pill', variant === 'dot' && 'ui-pill--dot'].filter(Boolean).join(' ');
    return (
        <span className={classes} data-tone={STATUS_TONE[status] || 'neutral'}>
            {variant === 'dot' && <span className='ui-pill__dot' aria-hidden='true' />}
            {t(`service.status.${status}`)}
        </span>
    );
}

export function ServiceRow({ service }) {
    const c = service.counts || {};
    return (
        <Link href={`/services/${service.code}`} className='ui-list__row' onClick={() => haptic.select()}>
            <span className='ui-list__main'>
                <span className='ui-list__title'>{service.title}</span>
                <span className='row' style={{ gap: 8 }}>
                    <ServiceStatus status={service.status} variant='dot' />
                    <span className='ui-list__sub' style={{ fontSize: 12 }}>
                        {c.pending ? t('service.rowPending', { n: c.pending }) : t('service.rowOrders', { n: c.total || 0 })}
                    </span>
                </span>
            </span>
            <span className='deal-row__amount'>
                <span className='mono'>{formatAmount(service.payout_amount)}</span>
                <span className='deal-row__role'>{t('service.perOrder')}</span>
            </span>
        </Link>
    );
}
