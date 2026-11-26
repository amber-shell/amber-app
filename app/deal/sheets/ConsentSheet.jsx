'use client'
// Explicit consent to the terms: the invitee's response (request) and its confirmation by the deal creator (accept).
// GROW-01: created by the customer - the executor responds; created by the executor ("invoice") - the customer responds.
// The backend requires the fingerprint of the terms the person saw (terms_hash): if they changed - 409 terms_mismatch.
// Service by link: the same sheet for "Order" (deal.is_service_card - a service card, not a deal).
// Consent is impossible without a confirmed wallet - first the "Connect a wallet" step right here
// (executor - the payout address, customer - the deposit and refund address; on "Accept" both addresses go into the escrow).
// The amount large, rows with icons, warnings - one line + "Details"; the terms fingerprint - short
// (in full - under "Details"). The consent checkbox text is legally significant - do not shorten it.
import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Coins, FileText, Fingerprint, ShieldAlert, UserRound, Wallet } from 'lucide-react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Memo from '../../ui/Memo';
import More from '../../ui/More';
import Spinner from '../../ui/Spinner';
import { InfoRow, InfoRows, SumHero } from '../../ui/InfoRows';
import { useWallet } from '../../wallet/WalletProvider';
import Attachment from '../Attachment';
import { chainOn } from '../flow';
import { shortAddress } from '../../wallet/WalletCard';
import { haptic } from '../../lib/telegram';
import { getTelegramInitData } from '../../utils/telegram';
import { personName } from '../../lib/format';
import { hasT, t, tl } from '../../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const shortHash = (h) => (h && h.length > 20 ? `${h.slice(0, 8)}…${h.slice(-8)}` : h || '');

// For the customer before "Accept" - how much USDT and TON is on the wallet that will go into the escrow as the refund
// address. Not enough - top up or switch the wallet now (the refund address cannot be changed later; the deposit,
// however, can also be made from another confirmed wallet - see the deposit sheet).
function useWalletBalance(enabled, address) {
    const [balance, setBalance] = useState(null);
    useEffect(() => {
        if (!enabled || !address) { setBalance(null); return undefined; }
        let alive = true;
        fetch(`${API_URL}/api/wallet/balance`, {
            headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
        }).then((r) => r.json()).then((d) => { if (alive) setBalance(d?.available ? d : null); }).catch(() => {});
        return () => { alive = false; };
    }, [enabled, address]);
    return balance;
}

