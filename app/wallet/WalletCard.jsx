'use client'
// "Wallet" card (Profile): the bound address or a "Connect" button, connection progress, errors, switching and disconnecting.
// The "Confirmed" mark (ton_proof), the explanation about switching - under "Details"; without a wallet - a large icon and one line.
import { useState } from 'react';
import { Check, Copy, ShieldCheck, Wallet } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import More from '../ui/More';
import SectionHead from '../ui/SectionHead';
import Spinner from '../ui/Spinner';
import Skeleton from '../ui/Skeleton';
import { useWallet } from './WalletProvider';
import { confirmDialog, copyText, haptic } from '../lib/telegram';
import { formatDay } from '../lib/format';
import HelpTip from '../ui/HelpTip';
import { hasT, t } from '../i18n';

export function shortAddress(address) {
    return address ? `${address.slice(0, 6)}…${address.slice(-6)}` : '';
}

export default function WalletCard() {
    const { address, boundAt, network, status, error, loaded, connect, unbind } = useWallet();
    const [copied, setCopied] = useState(false);
    const busy = status !== 'idle';

    const copy = async () => {
        if (await copyText(address)) {
            haptic.notify('success');
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        }
    };
    const disconnect = async () => {
        if (await confirmDialog(t('wallet.disconnectConfirm'))) await unbind();
    };
    const errorText = error && (hasT(`wallet.errors.${error}`)
        ? t(`wallet.errors.${error}`, { network: network === '-3' ? 'testnet' : 'mainnet' })
        : t('wallet.errors.generic'));

    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={Wallet} tone='amber' title={t('wallet.title')} aside={(
                    <HelpTip title={t('wallet.helpTitle')}>
                        <p>{t('wallet.help1')}</p>
                        <p>{t('wallet.help2')}</p>
                        <p>{t('wallet.help3')}</p>
                    </HelpTip>
                )} />

                {!loaded ? <Skeleton height={48} radius={14} /> : address ? (
                    <>
                        <div className='wallet-row'>
                            <button type='button' className='wallet-row__addr' onClick={copy} aria-label={t('common.copy')}>
                                <span className='mono'>{shortAddress(address)}</span>
                                {copied ? <Check size={15} aria-hidden='true' /> : <Copy size={15} aria-hidden='true' />}
                            </button>
                            {network === '-3' && <span className='ui-pill ui-pill--sm' data-tone='gold'>{t('wallet.testnet')}</span>}
                        </div>
                        <div className='wallet-verified'>
                            <ShieldCheck size={15} aria-hidden='true' />
                            <span>{boundAt ? t('wallet.verifiedOn', { date: formatDay(boundAt) }) : t('wallet.verified')}</span>
                        </div>
                        <More label={t('wallet.changeMore')}><p>{t('wallet.changeNote')}</p></More>
                        <div className='action-bar__row has-more' style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
                            <Button variant='secondary' block disabled={busy} onClick={connect}>{t('wallet.change')}</Button>
                            <Button variant='danger' block disabled={busy} onClick={disconnect}>{t('wallet.disconnect')}</Button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className='wallet-empty'>
                            <span className='ui-icon-tile fx-float' data-tone='amber'><Wallet size={28} aria-hidden='true' /></span>
                            <span className='text-2'>{t('wallet.noneText')}</span>
                        </div>
                        <Button block size='lg' icon={Wallet} disabled={busy} onClick={connect}>{t('wallet.connect')}</Button>
                    </>
                )}

                {busy && (
                    <div className='row' style={{ gap: 10 }} role='status'>
                        <Spinner size={16} />
                        <span className='ui-hint'>{status === 'verifying' ? t('wallet.verifying') : t('wallet.waiting')}</span>
                    </div>
                )}
                {errorText && <span className='ui-error' role='alert'>{errorText}</span>}
            </div>
        </Card>
    );
}
