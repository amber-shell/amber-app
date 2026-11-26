'use client'
// "Get tUSDT" - dev environment on testnet only: test money for deals to the bound wallet,
// once a day. On other environments the server answers 404 - then there is no card at all.
// The worker sends it (faucet operation), so after the tap we wait: poll the server until the transfer completes.
import { useCallback, useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import Card from '../ui/Card';
import SectionHead from '../ui/SectionHead';
import Button from '../ui/Button';
import Spinner from '../ui/Spinner';
import { useWallet } from './WalletProvider';
import { getTelegramInitData } from '../utils/telegram';
import { haptic } from '../lib/telegram';
import { formatDateShort } from '../lib/format';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const POLL_MS = 5000;

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

export default function FaucetCard() {
    const { address } = useWallet();
    const [state, setState] = useState(null);     // null - no card (not dev or not loaded yet)
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        if (!getTelegramInitData()) return;
        try {
            const r = await fetch(`${API_URL}/api/dev/faucet`, { headers: headers() });
            setState(r.ok ? await r.json() : null);
        } catch { /* network - keep as it was */ }
    }, []);
    useEffect(() => { load(); }, [load, address]);

    // The transfer is in progress - poll until it completes
    useEffect(() => {
        if (!state?.pending) return undefined;
        const id = setInterval(load, POLL_MS);
        return () => clearInterval(id);
    }, [state?.pending, load]);

    if (!state) return null;

    const request = async () => {
        setBusy(true);
        setError(null);
        try {
            const r = await fetch(`${API_URL}/api/dev/faucet`, { method: 'POST', headers: headers() });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'generic');
            haptic.notify('success');
            setState(data);
        } catch (e) {
            haptic.notify('error');
            setError(e.message);
            load();
        } finally {
            setBusy(false);
        }
    };

    const errorText = error && (hasT(`faucet.errors.${error}`) ? t(`faucet.errors.${error}`) : t('common.errorGeneric'));

    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={FlaskConical} tone='gold' title={t('faucet.title')}
                    aside={<span className='ui-pill ui-pill--sm' data-tone='gold'>{t('faucet.dev')}</span>} />
                <span className='ui-hint'>{t('faucet.text', { amount: state.amount })}</span>
                {state.pending ? (
                    <div className='row' style={{ gap: 10 }} role='status'>
                        <Spinner size={16} />
                        <span className='ui-hint'>{t('faucet.sending')}</span>
                    </div>
                ) : state.available_at ? (
                    <span className='ui-hint'>{t('faucet.next', { date: formatDateShort(state.available_at) })}</span>
                ) : (
                    <Button block icon={FlaskConical} loading={busy} disabled={!state.wallet} onClick={request}>
                        {t('faucet.get', { amount: state.amount })}
                    </Button>
                )}
                {!state.wallet && <span className='ui-hint'>{t('faucet.needWallet')}</span>}
                {errorText && <span className='ui-error' role='alert'>{errorText}</span>}
            </div>
        </Card>
    );
}
