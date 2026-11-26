'use client'
// Arbiter sheets: a question to the parties, handing over the case (owner), the all-or-nothing decision.
import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Field from '../../ui/Field';
import Memo from '../../ui/Memo';
import Tabs from '../../ui/Tabs';
import Spinner from '../../ui/Spinner';
import { fetchArbiters } from '../useDeal';
import { confirmDialog, haptic } from '../../lib/telegram';
import { t, tl } from '../../i18n';

export function QuestionSheet({ open, onClose, doAction, acting }) {
    const [text, setText] = useState('');
    const [to, setTo] = useState('both');
    useEffect(() => { if (open) { setText(''); setTo('both'); } }, [open]);
    const send = async () => {
        if (await doAction('ask_question', { text: text.trim(), addressee: to })) onClose();
    };
    return (
        <Sheet open={open} onClose={onClose} title={t('deal.f.questionTitle')} footer={(
            <Button size='lg' block disabled={!text.trim()} loading={acting === 'ask_question'} onClick={send}>{t('deal.f.send')}</Button>
        )}>
            <p className='text-2' style={{ fontSize: 14 }}>{t('deal.f.questionHint')}</p>
            <div className='ui-field'>
                <span className='ui-label'>{t('deal.f.questionTo')}</span>
                <Tabs label={t('deal.f.questionTo')} value={to} onChange={setTo} items={[
                    { value: 'both', label: t('deal.f.questionBoth') },
                    { value: 'customer', label: t('deal.f.questionCustomer') },
                    { value: 'executor', label: t('deal.f.questionExecutor') },
                ]} />
            </div>
            <Field multiline rows={4} label={t('deal.f.questionPlaceholder')} value={text}
                onChange={(e) => setText(e.target.value)} maxLength={2000} counter />
        </Sheet>
    );
}

export function AssignSheet({ open, onClose, doAction, acting }) {
    const [arbiters, setArbiters] = useState(null);
    const [target, setTarget] = useState('');
    useEffect(() => {
        if (!open) return;
        setTarget('');
        setArbiters(null);
        fetchArbiters().then(setArbiters);
    }, [open]);
    const send = async () => {
        if (await doAction('assign_case', { arbiter_id: target })) onClose();
    };
    return (
        <Sheet open={open} onClose={onClose} title={t('deal.f.assignTitle')} footer={(
            <Button size='lg' block disabled={!target} loading={acting === 'assign_case'} onClick={send}>{t('deal.f.assignSubmit')}</Button>
        )}>
            {arbiters === null ? <div className='row' style={{ justifyContent: 'center', padding: 24 }}><Spinner label={t('common.loading')} /></div>
                : arbiters.length === 0 ? <p className='muted'>{t('deal.f.assignEmpty')}</p> : (
                    <div className='ui-list' role='radiogroup' aria-label={t('deal.f.assignTitle')}>
                        {arbiters.map((a) => (
                            <button key={a.telegram_id} type='button' role='radio' aria-checked={target === a.telegram_id}
                                className='ui-list__row ui-list__row--btn' onClick={() => { haptic.select(); setTarget(a.telegram_id); }}>
                                <span className='ui-list__main'>
                                    <span className='ui-list__title'>{a.name}{a.is_owner ? ` · ${t('deal.f.ownerMark')}` : ''}</span>
                                    <span className='ui-list__sub mono'>{t('deal.f.openCases', { n: a.open_cases })}</span>
                                </span>
                                {target === a.telegram_id && <Check size={18} className='amber' aria-hidden='true' />}
                            </button>
                        ))}
                    </div>
                )}
        </Sheet>
    );
}

function DecisionOption({ selected, onPick, title, sub }) {
    return (
        <button type='button' role='radio' aria-checked={selected} className='decision-option'
            data-selected={selected || undefined} onClick={() => { haptic.select(); onPick(); }}>
            <span className='decision-option__title'>{title}</span>
            <span className='mono decision-option__sub'>{sub}</span>
        </button>
    );
}

export function DecisionSheet({ deal, open, onClose, doAction, acting }) {
    const [side, setSide] = useState(null);   // 'resolve_release' | 'resolve_refund'
    const [reason, setReason] = useState('');
    useEffect(() => { if (open) { setSide(null); setReason(''); } }, [open]);

    const send = async () => {
        const text = side === 'resolve_release'
            ? t('deal.f.decisionConfirmExecutor', { payout: deal.payout_amount })
            : t('deal.f.decisionConfirmCustomer', { amount: deal.amount });
        if (!(await confirmDialog(text))) return;
        if (await doAction(side, { reason: reason.trim() })) onClose();
    };

    return (
        <Sheet open={open} onClose={onClose} title={t('deal.f.decisionTitle')} footer={(
            <Button size='lg' block variant={side === 'resolve_refund' ? 'danger' : 'primary'}
                disabled={!side || !reason.trim()} loading={acting === side} onClick={send}>
                {t('deal.f.decideSubmit')}
            </Button>
        )}>
            <Memo items={tl('deal.f.decisionMemo', { side: deal.service ? t('deal.sideService')
                : t(deal.created_by === 'executor' ? 'deal.sideNom.executor' : 'deal.sideNom.customer') })} />
            <div className='decision-options' role='radiogroup' aria-label={t('deal.f.decisionTitle')}>
                <DecisionOption selected={side === 'resolve_release'} onPick={() => setSide('resolve_release')}
                    title={t('deal.f.forExecutor')} sub={t('deal.f.forExecutorSub', { payout: deal.payout_amount })} />
                <DecisionOption selected={side === 'resolve_refund'} onPick={() => setSide('resolve_refund')}
                    title={t('deal.f.forCustomer')} sub={t('deal.f.forCustomerSub', { amount: deal.amount })} />
            </div>
            <Field multiline rows={5} label={t('deal.f.reasoning')} value={reason}
                onChange={(e) => setReason(e.target.value)} maxLength={2000} counter />
        </Sheet>
    );
}
