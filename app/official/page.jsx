'use client'
// SEC-11: the public page "Official links and deal check". Opens both in Telegram and in a regular browser
// (it can be sent to a person someone is trying to scam). The deal check is by number AND amount (the number alone
// would allow enumerating deals in order); the answer is only "awaiting deposit / funded / completed...".
import { useState } from 'react';
import { ArrowUpRight, BadgeCheck, Search, ShieldCheck } from 'lucide-react';
import Card from '../ui/Card';
import Field from '../ui/Field';
import Button from '../ui/Button';
import Memo from '../ui/Memo';
import { officialLinks } from '../lib/official';
import { openTelegramLink, openExternalLink, haptic } from '../lib/telegram';
import { hasT, t, tl } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const NUMBER_RE = /^AS-\d{4}-\d{1,9}$/i;
const TONE = { waiting_deposit: 'gold', funded: 'green', completed: 'green', refunded: 'neutral', cancelled: 'neutral' };

function OutLink({ href, children, telegram }) {
    return (
        <a className='ui-link' href={href} target='_blank' rel='noreferrer'
            onClick={(e) => { e.preventDefault(); (telegram ? openTelegramLink : openExternalLink)(href); }}>
            {children}<ArrowUpRight size={13} aria-hidden='true' />
        </a>
    );
}

export default function Official() {
    const [number, setNumber] = useState('');
    const [amount, setAmount] = useState('');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState(null);   // { found, status_group, number } | { error }

    const numberOk = NUMBER_RE.test(number.trim());
    const amountOk = /^\d+([.,]\d{1,6})?$/.test(amount.trim());

    const check = async () => {
        setBusy(true);
        setResult(null);
        try {
            const q = new URLSearchParams({ number: number.trim().toUpperCase(), amount: amount.trim().replace(',', '.') });
            const r = await fetch(`${API_URL}/api/public/deal-check?${q}`, { headers: { 'ngrok-skip-browser-warning': 'true' } });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
            haptic.notify(data.found ? 'success' : 'warning');
            setResult(data);
        } catch (e) {
            setResult({ error: hasT(`errors.${e.message}`) ? t(`errors.${e.message}`) : t('common.errorGeneric') });
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className='page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('official.title')}</h1>
                <span className='muted' style={{ fontSize: 14 }}>{t('official.subtitle')}</span>
            </div>

            <Card>
                <div className='stack' style={{ gap: 12 }}>
                    <span className='caps'>{t('official.linksTitle')}</span>
                    <div className='kv'>
                        <div className='kv__row'>
                            <span className='kv__k'>{t('official.bot')}</span>
                            <span className='kv__v'><OutLink href={officialLinks.botUrl} telegram>{officialLinks.bot}</OutLink></span>
                        </div>
                        <div className='kv__row'>
                            <span className='kv__k'>{t('official.app')}</span>
                            <span className='kv__v'><OutLink href={officialLinks.miniApp} telegram>{officialLinks.miniApp.replace('https://', '')}</OutLink></span>
                        </div>
                        {officialLinks.lifeline && (
                            <div className='kv__row'>
                                <span className='kv__k'>{t('official.lifeline')}</span>
                                <span className='kv__v'><OutLink href={officialLinks.lifeline}>{officialLinks.lifeline.replace('https://', '')}</OutLink></span>
                            </div>
                        )}
                        {officialLinks.channel && (
                            <div className='kv__row'>
                                <span className='kv__k'>{t('official.channel')}</span>
                                <span className='kv__v'><OutLink href={officialLinks.channel} telegram>{officialLinks.channel.replace('https://', '')}</OutLink></span>
                            </div>
                        )}
                    </div>
                    <span className='ui-hint'>{t('official.lookalike', { bot: officialLinks.bot })}</span>
                </div>
            </Card>

            <Memo title={t('official.rulesTitle')} items={tl('official.rules', { bot: officialLinks.bot })} />

            <Card>
                <div className='stack' style={{ gap: 12 }}>
                    <span className='caps'>{t('official.checkTitle')}</span>
                    <span className='ui-hint'>{t('official.checkHint')}</span>
                    <Field label={t('official.number')} className='ui-input mono' placeholder='AS-2026-000123' value={number}
                        autoCapitalize='characters' onChange={(e) => setNumber(e.target.value.replace(/\s/g, ''))}
                        error={number && !numberOk ? t('official.numberError') : null} />
                    <Field label={t('official.amount')} className='ui-input mono' inputMode='decimal' placeholder='900' value={amount}
                        onChange={(e) => setAmount(e.target.value.replace(/\s/g, ''))} />
                    <Button block icon={Search} disabled={!numberOk || !amountOk} loading={busy} onClick={check}>
                        {t('official.check')}
                    </Button>
                    {result?.error && <span className='ui-error'>{result.error}</span>}
                    {result && !result.error && (result.found ? (
                        <div className='stack' style={{ gap: 6 }}>
                            <span className='row' style={{ gap: 8 }}>
                                <BadgeCheck size={18} aria-hidden='true' />
                                <b>{t('official.found', { number: result.number })}</b>
                            </span>
                            <span className='ui-pill' data-tone={TONE[result.status_group] || 'neutral'} style={{ alignSelf: 'flex-start' }}>
                                {t(`official.group.${result.status_group}`)}
                            </span>
                            <span className='ui-hint'>{t(`official.groupHint.${result.status_group}`)}</span>
                        </div>
                    ) : (
                        <Memo tone='warning' title={t('official.notFound')}>{t('official.notFoundText', { bot: officialLinks.bot })}</Memo>
                    ))}
                </div>
            </Card>

            <span className='ui-hint row' style={{ gap: 6 }}><ShieldCheck size={14} aria-hidden='true' />{t('official.footer')}</span>
        </div>
    );
}
