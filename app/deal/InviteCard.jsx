'use client'
// Personal invite link (addressed deal). Lives on the "New deal ->
// The other party writes the terms" screen (/createdeal/invite). Whoever opens it and creates a deal
// creates it with me - I am immediately recorded as the other party, and my consent to the terms immediately gives "Accepted".
// The link can be changed (if it was forwarded to the wrong people) - the old one stops working.
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Link2, RefreshCw, Send } from 'lucide-react';
import Card from '../ui/Card';
import SectionHead from '../ui/SectionHead';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';
import { getTelegramInitData } from '../utils/telegram';
import { confirmDialog, copyText, haptic, openTelegramLink } from '../lib/telegram';
import { t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

export default function InviteCard() {
    const [link, setLink] = useState(null);
    const [failed, setFailed] = useState(false);
    const [copied, setCopied] = useState(false);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async (reset = false) => {
        if (!getTelegramInitData()) return;
        try {
            const r = await fetch(`${API_URL}/api/me/invite${reset ? '/reset' : ''}`,
                { method: reset ? 'POST' : 'GET', headers: headers() });
            if (!r.ok) throw new Error();
            setLink((await r.json()).link);
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    if (failed && !link) return null;

    const share = () => openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('invite.shareText'))}`);
    const copy = async () => {
        if (await copyText(link)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    const reset = async () => {
        if (!(await confirmDialog(t('invite.resetConfirm')))) return;
        setBusy(true);
        await load(true);
        setBusy(false);
        haptic.notify('success');
    };

    return (
        <Card className='fx-rise'>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={Link2} tone='blue' title={t('invite.title')} />
                <span className='ui-hint'>{t('invite.text')}</span>
                {!link ? <Skeleton height={44} radius={14} /> : (
                    <>
                        <Button block icon={Send} onClick={share}>{t('invite.share')}</Button>
                        <div className='action-bar__row has-more' style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
                            <Button variant='secondary' block icon={copied ? Check : Copy} onClick={copy}>
                                {copied ? t('deal.a.linkCopied') : t('deal.a.copyLink')}
                            </Button>
                            <Button variant='secondary' block icon={RefreshCw} loading={busy} onClick={reset}>{t('invite.reset')}</Button>
                        </div>
                        <span className='ui-hint'>{t('invite.resetHint')}</span>
                    </>
                )}
            </div>
        </Card>
    );
}
