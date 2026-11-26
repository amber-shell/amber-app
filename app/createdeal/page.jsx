'use client'
// "New deal" - one place for all ways to start a deal. The question: who writes the terms?
//   - "I write the terms" -> /createdeal/new (form: I am the customer or I am the executor - "invoice");
//   - "The other party writes the terms" -> /createdeal/invite (personal link -> addressed deal);
//   - "Service by link" -> /createdeal/service (one link in a channel - each client gets their own deal).
// Separate pages, not a URL parameter: the Telegram system "Back" counts screens by path (shell/navStack.js).
// The card has a title and one line; examples and "the card = the contract" - behind "?".
import Link from 'next/link';
import { ChevronRight, PenLine, Send, Store } from 'lucide-react';
import HelpTip from '../ui/HelpTip';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

function Choice({ href, icon: Icon, tone, title, text, i }) {
    return (
        <Link href={href} className='choice-card fx-rise' style={{ '--i': i }} onClick={() => haptic.select()}>
            <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i }}><Icon size={20} aria-hidden='true' /></span>
            <span className='choice-card__body'>
                <span className='choice-card__title'>{title}</span>
                <span className='choice-card__text'>{text}</span>
            </span>
            <ChevronRight size={18} className='choice-card__chevron' aria-hidden='true' />
        </Link>
    );
}

export default function NewDealChoice() {
    return (
        <div className='page create-page'>
            <div className='row-between' style={{ alignItems: 'flex-start' }}>
                <div className='stack' style={{ gap: 4 }}>
                    <h1 className='page-title'>{t('create.title')}</h1>
                    <span className='muted' style={{ fontSize: 15, lineHeight: '22px' }}>{t('create.choose.question')}</span>
                </div>
                <HelpTip title={t('create.choose.helpTitle')}>
                    <p><b>{t('create.choose.selfTitle')}.</b> {t('create.choose.selfExample')}</p>
                    <p><b>{t('create.choose.otherTitle')}.</b> {t('create.choose.otherExample')}</p>
                    <p><b>{t('create.choose.serviceTitle')}.</b> {t('create.choose.serviceExample')}</p>
                    <p>{t('create.choose.note')}</p>
                </HelpTip>
            </div>
            <div className='stack' style={{ gap: 12 }}>
                <Choice i={1} href='/createdeal/new' icon={PenLine} tone='amber'
                    title={t('create.choose.selfTitle')} text={t('create.choose.selfText')} />
                <Choice i={2} href='/createdeal/invite' icon={Send} tone='blue'
                    title={t('create.choose.otherTitle')} text={t('create.choose.otherText')} />
                <Choice i={3} href='/createdeal/service' icon={Store} tone='green'
                    title={t('create.choose.serviceTitle')} text={t('create.choose.serviceText')} />
            </div>
        </div>
    );
}
