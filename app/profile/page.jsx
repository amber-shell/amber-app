'use client'
// Profile: who I am, Telegram ID (a future staff member sends it to the owner), theme,
// staff sections and the service rules (reread in a sheet). Data - from MeProvider (/api/me).
// A centered header (avatar, name, roles), Telegram ID - a line with "?"; cards appear one after another.
// GROW-05: the "Deal passport" card - show/hide.
// "Help" - the documentation site (NEXT_PUBLIC_DOCS_URL), if set.
// UX-05: "Practice deal" in the "About" section - go through it again or after hiding it on the home screen.
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BadgeCheck, ChartColumn, Check, ChevronRight, Copy, FileText, GraduationCap, LifeBuoy, RotateCcw, Scale, ShieldAlert, Users } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Card from '../ui/Card';
import Sheet from '../ui/Sheet';
import HelpTip from '../ui/HelpTip';
import Skeleton from '../ui/Skeleton';
import EmptyState from '../ui/EmptyState';
import ThemeSwitcher from '../shell/ThemeSwitcher';
import LanguageSwitcher from '../shell/LanguageSwitcher';
import WalletCard from '../wallet/WalletCard';
import FaucetCard from '../wallet/FaucetCard';
import PassportCard from '../passport/PassportCard';
import { useMe } from '../providers/MeProvider';
import { alertDialog, confirmDialog, copyText, haptic, openExternalLink } from '../lib/telegram';
import { docsLink } from '../lib/official';
import { resetTutorialPrefs } from '../tutorial/useTutorialPrefs';
import { personName } from '../lib/format';
import { getLanguage, t } from '../i18n';
import { termsRules } from '../lib/terms';

// Attribution required by CC BY 4.0 for Noto Animated Emoji (ui/AnimatedEmoji, public/emoji/)
const EMOJI_SOURCE = 'https://googlefonts.github.io/noto-emoji-animation/';
const EMOJI_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

function ExtLink({ href, children }) {
    return <a className='ui-link' href={href} onClick={(e) => { e.preventDefault(); openExternalLink(href); }}>{children}</a>;
}

function LinkRow({ href, icon: Icon, tone = 'neutral', title, sub, badge }) {
    return (
        <Link href={href} className='ui-list__row' onClick={() => haptic.select()}>
            <span className='ui-icon-tile' data-tone={tone}><Icon size={18} aria-hidden='true' /></span>
            <span className='ui-list__main'>
                <span className='ui-list__title'>{title}</span>
                {sub && <span className='ui-list__sub'>{sub}</span>}
            </span>
            {badge > 0 && <span className='count-badge mono'>{badge}</span>}
            <ChevronRight size={18} className='muted' aria-hidden='true' />
        </Link>
    );
}

