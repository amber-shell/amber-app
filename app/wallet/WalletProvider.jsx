'use client'
// User wallet: TON Connect + binding on the server only with ton_proof.
//
// How it connects:
//   1. the server issues a one-time payload (POST /api/wallet/challenge);
//   2. the payload is passed to TON Connect (setConnectRequestParameters), the user picks a wallet and confirms;
//   3. the wallet signs the payload with its key - the answer arrives in onStatusChange (connectItems.tonProof);
//   4. the signature goes to the server (POST /api/wallet/proof), the server verifies it and binds the address.
// A "restored" connection (the wallet was connected before) carries no signature - it is not used for binding;
// the bound address is stored on the server (GET /api/wallet), which is the source of truth.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { THEME, TonConnectUIProvider, useTonConnectUI } from '@tonconnect/ui-react';
import { getTelegramInitData } from '../utils/telegram';
import { useTheme } from '../providers/ThemeProvider';
import { useLanguage } from '../providers/LanguageProvider';
import { haptic } from '../lib/telegram';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
// This environment's Mini App link: after confirming in the wallet, Telegram returns the user back to the app
const MINI_APP_LINK = process.env.NEXT_PUBLIC_MINI_APP_LINK;

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

const WalletContext = createContext({
    address: null, boundAt: null, network: null, status: 'idle', error: null, loaded: false,
    connect: async () => {}, unbind: async () => {}, reload: async () => {},
});

// TON Connect wrapper: the manifest comes from the environment's own URL, TON Connect analytics is off.
// enableAndroidBackHandler: false - otherwise on Android the modal adds its own browser history entry and breaks our
// system "Back" (closing the modal is handled by shell/useTelegramBackButton.js).
export function TonConnectRoot({ children }) {
    const manifestUrl = typeof window !== 'undefined' ? `${window.location.origin}/tonconnect-manifest.json` : '';
    return (
        <TonConnectUIProvider
            manifestUrl={manifestUrl}
            analytics={{ mode: 'off' }}
            enableAndroidBackHandler={false}
            actionsConfiguration={MINI_APP_LINK ? { twaReturnUrl: MINI_APP_LINK } : undefined}>
            {children}
        </TonConnectUIProvider>
    );
}

export function WalletProvider({ children }) {
    const [tonConnectUI, setOptions] = useTonConnectUI();
    const { theme } = useTheme();
    const { lang } = useLanguage();
    const [state, setState] = useState({ address: null, boundAt: null, network: null, loaded: false });
    const [status, setStatus] = useState('idle');   // idle | waiting (wallet open) | verifying (server check)
    const [error, setError] = useState(null);       // error code (wallet.errors.<code>)
    const pending = useRef(false);                  // we started the connection - waiting for the signature

    // TON Connect modal styling - matches the app
    useEffect(() => {
        setOptions({ language: lang === 'ru' ? 'ru' : 'en', uiPreferences: { theme: theme === 'light' ? THEME.LIGHT : THEME.DARK } });
    }, [lang, theme, setOptions]);

    const reload = useCallback(async () => {
        if (!getTelegramInitData()) { setState((s) => ({ ...s, loaded: true })); return; }
        try {
            const r = await fetch(`${API_URL}/api/wallet`, { headers: headers() });
            const data = r.ok ? await r.json() : {};
            setState({ address: data.address || null, boundAt: data.bound_at || null, network: data.network || null, loaded: true });
        } catch {
            setState((s) => ({ ...s, loaded: true }));
        }
    }, []);
    useEffect(() => { reload(); }, [reload]);

    // Wallet answer: signature of the one-time payload -> server check
    useEffect(() => tonConnectUI.onStatusChange(async (wallet) => {
        if (!wallet || !pending.current) return;
        pending.current = false;
        const reply = wallet.connectItems?.tonProof;
        if (!reply || !('proof' in reply)) {
            setStatus('idle');
            setError('no_proof');
            haptic.notify('error');
            await tonConnectUI.disconnect().catch(() => {});
            return;
        }
        setStatus('verifying');
        try {
            const r = await fetch(`${API_URL}/api/wallet/proof`, {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify({
                    address: wallet.account.address,
                    network: wallet.account.chain,
                    public_key: wallet.account.publicKey || null,
                    proof: { ...reply.proof, state_init: wallet.account.walletStateInit },
                }),
            });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                const code = data.detail === 'wallet_aml_rejected' ? 'aml_rejected'
                    : typeof data.detail === 'string' && data.detail.startsWith('wallet_proof_')
                        ? data.detail.slice('wallet_proof_'.length) : 'generic';
                throw new Error(code);
            }
            haptic.notify('success');
            setError(null);
            await reload();
        } catch (e) {
            haptic.notify('error');
            setError(e.message || 'generic');
            await tonConnectUI.disconnect().catch(() => {});
        } finally {
            setStatus('idle');
        }
    }), [tonConnectUI, reload]);

    // The TON Connect modal was closed without choosing a wallet - stop waiting. Closing with 'wallet-selected' means the
    // user went to confirm in the wallet: keep waiting for the signature.
    useEffect(() => tonConnectUI.onModalStateChange((modal) => {
        if (modal?.status === 'closed' && modal.closeReason === 'action-cancelled' && pending.current) {
            pending.current = false;
            setStatus('idle');
        }
    }), [tonConnectUI]);

    const connect = useCallback(async () => {
        setError(null);
        try {
            // A fresh signature is required: the old TON Connect connection is dropped first
            if (tonConnectUI.connected) await tonConnectUI.disconnect();
            tonConnectUI.setConnectRequestParameters({ state: 'loading' });
            const r = await fetch(`${API_URL}/api/wallet/challenge`, { method: 'POST', headers: headers() });
            if (!r.ok) throw new Error('generic');
            const { payload } = await r.json();
            tonConnectUI.setConnectRequestParameters({ state: 'ready', value: { tonProof: payload } });
            pending.current = true;
            setStatus('waiting');
            await tonConnectUI.openModal();
        } catch {
            pending.current = false;
            setStatus('idle');
            setError('generic');
        }
    }, [tonConnectUI]);

    const unbind = useCallback(async () => {
        await fetch(`${API_URL}/api/wallet`, { method: 'DELETE', headers: headers() }).catch(() => {});
        if (tonConnectUI.connected) await tonConnectUI.disconnect().catch(() => {});
        await reload();
    }, [tonConnectUI, reload]);

    return (
        <WalletContext.Provider value={{ ...state, status, error, connect, unbind, reload }}>
            {children}
        </WalletContext.Provider>
    );
}

export function useWallet() {
    return useContext(WalletContext);
}