// children / blocked - for "Order" of a service: the order description and materials fields (held by the service card)
// demo - the practice deal (UX-05): no wallet needed or shown, the balance is not requested.
export default function ConsentSheet({ deal, action: actionProp, open, onClose, doAction, acting, children, blocked = false, demo = false }) {
    const lastAction = useRef(actionProp);   // remembered so the title does not change during the closing animation
    if (actionProp) lastAction.current = actionProp;
    const action = actionProp || lastAction.current;
    const [agreed, setAgreed] = useState(false);
    const realWallet = useWallet();
    const wallet = demo ? { loaded: true, address: null, status: 'idle', error: null } : realWallet;
    useEffect(() => { if (open) setAgreed(false); }, [open]);
    const isRequest = action === 'request';
    const x = deal.created_by === 'executor';
    const meCustomer = isRequest === x;            // responding to an "invoice" or confirming the executor on my own deal
    // The balance is shown to the customer when their wallet is about to go into the escrow: "Accept" or a response to an
    // "invoice"/addressed deal
    const balance = useWalletBalance(open && meCustomer && chainOn(deal), wallet.address);
    const short = balance && Number(balance.usdt) < Number(deal.amount);
    const needWallet = !demo && wallet.loaded && !wallet.address;
    const inviteeWithoutWallet = !isRequest && deal.invitee_has_wallet === false;
    const invitee = x ? deal.customer : deal.executor;

    const send = async () => {
        if (await doAction(action, { terms_hash: deal.terms_hash })) onClose();
    };

    const walletError = wallet.error && (hasT(`wallet.errors.${wallet.error}`)
        ? t(`wallet.errors.${wallet.error}`, { network: wallet.network === '-239' ? 'mainnet' : 'testnet' })
        : t('wallet.errors.generic'));

    return (
        <Sheet open={open} onClose={onClose}
            title={deal.is_service_card ? t('service.orderTitle')
                : isRequest ? (deal.addressed ? t('deal.a.acceptTerms') : t('deal.f.consentRequestTitle'))
                : x ? t('deal.f.consentAcceptTitleX') : t('deal.f.consentAcceptTitle')}
            footer={needWallet ? (
                <Button size='lg' block icon={Wallet} loading={wallet.status !== 'idle'} onClick={wallet.connect}>
                    {t('wallet.connect')}
                </Button>
            ) : (
                <Button size='lg' block disabled={!agreed || inviteeWithoutWallet || blocked} loading={acting === action} onClick={send}>
                    {deal.is_service_card ? t('service.orderConfirm')
                        : isRequest ? (deal.addressed ? t('deal.a.acceptTerms') : t('deal.a.respond'))
                        : x ? t('deal.a.acceptCustomer') : t('deal.a.acceptExecutor')}
                </Button>
            )}>
            <SumHero label={isRequest && x ? t('deal.youPay') : meCustomer ? t('deal.executorReceives') : t('deal.youReceive')}
                value={isRequest && x ? deal.amount : deal.payout_amount} />
            <InfoRows>
                {deal.work_days && (
                    <InfoRow icon={CalendarClock} label={t('deal.moneyTerm')}>{t('deal.moneyTermValue', { days: deal.work_days })}</InfoRow>
                )}
                {!isRequest && invitee && (
                    <InfoRow icon={UserRound} label={x ? t('deal.customer') : t('deal.executor')}>{personName(invitee)}</InfoRow>
                )}
                {wallet.address && (
                    <InfoRow icon={Wallet} label={meCustomer ? t('deal.f.refundTo') : t('deal.f.payoutTo')}>
                        <span className='mono'>{shortAddress(wallet.address)}</span>
                    </InfoRow>
                )}
                {balance && (
                    <InfoRow icon={Coins} label={t('deal.f.walletBalance')} tone={short ? 'red' : undefined}>
                        <span className='mono'>{balance.usdt} USDT · {balance.ton} TON</span>
                    </InfoRow>
                )}
            </InfoRows>
            {!needWallet && meCustomer && wallet.address && !demo && (
                <div className='stack' style={{ gap: 6 }}>
                    {short && <span className='ui-error' role='alert'>
                        {t('deal.f.walletShort', { have: balance.usdt, need: deal.amount })}</span>}
                    <Button variant='link' size='sm' icon={Wallet} loading={wallet.status !== 'idle'} onClick={wallet.connect}>
                        {t('deal.f.walletChange')}
                    </Button>
                    {walletError && <span className='ui-error' role='alert'>{walletError}</span>}
                </div>
            )}

            {needWallet ? (
                <>
                    <Memo title={t('wallet.none')} icon={Wallet}>
                        <span>{isRequest ? (x ? t('deal.f.walletStepRequestX') : t('deal.f.walletStepRequest'))
                            : (x ? t('deal.f.walletStepAcceptX') : t('deal.f.walletStepAccept'))}</span>
                    </Memo>
                    {wallet.status !== 'idle' && (
                        <div className='row' style={{ gap: 10 }} role='status'>
                            <Spinner size={16} />
                            <span className='ui-hint'>{wallet.status === 'verifying' ? t('wallet.verifying') : t('wallet.waiting')}</span>
                        </div>
                    )}
                    {walletError && <span className='ui-error' role='alert'>{walletError}</span>}
                </>
            ) : (
                <>
                    {children}
                    {deal.is_service_card ? (
                        <Memo title={t('service.orderMemoTitle')} icon={ShieldAlert} tone='warning'>
                            <span>{t('service.orderMemoShort')}</span>
                            <More><ul className='ui-more__list'>{tl('service.orderMemo').map((s, i) => <li key={i}>{s}</li>)}</ul></More>
                        </Memo>
                    ) : isRequest && x && (
                        <Memo title={t('deal.f.invoiceMemoTitle')} icon={ShieldAlert} tone='warning'>
                            <span>{t('deal.f.invoiceMemoShort')}</span>
                            <More><ul className='ui-more__list'>{tl('deal.f.invoiceMemo').map((s, i) => <li key={i}>{s}</li>)}</ul></More>
                        </Memo>
                    )}
                    {deal.attachment && (
                        <Memo title={t('deal.f.attachmentNote')} icon={FileText}>
                            <Attachment deal={deal} compact />
                        </Memo>
                    )}
                    <div className='terms-print'>
                        <Fingerprint size={16} aria-hidden='true' />
                        <span className='terms-print__label'>{t('deal.f.fingerprint')}</span>
                        <span className='mono terms-print__hash'>{shortHash(deal.terms_hash)}</span>
                    </div>
                    <More label={t('deal.f.fingerprintMore')}>
                        <p>{t('deal.f.consentSummary')}</p>
                        <span className='mono' style={{ fontSize: 12, wordBreak: 'break-all' }}>{deal.terms_hash}</span>
                    </More>
                    {isRequest && <p className='text-2' style={{ fontSize: 14, lineHeight: '20px' }}>
                        {deal.is_service_card ? t('service.orderNext', { amount: deal.amount })
                            : t(x ? 'deal.nextText.created_visitor_x' : 'deal.nextText.created_visitor', { amount: deal.amount })}</p>}
                    {inviteeWithoutWallet && <span className='ui-error' role='alert'>
                        {x ? t('deal.f.customerNoWallet') : t('deal.f.executorNoWallet')}</span>}
                    <label className='ui-check'>
                        <input type='checkbox' checked={agreed} onChange={(e) => { haptic.select(); setAgreed(e.target.checked); }} />
                        <span>{deal.is_service_card ? t('service.orderConsent')
                            : isRequest ? t('deal.f.consentRequest') : x ? t('deal.f.consentAcceptX') : t('deal.f.consentAccept')}</span>
                    </label>
                </>
            )}
        </Sheet>
    );
}
