'use client'
// Deal log (append-only): who, what, when + details (days, reason, delivered work, links).
// Newest first. Blockchain links go to the explorer (testnet by default).
import { ArrowUpRight } from 'lucide-react';
import SafeValue from '../ui/SafeValue';
import WorkView from './WorkView';
import { formatDateShort } from '../lib/format';
import { openExternalLink } from '../lib/telegram';
import { hasT, t } from '../i18n';

const TONVIEWER_URL = process.env.NEXT_PUBLIC_TONVIEWER_URL || 'https://testnet.tonviewer.com';

function actorLabel(e) {
    if (e.actor_role === 'system') return t('eventActor.system');
    if (e.is_former_participant) return t('eventActor.former');
    const role = hasT(`eventActor.${e.actor_role}`) ? t(`eventActor.${e.actor_role}`) : e.actor_role;
    return e.actor_name ? `${role} ${e.actor_name}` : role;
}

function ExternalLink({ href, children }) {
    return (
        <a className='ui-link' href={href} target='_blank' rel='noreferrer'
            onClick={(ev) => { ev.preventDefault(); openExternalLink(href); }}>
            {children}<ArrowUpRight size={13} aria-hidden='true' />
        </a>
    );
}

function EventDetails({ e }) {
    const d = e.details || {};
    const addressee = { customer: t('deal.dispute.toCustomer'), executor: t('deal.dispute.toExecutor'), both: t('deal.dispute.toBoth') };
    return (
        <>
            {d.tx_hash && <ExternalLink href={`${TONVIEWER_URL}/transaction/${d.tx_hash}`}>{t('eventDetails.verify')}</ExternalLink>}
            {e.action === 'escrow_deployed' && d.escrow_address && (
                <ExternalLink href={`${TONVIEWER_URL}/${d.escrow_address}`}>{t('eventDetails.viewEscrow')}</ExternalLink>
            )}
            {d.days && (
                <span className='tl__note mono'>
                    {t('eventDetails.plusDays', { days: d.days })}
                    {d.deadline ? ` · ${t('eventDetails.newDeadline', { date: formatDateShort(d.deadline) })}` : ''}
                </span>
            )}
            {d.deadline && !d.days && <span className='tl__note'>{t('eventDetails.until', { date: formatDateShort(d.deadline) })}</span>}
            {d.hours && <span className='tl__note mono'>{t('eventDetails.plusHours', { hours: d.hours })}</span>}
            {d.reason && <span className='tl__quote pre-wrap'>"{d.reason}"</span>}
            {d.addressee && <span className='tl__note'>{t('eventDetails.to', { who: addressee[d.addressee] || d.addressee })}</span>}
            {d.text && <span className='tl__quote pre-wrap'>{d.text}</span>}
            {(d.links || []).length > 0 && (
                <div className='stack' style={{ gap: 4 }}>
                    {d.links.map((x, i) => (
                        <span key={i} className='tl__note'>{x.label || t('deal.extraLink')}: <SafeValue value={x.value} /></span>
                    ))}
                </div>
            )}
            {d.work && <WorkView work={d.work} compact />}
        </>
    );
}

export default function Timeline({ events }) {
    const list = [...(events || [])].reverse();
    return (
        <ol className='tl'>
            {list.map((e) => (
                <li key={e.id} className='tl__item' data-system={e.actor_role === 'system' || undefined}>
                    <span className='tl__dot' aria-hidden='true' />
                    <div className='tl__body'>
                        <span className='tl__time mono'>{formatDateShort(e.at)}</span>
                        <span className='tl__text'>
                            <b>{actorLabel(e)}</b> · {hasT(`events.${e.action}`) ? t(`events.${e.action}`) : e.action}
                        </span>
                        <EventDetails e={e} />
                    </div>
                </li>
            ))}
        </ol>
    );
}
