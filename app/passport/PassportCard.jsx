'use client'
// GROW-05 "Deal passport" - a card in Profile. The passport is HIDDEN by default:
// the switch enables the public page and the line in deal cards.
// The owner always sees their facts - as a preview of what others will see. The link is issued on first enable and
// never changes: hide and show again - the old link (already in a portfolio) works again.
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, IdCard, Send } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Switch from '../ui/Switch';
import Skeleton from '../ui/Skeleton';
import SectionHead from '../ui/SectionHead';
import HelpTip from '../ui/HelpTip';
import PassportFacts from './PassportFacts';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, copyText, haptic, openTelegramLink } from '../lib/telegram';
import { t, tl } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

export default function PassportCard() {
    const [data, setData] = useState(null);   // { public, code, link, facts }
    const [failed, setFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);

    const load = useCallback(async () => {
        if (!getTelegramInitData()) return;
        try {
            const r = await fetch(`${API_URL}/api/me/passport`, { headers: headers() });
            if (!r.ok) throw new Error();
            setData(await r.json());
        } catch {
            setFailed(true);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    if (failed && !data) return null;

    const toggle = async (next) => {
        setBusy(true);
        try {
            const r = await fetch(`${API_URL}/api/me/passport`, { method: 'POST', headers: headers(), body: JSON.stringify({ public: next }) });
            if (!r.ok) throw new Error();
            setData(await r.json());
            haptic.notify('success');
        } catch {
            haptic.notify('error');
            alertDialog(t('common.errorGeneric'));
        } finally {
            setBusy(false);
        }
    };

    const webLink = data?.code && typeof window !== 'undefined' ? `${window.location.origin}/passport/${data.code}` : null;
    const share = () => openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(data.link)}&text=${encodeURIComponent(t('passport.shareText'))}`);
    const copy = async () => {
        if (await copyText(webLink)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };

    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={IdCard} tone='green' title={t('passport.title')} aside={(
                    <HelpTip title={t('passport.title')}>
                        <ul className='prohibited-list'>{tl('passport.help').map((x, i) => <li key={i}>{x}</li>)}</ul>
                    </HelpTip>
                )} />
                {!data ? <Skeleton height={120} radius={14} /> : (
                    <>
                        <Switch checked={data.public} busy={busy} onChange={toggle} label={t('passport.show')}
                            hint={data.public ? t('passport.shownHint') : t('passport.hiddenHint')} />
                        <PassportFacts facts={data.facts} />
                        {data.public && data.link && (
                            <>
                                <Button block icon={Send} onClick={share}>{t('passport.share')}</Button>
                                <div className='action-bar__row has-more' style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
                                    <Button variant='secondary' block icon={copied ? Check : Copy} onClick={copy}>
                                        {copied ? t('deal.a.linkCopied') : t('passport.copyWeb')}
                                    </Button>
                                    <Button variant='secondary' block icon={ExternalLink} href={`/passport/${data.code}`}>
                                        {t('passport.open')}
                                    </Button>
                                </div>
                                <span className='ui-hint'>{t('passport.linkHint')}</span>
                            </>
                        )}
                    </>
                )}
            </div>
        </Card>
    );
}
