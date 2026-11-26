'use client'
// Create form: "Spec file (PDF)". The file is uploaded right after selection (POST /api/files): the server
// checks the format and size, computes the fingerprint and hands the file to Telegram for storage. Only the upload id
// (attachment_id) goes into the deal, while the file name, size and fingerprint become part of the terms.
import { useRef, useState } from 'react';
import { FileText, Paperclip, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { getTelegramInitData } from '../utils/telegram';
import { haptic } from '../lib/telegram';
import { formatSize } from './Attachment';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function AttachmentPicker({ value, onChange, maxMb = 20 }) {
    const input = useRef(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const pick = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';   // the same file can be selected again
        if (!file) return;
        setError(null);
        if (file.size > maxMb * 1024 * 1024) { setError('file_too_large'); return; }
        if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            setError('file_not_pdf');
            return;
        }
        setBusy(true);
        try {
            const body = new FormData();
            body.append('file', file, file.name);
            const r = await fetch(`${API_URL}/api/files`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
                body,
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'generic');
            haptic.notify('success');
            onChange(data);
        } catch (err) {
            haptic.notify('error');
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const errorText = error && (hasT(`errors.${error}`) ? t(`errors.${error}`, { mb: maxMb }) : t('common.errorGeneric'));
    return (
        <div className='stack' style={{ gap: 10 }}>
            <input ref={input} type='file' accept='application/pdf,.pdf' hidden onChange={pick} />
            {value ? (
                <div className='row' style={{ gap: 10, alignItems: 'center' }}>
                    <span className='ui-icon-tile' data-tone='blue'><FileText size={18} aria-hidden='true' /></span>
                    <span className='stack' style={{ gap: 2, minWidth: 0, flex: 1 }}>
                        <span style={{ fontWeight: 600, wordBreak: 'break-all' }}>{value.name}</span>
                        <span className='ui-hint'>{formatSize(value.size)} · PDF</span>
                    </span>
                    <button type='button' className='ui-icon-btn' aria-label={t('file.remove')} onClick={() => onChange(null)}>
                        <Trash2 size={18} aria-hidden='true' />
                    </button>
                </div>
            ) : busy ? (
                <div className='row' style={{ gap: 10 }} role='status'>
                    <Spinner size={16} />
                    <span className='ui-hint'>{t('file.uploading')}</span>
                </div>
            ) : (
                <Button variant='secondary' block icon={Paperclip} onClick={() => input.current?.click()}>
                    {t('file.attach', { mb: maxMb })}
                </Button>
            )}
            {errorText && <span className='ui-error' role='alert'>{errorText}</span>}
        </div>
    );
}
