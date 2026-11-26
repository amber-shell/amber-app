'use client'
// Customer deposit (backend - amber-api/app/deposit.py).
//
// Main path: the wallet signs the transfer without sending it, AmberShell delivers it and pays the gas - the customer
// needs no TON.
//   1. the server builds the transfer (POST /deposit/request) - one transfer from the customer's USDT wallet to this deal's escrow;
//   2. the wallet signs it without sending (TON Connect signMessage, only W5 wallets with the SignMessage feature);
//   3. the server checks the signed transfer (POST /deposit/signed) and enqueues the delivery operation (relay_deposit).
//
// Fallback if the wallet does not support SignMessage: the customer sends the transfer (sendTransaction), and the gas
// is paid by their wallet. POST /deposit/topup answers ready (enough TON), need_gas (not enough - show how much is
// needed; TON for gas is disabled by default, SEC-04) or sending (if it is enabled on the server -
// AmberShell sends TON, repeat until ready).
//
// "Funded" is set in both cases by the watcher after reading the escrow - the sheet only reports "sent".
//
// A three-icon diagram (sign -> delivery -> money in the escrow) shows the payment progress; explanations - under "Details".
// The line "AmberShell never asks for secret words" is always visible (SEC-11).
import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, ChevronRight, CircleCheck, Fuel, Lock, PenLine, Send, ShieldCheck, Truck, Undo2, Wallet,
    Fingerprint, Network } from 'lucide-react';
import { UserRejectsError, useTonConnectUI } from '@tonconnect/ui-react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Memo from '../../ui/Memo';
import More from '../../ui/More';
import Spinner from '../../ui/Spinner';
import { InfoRow, InfoRows, SumHero } from '../../ui/InfoRows';
import { useWallet } from '../../wallet/WalletProvider';
import { shortAddress } from '../../wallet/WalletCard';
import { getTelegramInitData } from '../../utils/telegram';
import { haptic } from '../../lib/telegram';
import { hasT, t, tl } from '../../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const TOPUP_POLL_MS = 4000;          // how often to ask the server whether the TON for gas arrived
const TOPUP_TIMEOUT_MS = 3 * 60000;  // longer than that - something is wrong (the worker will notice and raise an incident)

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

// Wallet info for the server log (what it supports - mainly whether it has SignMessage)
function walletInfo(w) {
    if (!w?.device) return null;
    return { app_name: w.device.appName, app_version: w.device.appVersion, platform: w.device.platform,
        features: (w.device.features || []).slice(0, 20) };
}

function supportsSignMessage(w) {
    return (w?.device?.features || []).some((f) => typeof f === 'object' && f?.name === 'SignMessage');
}

