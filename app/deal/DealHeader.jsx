// Deal header: number, status, title, parties ("you - executor")
// GROW-05: below the parties - the other party's "Deal passport" in one line (only if they chose to show it);
// a tap opens the passport page.
import Link from 'next/link';
import { ChevronRight, IdCard } from 'lucide-react';
import StatusPill from '../ui/StatusPill';
import { passportLine } from '../passport/PassportFacts';
import { personName } from '../lib/format';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

function Party({ label, user, isMe }) {
    return (
        <span>
            {label} <span className='deal-party-name'>{user ? personName(user) : '-'}</span>
            {isMe && <span className='muted'> ({t('deal.you')})</span>}
        </span>
    );
}

function PassportLink({ side, user, passport }) {
    return (
        <Link href={`/passport/${passport.code}`} className='deal-passport' onClick={() => haptic.select()}>
            <IdCard size={15} aria-hidden='true' />
            <span className='deal-passport__text'>
                <span className='deal-passport__who'>{t(`passport.of.${side}`, { name: user ? personName(user) : '' })}</span>
                <span className='mono'>{passportLine(passport.facts)}</span>
            </span>
            <ChevronRight size={15} aria-hidden='true' />
        </Link>
    );
}

export default function DealHeader({ deal }) {
    // The responder is shown only once the creator confirmed them (GROW-01: for an "invoice" this is the customer)
    const x = deal.created_by === 'executor';
    const showExecutor = deal.executor && (x || deal.status !== 'requested');
    const showCustomer = deal.customer && (!x || deal.status !== 'requested');
    return (
        <header className='deal-head'>
            <div className='row-between'>
                <span className='mono muted deal-head__number'>{deal.number}</span>
                <StatusPill status={deal.status} />
            </div>
            <h1 className='deal-title'>{deal.title}</h1>
            <div className='deal-parties-line'>
                {showCustomer
                    ? <Party label={t('deal.customer')} user={deal.customer} isMe={deal.role === 'customer'} />
                    : <span className='muted'>{t('deal.noCustomerYet')}</span>}
                <span aria-hidden='true'>·</span>
                {showExecutor
                    ? <Party label={t('deal.executor')} user={deal.executor} isMe={deal.role === 'executor'} />
                    : <span className='muted'>{t('deal.noExecutorYet')}</span>}
            </div>
            {['executor', 'customer'].filter((side) => side !== deal.role && deal.passports?.[side]).map((side) => (
                <PassportLink key={side} side={side} user={deal[side]} passport={deal.passports[side]} />
            ))}
        </header>
    );
}
