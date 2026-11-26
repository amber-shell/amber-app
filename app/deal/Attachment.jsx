'use client'
// Spec as a file: the PDF attached to the terms. Telegram stores the file; the button asks the bot to send it
// to the private chat (the frontend never gets the direct file link - it contains the bot token). The fingerprint
// (SHA-256) is part of the terms: any party can use it to check that their copy is that exact file.
import { useState } from 'react';
import { Check, FileText, Send } from 'lucide-react';
import Button from '../ui/Button';
import { getTelegramInitData } from '../utils/telegram';
import { haptic } from '../lib/telegram';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export function formatSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024 * 1024) return t('file.kb', { n: Math.max(1, Math.round(bytes / 1024)) });
    return t('file.mb', { n: (bytes / (1024 * 1024)).toFixed(1) });
}

// file / sendUrl - another deal file (the client's PDF for a service order) and its delivery URL
export default function Attachment({ deal, compact = false, file, sendUrl }) {
    const a = file !== undefined ? file : deal.attachment;
    const [state, setState] = useState('idle');   // idle | sending | sent
    const [error, setError] = useState(null);
    if (!a) return null;

    const send = async () => {
        setState('sending');
        setError(null);
        try {
            // deal.attachment_send_url - the service card has its own URL (/api/services/<code>/attachment/send)
            const r = await fetch(`${API_URL}${sendUrl || deal.attachment_send_url || `/api/deals/${deal.id}/attachment/send`}`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'generic');
            haptic.notify('success');
            setState('sent');
        } catch (e) {
            haptic.notify('error');
            setError(e.message);
            setState('idle');
        }
    };

    const errorText = error && (hasT(`errors.${error}`) ? t(`errors.${error}`) : t('common.errorGeneric'));
    return (
        <div className='stack' style={{ gap: 8 }}>
            <div className='row' style={{ gap: 10, alignItems: 'center' }}>
                <span className='ui-icon-tile' data-tone='blue'><FileText size={18} aria-hidden='true' /></span>
                <span className='stack' style={{ gap: 2, minWidth: 0 }}>
                    <span style={{ fontWeight: 600, wordBreak: 'break-all' }}>{a.name}</span>
                    <span className='ui-hint'>{formatSize(a.size)} · PDF</span>
                </span>
            </div>
            <Button variant='secondary' block icon={state === 'sent' ? Check : Send} loading={state === 'sending'} onClick={send}>
                {state === 'sent' ? t('file.sent') : t('file.getInChat')}
            </Button>
            {!compact && (
                <span className='ui-hint' style={{ wordBreak: 'break-all' }}>
                    {t('file.fingerprint')} <span className='mono'>{a.sha256}</span>
                </span>
            )}
            {errorText && <span className='ui-error' role='alert'>{errorText}</span>}
        </div>
    );
}
