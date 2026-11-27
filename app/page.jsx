'use client';
// Home: how much money is in escrows now, "Awaiting your action",
// for staff - "Workspace" (Control, Arbitration, Analytics, Staff), recent deals.
// For a newcomer without deals - a three-step explanation and a "Create deal" button.
// The three steps are icons in a row, details - behind "?"; cards appear one after another.
// UX-05: below the header - an offer to go through the practice deal (until it is hidden or completed).
import Link from 'next/link';
import { BadgeCheck, ChartColumn, ChevronRight, FilePen, Lock, Scale, ShieldAlert, Users, Wallet } from 'lucide-react';
import HelpTip from './ui/HelpTip';
import Amount from './ui/Amount';
import Avatar from './ui/Avatar';
import Button from './ui/Button';
import Logo from './ui/Logo';
import Skeleton, { SkeletonCard } from './ui/Skeleton';
import { AttentionRow, DealRow } from './deal/DealRow';
import { attentionFor } from './deal/attention';
import { ESCROW_STATUSES, sumAmounts, useMyDeals } from './deal/useMyDeals';
import { useMe } from './providers/MeProvider';
import TutorialOffer from './tutorial/TutorialOffer';
import AnimatedEmoji from './ui/AnimatedEmoji';
import { useNow } from './lib/format';
import { haptic } from './lib/telegram';
import { t } from './i18n';

const ATTENTION_MAX = 5;
const RECENT_MAX = 3;

function Tile({ href, icon: Icon, tone, title, sub, count, urgent }) {
    return (
        <Link href={href} className='ws-tile' onClick={() => haptic.select()}>
            <span className='row-between'>
                <span className='ui-icon-tile' data-tone={tone} style={{ width: 36, height: 36, borderRadius: 12 }}>
                    <Icon size={18} aria-hidden='true' />
                </span>
                {count !== undefined && <span className='mono ws-tile__count'>{count}</span>}
            </span>
            <span className='stack' style={{ gap: 2 }}>
                <span className='ws-tile__title'>{title}</span>
                <span className={`ws-tile__sub${urgent ? ' is-urgent' : ''}`}>{sub}</span>
            </span>
        </Link>
    );
}

function Workspace({ me }) {
    const isStaff = me && (me.is_owner || me.is_arbiter || me.is_dispatcher || me.is_analyst);
    if (!isStaff) return null;
    return (
        <section className='stack' style={{ gap: 8 }} aria-label={t('home.workspace')}>
            <div className='row-between'>
                <h2 className='section-title'>{t('home.workspace')}</h2>
                <span className='ui-hint'>{t('home.staffOnly')}</span>
            </div>
            <div className='ws-grid'>
                {me.is_dispatcher && (
                    <Tile href='/control' icon={ShieldAlert} tone={me.open_incidents ? 'red' : 'neutral'} title={t('home.control')}
                        count={me.open_incidents} urgent={me.open_incidents > 0}
                        sub={me.open_incidents ? t('home.controlOpen', { n: me.open_incidents }) : t('home.controlClear')} />
                )}
                {me.is_arbiter && (
                    <Tile href='/arbiter' icon={Scale} tone='indigo' title={t('home.arbitration')} count={me.unassigned_disputes}
                        sub={me.unassigned_disputes ? t('home.arbitrationFree', { n: me.unassigned_disputes }) : t('home.arbitrationClear')} />
                )}
                {me.is_analyst && (
                    <Tile href='/analytics' icon={ChartColumn} tone='amber' title={t('analytics.title')} sub={t('analytics.tileSub')} />
                )}
                {me.is_owner && (
                    <Tile href='/staff' icon={Users} tone='neutral' title={t('home.staff')} sub={t('home.staffSub')} />
                )}
            </div>
        </section>
    );
}

const FIRST_STEPS = [[FilePen, 'amber'], [Wallet, 'indigo'], [BadgeCheck, 'green']];

