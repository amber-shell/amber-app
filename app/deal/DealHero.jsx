'use client'
// Main card: the amount large, "you receive / fee", the deadline with a countdown, a link to the smart contract.
// Light "from under the edge": amber - the deal is in progress, green - completed, red - dispute; closed without money - no light.
import { CalendarClock, ShieldCheck, ArrowUpRight } from 'lucide-react';
import Amount from '../ui/Amount';
import HelpTip from '../ui/HelpTip';
import { creatorRole, heroDeadline, heroLabel } from './flow';
import { timeLeft } from '../lib/format';
import { openExternalLink } from '../lib/telegram';
import { t } from '../i18n';

const TONVIEWER_URL = process.env.NEXT_PUBLIC_TONVIEWER_URL || 'https://testnet.tonviewer.com';

function glowTone(status) {
    if (status === 'completed') return 'green';
    if (status === 'disputed') return 'red';
    if (status === 'cancelled' || status === 'refunded') return 'none';
    return 'amber';
}

export default function DealHero({ deal, now }) {
    const deadline = heroDeadline(deal, now);
    const left = deadline?.iso ? timeLeft(deadline.iso, now) : null;
    const pct = deal.fee_bps / 100;
    const receiveLabel = deal.role === 'executor' || deal.role === 'visitor' ? t('deal.youReceive') : t('deal.executorReceives');
    const escrowUrl = deal.escrow_address ? `${TONVIEWER_URL}/${deal.escrow_address}` : null;
    // MON-01 (contract v3, fee on top): the executor sees large how much they receive (a round amount), the customer - how
    // much to deposit. Old deals (fee from the amount) - as before: the deal amount large.
    const executorView = deal.role === 'executor' || (deal.role === 'visitor' && creatorRole(deal) === 'customer');
    const payoutFirst = deal.fee_on_top && executorView;

    return (
        <section className='ui-card ui-card--hero deal-hero fx-rise' data-glow={glowTone(deal.status)} aria-label={heroLabel(deal)}>
            <div className='row-between' style={{ height: 24 }}>
                <span className='caps'>{heroLabel(deal)}</span>
                <HelpTip title={t('deal.escrowHelpTitle')}>
                    <p>{t('deal.escrowHelp1')}</p>
                    <p>{t('deal.escrowHelp2')}</p>
                    <p>{t('deal.escrowHelp3')}</p>
                </HelpTip>
            </div>
            <Amount value={payoutFirst ? deal.payout_amount : deal.amount} size='xl' className='deal-hero__amount' />
            <div className='deal-hero__sub'>
                {payoutFirst ? (
                    <>{t('deal.customerDeposits')} <span className='mono deal-hero__payout'>{deal.amount} USDT</span></>
                ) : (
                    <>{receiveLabel} <span className='mono deal-hero__payout'>{deal.payout_amount} USDT</span></>
                )}
                <span aria-hidden='true'> · </span>
                {t(deal.fee_on_top ? 'deal.feeOnTop' : 'deal.fee', { fee: deal.fee_amount, pct })}
            </div>

            {(deadline || escrowUrl) && <hr className='ui-divider' />}
            {(deadline || escrowUrl) && (
                <div className='row-between deal-hero__foot'>
                    {deadline ? (
                        <span className={`row deal-hero__deadline${deadline.overdue || deadline.urgent ? ' is-urgent' : ''}`}>
                            <CalendarClock size={16} aria-hidden='true' />
                            <span>
                                {deadline.text}
                                {left && !left.overdue && (
                                    <> · <span className='mono deal-hero__left'>{t('deal.left', { time: left.text })}</span></>
                                )}
                            </span>
                        </span>
                    ) : <span />}
                    {escrowUrl && (
                        <a className='deal-hero__escrow' href={escrowUrl} target='_blank' rel='noreferrer'
                            onClick={(e) => { e.preventDefault(); openExternalLink(escrowUrl); }}>
                            <ShieldCheck size={15} aria-hidden='true' />
                            {t('deal.escrow')}
                            <ArrowUpRight size={13} aria-hidden='true' />
                        </a>
                    )}
                </div>
            )}
        </section>
    );
}