async function post(path, body) {
    const r = await fetch(`${API_URL}${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body || {}) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'generic');
    return data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Deposit diagram. With delivery: sign -> AmberShell delivers -> money in the escrow. Own transfer: confirm -> the network
// delivers -> money in the escrow. The sheet cannot see "money in the escrow" (the watcher decides that) - after sending
// this step "waits" (breathes), and the deal status changes by itself.
const FLOW = [['sign', Fingerprint], ['deliver', Truck], ['safe', Lock]];
const FLOW_SELF = [['send', Send], ['network', Network], ['safe', Lock]];
// Which step of the diagram we are on (-1 - not started yet)
const STAGE = { preparing: 0, signing: 0, gas: 0, gasSending: 0, confirming: 0, needGas: 0, checking: 1, sent: 2, sentSelf: 2 };

function DepositFlow({ self, step }) {
    const flow = self ? FLOW_SELF : FLOW;
    const at = STAGE[step] ?? -1;
    return (
        <div className='steps-row deposit-flow' role='group' aria-label={t('deposit.flowLabel')}>
            {flow.map(([key, Icon], i) => {
                const state = i < at ? 'done' : i === at ? 'current' : 'next';
                const tone = state === 'done' ? 'green' : state === 'current' || at < 0 ? 'amber' : 'neutral';
                return (
                    <Fragment key={key}>
                        <div className='steps-row__item' data-state={state}>
                            <span className={`ui-icon-tile ${state === 'current' ? 'fx-breathe' : 'fx-pop'}`} data-tone={tone}
                                style={{ '--i': i }}>
                                {state === 'done' ? <CircleCheck size={22} aria-hidden='true' /> : <Icon size={22} aria-hidden='true' />}
                            </span>
                            <span className='steps-row__label'>{t(`deposit.flow.${key}`)}</span>
                        </div>
                        {i < flow.length - 1 && <ChevronRight size={16} className='steps-row__arrow' aria-hidden='true' />}
                    </Fragment>
                );
            })}
        </div>
    );
}

export default function DepositSheet({ deal, open, onClose }) {
    const [tonConnectUI] = useTonConnectUI();
    const wallet = useWallet();
    // idle | preparing | signing | checking | gas | gasSending | confirming | sent | sentSelf | reconnect | needGas
    const [step, setStep] = useState('idle');
    const [error, setError] = useState(null);
    const [selfSend, setSelfSend] = useState(false);   // wallet without SignMessage - fallback path
    const [gasNeed, setGasNeed] = useState(null);      // { need_ton, have_ton } - the wallet is short of TON
    const alive = useRef(false);

    useEffect(() => {
        alive.current = open;
        if (open) { setStep('idle'); setError(null); setSelfSend(false); setGasNeed(null); }
        return () => { alive.current = false; };
    }, [open]);

    const fail = (code) => {
        haptic.notify('error');
        setError(code);
        setStep('idle');
    };

    const info = () => walletInfo(tonConnectUI.wallet);
    // Payment can come from the currently connected wallet - the deal wallet or another own,
    // confirmed one (ton_proof). The escrow does not care where the USDT comes from; refunds go to the wallet recorded in the deal.
    const payer = () => (tonConnectUI.connected ? tonConnectUI.account?.address : undefined);
    const payerAddress = tonConnectUI.connected && tonConnectUI.account?.address;
    // Paying not from the deal wallet: another one is connected and confirmed (profile and deal addresses are in the same
    // "0Q..." format)
    const otherPayer = Boolean(payerAddress && wallet.address && deal.customer_wallet && wallet.address !== deal.customer_wallet);

    // Connect another own wallet (TON Connect + ton_proof confirmation) and try again
    const switchWallet = async () => {
        setError(null); setGasNeed(null); setSelfSend(false);
        await wallet.connect();
        setStep('idle');
    };

    // Check that the wallet has TON for gas (if TON for gas is enabled on the server - wait for it to arrive)
    const ensureGas = async () => {
        setStep('gas');
        const started = Date.now();
        for (;;) {
            const res = await post(`/api/deals/${deal.id}/deposit/topup`, { wallet: info(), payer: payer() });
            if (res.state === 'ready') { setGasNeed(null); return true; }
            if (res.state === 'need_gas') {
                haptic.notify('warning');
                setGasNeed({ need: res.need_ton, have: res.have_ton });
                setStep('needGas');
                return false;
            }
            setStep('gasSending');   // TON for gas is enabled on the server: AmberShell sends TON
            if (!alive.current) return false;
            if (Date.now() - started > TOPUP_TIMEOUT_MS) throw new Error('deposit_topup_timeout');
            await sleep(TOPUP_POLL_MS);
        }
    };

    // the customer sends the transfer themselves
    const sendSelf = async () => {
        if (!(await ensureGas())) return;
        setStep('preparing');
        const prepared = await post(`/api/deals/${deal.id}/deposit/request`, { wallet: info(), mode: 'send', payer: payer() });
        setStep('confirming');
        try {
            await tonConnectUI.sendTransaction(prepared.request);
        } catch (e) {
            if (e instanceof UserRejectsError) { setStep('idle'); return; }
            console.error('[deposit] sendTransaction', e);
            throw new Error('deposit_send_failed');
        }
        await post(`/api/deals/${deal.id}/deposit/sent`).catch(() => {});   // only an "in flight" mark
        haptic.notify('success');
        setStep('sentSelf');
    };

    const deposit = async () => {
        setError(null);
        if (!tonConnectUI.connected) { setStep('reconnect'); return; }
        setStep('preparing');
        let prepared;
        try {
            prepared = await post(`/api/deals/${deal.id}/deposit/request`, { wallet: info(), payer: payer() });
        } catch (e) {
            // A wallet is connected that is not confirmed as yours (neither the deal wallet nor the profile wallet) - confirm it
            if (e.message === 'deposit_wallet_not_verified') { setStep('reconnect'); return; }
            fail(e.message);
            return;
        }
        // The signing/sending wallet must be the one the server built the transfer from
        const account = tonConnectUI.account?.address?.toLowerCase();
        if (account !== (prepared.payer_wallet_raw || prepared.customer_wallet_raw).toLowerCase()) {
            setStep('reconnect');
            return;
        }
        if (!supportsSignMessage(tonConnectUI.wallet)) {
            setSelfSend(true);
            try { await sendSelf(); } catch (e) { fail(e.message); }
            return;
        }
        setStep('signing');
        let signed;
        try {
            signed = await tonConnectUI.signMessage(prepared.request);
        } catch (e) {
            if (e instanceof UserRejectsError) { setStep('idle'); return; }
            console.error('[deposit] signMessage', e);
            fail('deposit_sign_failed');
            return;
        }
        setStep('checking');
        try {
            await post(`/api/deals/${deal.id}/deposit/signed`, { internal_boc: signed.internalBoc, wallet: info(), payer: payer() });
            haptic.notify('success');
            setStep('sent');
        } catch (e) {
            fail(e.message);
        }
    };

    const busy = ['preparing', 'signing', 'checking', 'gas', 'gasSending', 'confirming'].includes(step);
    const done = step === 'sent' || step === 'sentSelf';
    const errorText = error && (hasT(`errors.${error}`) ? t(`errors.${error}`, { amount: deal.amount })
        : t('common.errorGeneric'));

    // The wallet pays the network fee itself (no SignMessage) - the "own transfer" diagram
    const selfMode = selfSend || (tonConnectUI.connected && !supportsSignMessage(tonConnectUI.wallet));
    const fromAddress = otherPayer ? wallet.address : deal.customer_wallet;

    let footer;
    if (step === 'reconnect') {
        footer = (
            <Button size='lg' block icon={Wallet} loading={wallet.status !== 'idle'} onClick={switchWallet}>
                {t('wallet.connect')}
            </Button>
        );
    } else if (done) {
        footer = <Button size='lg' block variant='secondary' onClick={onClose}>{t('common.close')}</Button>;
    } else {
        footer = (
            <Button size='lg' block icon={selfMode ? Send : PenLine} loading={busy} onClick={deposit}>
                {step === 'needGas' ? t('deposit.recheck')
                    : t(selfMode ? 'deposit.send' : 'deposit.sign', { amount: deal.amount })}
            </Button>
        );
    }

    return (
        <Sheet open={open} onClose={onClose} title={t('deposit.title')} footer={footer}>
            <SumHero label={t('deposit.youDeposit')} value={deal.amount} />
            <InfoRows>
                {(payerAddress || deal.customer_wallet) && (
                    <InfoRow icon={Wallet} label={t('deposit.fromWallet')}>
                        <span className='mono'>{shortAddress(fromAddress)}</span>
                    </InfoRow>
                )}
                {otherPayer && (
                    <InfoRow icon={Undo2} label={t('deal.f.refundTo')}>
                        <span className='mono'>{shortAddress(deal.customer_wallet)}</span>
                    </InfoRow>
                )}
                <InfoRow icon={Fuel} label={t('deposit.networkFee')} tone={selfMode ? undefined : 'green'}>
                    {t(selfMode ? 'deposit.networkFeeSelf' : 'deposit.networkFeeValue')}
                </InfoRow>
            </InfoRows>

            {step !== 'reconnect' && <DepositFlow self={selfMode} step={step} />}

            {step === 'reconnect' && <Memo title={t('deposit.reconnectTitle')} icon={Wallet}>
                <span>{t('deposit.reconnect', { address: shortAddress(deal.customer_wallet || '') })}</span>
            </Memo>}
            {step === 'needGas' && gasNeed && (
                <Memo title={t('deposit.needGasTitle')} icon={Fuel} tone='warning'
                    items={tl('deposit.needGas', { need: gasNeed.need, have: gasNeed.have, address: shortAddress(fromAddress || '') })}>
                    <More><p>{t('deposit.needGasMore')}</p></More>
                </Memo>
            )}
            {done && (
                <div className='deposit-done' role='status'>
                    <span className='ui-icon-tile fx-pop' data-tone='green'><ArrowDownToLine size={22} aria-hidden='true' /></span>
                    <div className='stack' style={{ gap: 2 }}>
                        <b>{t(step === 'sent' ? 'deposit.sentTitle' : 'deposit.sentSelfTitle')}</b>
                        <span className='muted'>{t(step === 'sent' ? 'deposit.sent' : 'deposit.sentSelf')}</span>
                    </div>
                </div>
            )}
            {busy && (
                <div className='deposit-busy' role='status'>
                    <Spinner size={16} />
                    <span>{t(`deposit.step.${step}`)}</span>
                </div>
            )}
            {errorText && <span className='ui-error' role='alert'>{errorText}</span>}

            {!done && (
                <div className='safety-line'>
                    <ShieldCheck size={16} aria-hidden='true' />
                    <span>{t('deposit.safety')}</span>
                </div>
            )}
            {!done && step !== 'reconnect' && step !== 'needGas' && (
                <More label={t('deposit.howTitle')}>
                    <ul className='ui-more__list'>
                        {tl(selfMode ? 'deposit.self' : 'deposit.how', { amount: deal.amount }).map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                </More>
            )}
            {!done && !busy && step !== 'reconnect' && (
                <Button variant='link' size='sm' icon={Wallet} loading={wallet.status !== 'idle'} onClick={switchWallet}>
                    {t('deposit.payFromOther')}
                </Button>
            )}
        </Sheet>
    );
}
