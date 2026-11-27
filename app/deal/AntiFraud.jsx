'use client'
// SEC-11: a large warning to the executor before the deposit. The most common escrow scam is "I already paid, here is a
// screenshot, start working". The money is in only when the status here is "Funded" (set by the server from an escrow read).
// Shown to whoever is or will become the executor: the deal's executor or a visitor of a customer's deal.
import HelpTip from '../ui/HelpTip';
import AnimatedEmoji from '../ui/AnimatedEmoji';
import { creatorRole } from './flow';
import { t } from '../i18n';

const BEFORE_DEPOSIT = new Set(['created', 'requested', 'accepted', 'funding']);

export function showAntiFraud(deal) {
    if (!deal || !BEFORE_DEPOSIT.has(deal.status)) return false;
    return deal.role === 'executor' || (deal.role === 'visitor' && creatorRole(deal) === 'customer');
}

export default function AntiFraud({ deal }) {
    if (!showAntiFraud(deal)) return null;
    return (
        <div className='antifraud fx-rise' style={{ '--i': 2 }} role='note'>
            <AnimatedEmoji name='bangbang' size={36} className='antifraud__emoji' />
            <div className='stack' style={{ gap: 4, flex: 1 }}>
                <b className='antifraud__title'>{t('antifraud.title')}</b>
                <span className='antifraud__text'>{t('antifraud.text')}</span>
            </div>
            <HelpTip title={t('antifraud.helpTitle')}><p>{t('antifraud.help')}</p></HelpTip>
        </div>
    );
}