export default function Profile() {
    const { me, loaded } = useMe();
    const [copied, setCopied] = useState(false);
    const [termsOpen, setTermsOpen] = useState(false);

    if (!me) {
        return (
            <div className='page'>
                <h1 className='page-title'>{t('profile.title')}</h1>
                {loaded ? <EmptyState title={t('profile.openInTelegram')} /> : (
                    <Card><div className='row' style={{ gap: 14 }}><Skeleton width={56} height={56} radius={28} /><Skeleton width='50%' height={18} /></div></Card>
                )}
            </div>
        );
    }

    const copyId = async () => {
        if (await copyText(me.telegram_id)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    const roles = [me.is_owner && t('profile.roleOwner'), me.is_arbiter && t('profile.roleArbiter'),
        me.is_dispatcher && t('profile.roleDispatcher'), me.is_deputy && t('profile.roleDeputy'), me.is_analyst && t('profile.roleAnalyst')].filter(Boolean);

    return (
        <div className='page'>
            <h1 className='page-title'>{t('profile.title')}</h1>

            <Card className='fx-rise'>
                <div className='profile-hero'>
                    <span className='fx-pop'><Avatar user={me} size={72} /></span>
                    <span className='profile-head__name'>{me.first_name || personName(me)}</span>
                    {me.username && <span className='muted'>@{me.username}</span>}
                    {roles.length > 0 && (
                        <div className='profile-hero__roles' aria-label={t('profile.roles')}>
                            {roles.map((r) => <span key={r} className='ui-pill ui-pill--sm' data-tone='amber'>{r}</span>)}
                        </div>
                    )}
                </div>
                <div className='profile-id'>
                    <span className='muted'>{t('profile.telegramId')}</span>
                    <button type='button' className='profile-id__btn' onClick={copyId} aria-label={t('common.copy')}>
                        <span className='mono'>{me.telegram_id}</span>
                        {copied ? <Check size={15} aria-hidden='true' /> : <Copy size={15} aria-hidden='true' />}
                    </button>
                    <HelpTip title={t('profile.telegramId')}><p>{t('profile.idHint')}</p></HelpTip>
                </div>
            </Card>

            <div className='fx-rise' style={{ '--i': 1 }}><WalletCard /></div>
            <div className='fx-rise' style={{ '--i': 2 }}><PassportCard /></div>
            <FaucetCard />

            <div className='fx-rise' style={{ '--i': 3 }}><ThemeSwitcher /></div>
            <div className='fx-rise' style={{ '--i': 4 }}><LanguageSwitcher /></div>

            {roles.length > 0 && (
                <section className='stack' style={{ gap: 8 }}>
                    <span className='caps'>{t('profile.workspace')}</span>
                    <div className='ui-list'>
                        {me.is_arbiter && <LinkRow href='/arbiter' icon={Scale} tone='indigo' title={t('home.arbitration')}
                            sub={me.unassigned_disputes ? t('home.arbitrationFree', { n: me.unassigned_disputes }) : t('home.arbitrationClear')} />}
                        {me.is_dispatcher && <LinkRow href='/control' icon={ShieldAlert} tone={me.open_incidents ? 'red' : 'neutral'}
                            title={t('home.control')} badge={me.open_incidents}
                            sub={me.open_incidents ? t('home.controlOpen', { n: me.open_incidents }) : t('home.controlClear')} />}
                        {me.is_analyst && <LinkRow href='/analytics' icon={ChartColumn} tone='amber' title={t('analytics.title')}
                            sub={t('analytics.tileSub')} />}
                        {me.is_owner && <LinkRow href='/staff' icon={Users} title={t('home.staff')} sub={t('home.staffSub')} />}
                    </div>
                </section>
            )}

            <section className='stack' style={{ gap: 8 }}>
                <span className='caps'>{t('profile.about')}</span>
                <div className='ui-list'>
                    <button type='button' className='ui-list__row ui-list__row--btn' onClick={() => setTermsOpen(true)}>
                        <span className='ui-icon-tile' data-tone='neutral'><FileText size={18} aria-hidden='true' /></span>
                        <span className='ui-list__main'>
                            <span className='ui-list__title'>{t('profile.terms')}</span>
                            {me.terms_accepted && <span className='ui-list__sub mono'>{t('profile.termsAccepted', { v: me.terms_version })}</span>}
                        </span>
                        <ChevronRight size={18} className='muted' aria-hidden='true' />
                    </button>
                    {docsLink(getLanguage()) && (
                        // Documentation site - in the external browser (the "Users" section in the interface language)
                        <button type='button' className='ui-list__row ui-list__row--btn'
                            onClick={() => { haptic.select(); openExternalLink(docsLink(getLanguage())); }}>
                            <span className='ui-icon-tile' data-tone='blue'><LifeBuoy size={18} aria-hidden='true' /></span>
                            <span className='ui-list__main'>
                                <span className='ui-list__title'>{t('profile.help')}</span>
                                <span className='ui-list__sub'>{t('profile.helpSub')}</span>
                            </span>
                            <ArrowUpRight size={18} className='muted' aria-hidden='true' />
                        </button>
                    )}
                    <LinkRow href='/tutorial' icon={GraduationCap} tone='amber' title={t('tutorial.title')} sub={t('tutorial.profileSub')} />
                    <LinkRow href='/official' icon={BadgeCheck} title={t('profile.official')} sub={t('profile.officialSub')} />
                    {process.env.NEXT_PUBLIC_DEV === '1' && (
                        // Dev environment only: show the practice deal offer on the home screen again
                        <button type='button' className='ui-list__row ui-list__row--btn' onClick={async () => {
                            if (!(await confirmDialog(t('tutorial.devResetConfirm')))) return;
                            resetTutorialPrefs();
                            haptic.notify('success');
                            alertDialog(t('tutorial.devResetDone'));
                        }}>
                            <span className='ui-icon-tile' data-tone='neutral'><RotateCcw size={18} aria-hidden='true' /></span>
                            <span className='ui-list__main'>
                                <span className='ui-list__title'>{t('tutorial.devReset')}</span>
                                <span className='ui-list__sub'>{t('tutorial.devResetSub')}</span>
                            </span>
                        </button>
                    )}
                </div>
                <span className='ui-hint'>
                    {t('profile.emojiCredit')} <ExtLink href={EMOJI_SOURCE}>{t('profile.emojiSource')}</ExtLink>
                    {', '}<ExtLink href={EMOJI_LICENSE}>{t('profile.emojiLicense')}</ExtLink>
                </span>
            </section>

            <Sheet open={termsOpen} onClose={() => setTermsOpen(false)} title={t('profile.terms')}>
                <div className='stack text-2' style={{ gap: 10, fontSize: 14, lineHeight: '21px' }}>
                    <p>{t('onboarding.termsIntro')}</p>
                    {termsRules().map((r) => (
                        <p key={r.n}><b style={{ color: 'var(--text)' }}>{r.title}</b> {r.text}</p>
                    ))}
                </div>
            </Sheet>
        </div>
    );
}