function FirstDeal() {
    return (
        <section className='ui-card ui-card--hero first-deal fx-rise' style={{ '--i': 1 }}>
            <AnimatedEmoji name='handshake' size={72} />
            <div className='row-between' style={{ alignItems: 'flex-start' }}>
                <div className='stack' style={{ gap: 4 }}>
                    <h2 className='first-deal__title'>{t('home.emptyTitle')}</h2>
                    <p className='muted' style={{ fontSize: 14, lineHeight: '20px', margin: 0 }}>{t('home.emptyText')}</p>
                </div>
                <HelpTip title={t('home.howTitle')}>
                    <p>{t('home.howText')}</p>
                    {[1, 2, 3].map((n) => <p key={n}><b>{n}.</b> {t(`home.howStep${n}`)}</p>)}
                </HelpTip>
            </div>
            <div className='steps-row'>
                {FIRST_STEPS.map(([Icon, tone], i) => (
                    <FirstStep key={i} i={i} Icon={Icon} tone={tone} last={i === FIRST_STEPS.length - 1} />
                ))}
            </div>
            <Button href='/createdeal' size='lg' block className='fx-shine'>{t('home.createFirst')}</Button>
        </section>
    );
}

function FirstStep({ i, Icon, tone, last }) {
    return (
        <>
            <div className='steps-row__item'>
                <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i + 2 }}><Icon size={22} aria-hidden='true' /></span>
                <span className='steps-row__label'>{t(`home.emptyStep${i + 1}`)}</span>
            </div>
            {!last && <ChevronRight size={16} className='steps-row__arrow' aria-hidden='true' />}
        </>
    );
}

export default function Home() {
    const { me } = useMe();
    const { deals } = useMyDeals();
    const now = useNow();

    const header = (
        <header className='row-between'>
            <span className='row' style={{ gap: 10 }}>
                <Logo height={20} />
                <span className='home-brand'>AmberShell</span>
            </span>
            <Link href='/profile' aria-label={t('nav.profile')} className='home-avatar'>
                <Avatar user={me} size={40} />
            </Link>
        </header>
    );

    if (deals === null) {
        return (
            <div className='page home'>
                {header}
                <SkeletonCard hero lines={1} />
                <Skeleton width={160} height={16} />
                <SkeletonCard lines={2} />
            </div>
        );
    }

    const inEscrow = deals.filter((d) => ESCROW_STATUSES.has(d.status));
    const attention = deals.map((d) => ({ deal: d, attention: attentionFor(d, now) })).filter((x) => x.attention);

    return (
        <div className='page home'>
            {header}

            <TutorialOffer />

            {deals.length === 0 ? (
                <>
                    <Workspace me={me} />
                    <FirstDeal />
                </>
            ) : (
                <>
                    <section className='ui-card ui-card--hero home-hero fx-rise' aria-label={t('home.inEscrowNow')}
                        data-empty={inEscrow.length === 0 || undefined}>
                        <span className='caps row' style={{ gap: 6 }}><Lock size={13} aria-hidden='true' />{t('home.inEscrowNow')}</span>
                        <Amount value={sumAmounts(inEscrow.map((d) => d.amount))} size='lg' className='home-hero__amount' />
                        <span className='muted' style={{ fontSize: 14 }}>
                            {inEscrow.length === 0 ? t('home.nothingInEscrow')
                                : inEscrow.length === 1 ? t('home.acrossOne') : t('home.acrossDeals', { n: inEscrow.length })}
                        </span>
                    </section>

                    <Workspace me={me} />

                    {attention.length > 0 && (
                        <section className='stack fx-rise' style={{ gap: 8, '--i': 2 }} aria-label={t('home.needsAction')}>
                            <div className='row' style={{ gap: 8 }}>
                                <h2 className='section-title'>{t('home.needsAction')}</h2>
                                <span className='count-badge mono'>{attention.length}</span>
                            </div>
                            <div className='stack' style={{ gap: 8 }}>
                                {attention.slice(0, ATTENTION_MAX).map(({ deal, attention: a }) => (
                                    <AttentionRow key={deal.id} deal={deal} attention={a} now={now} />
                                ))}
                            </div>
                        </section>
                    )}

                    <section className='stack fx-rise' style={{ gap: 8, '--i': 3 }} aria-label={t('home.recent')}>
                        <div className='row-between'>
                            <h2 className='section-title'>{t('home.recent')}</h2>
                            <Link href='/deals' className='section-link'>{t('home.allDeals')}<ChevronRight size={16} aria-hidden='true' /></Link>
                        </div>
                        <div className='ui-list'>
                            {deals.slice(0, RECENT_MAX).map((d) => <DealRow key={d.id} deal={d} />)}
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
