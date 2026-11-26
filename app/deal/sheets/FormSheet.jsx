'use client'
// Generic action sheet: memo -> explanation -> reason and/or days -> (Telegram confirmation) -> submit.
// form: { action, title, hint, memoTitle, memo[], reason:{required,label,maxLength}, days:{initial,min,max,label},
//         submitLabel, submitVariant, confirm }. Used for dispute, revision, withdrawal, refund, extensions...
import { useEffect, useRef, useState } from 'react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Field from '../../ui/Field';
import Memo from '../../ui/Memo';
import { confirmDialog } from '../../lib/telegram';
import { t } from '../../i18n';

export default function FormSheet({ form: formProp, open, onClose, doAction, acting }) {
    // Remember the last form: on close the parent clears it, but the sheet needs to finish the closing animation
    const lastForm = useRef(formProp);
    if (formProp) lastForm.current = formProp;
    const form = formProp || lastForm.current;
    const [text, setText] = useState('');
    const [days, setDays] = useState('');

    // The form was opened - clean fields. Depends only on opening and the action kind: the form object is recreated
    // on every page re-render (countdown, socket refresh), and resetting on it would erase the typed text.
    const action = form?.action;
    const initialDays = form?.days?.initial;
    useEffect(() => {
        if (open) {
            setText('');
            setDays(initialDays !== undefined ? String(initialDays) : '');
        }
    }, [open, action, initialDays]);

    if (!form) return null;
    const d = parseInt(days, 10);
    const daysOk = !form.days || (Number.isInteger(d) && d >= form.days.min && d <= form.days.max);
    const reasonOk = !form.reason || !form.reason.required || text.trim().length > 0;

    const send = async () => {
        if (form.confirm && !(await confirmDialog(form.confirm))) return;
        const body = {};
        if (form.reason && text.trim()) body.reason = text.trim();
        if (form.days) body.days = d;
        if (await doAction(form.action, body)) onClose();
    };

    return (
        <Sheet open={open} onClose={onClose} title={form.title} footer={(
            <Button size='lg' block variant={form.submitVariant === 'danger' ? 'danger' : 'primary'}
                disabled={!daysOk || !reasonOk} loading={acting === form.action} onClick={send}>
                {form.submitLabel}
            </Button>
        )}>
            {form.memo?.length > 0 && <Memo title={form.memoTitle} items={form.memo} />}
            {form.hint && <p className='text-2' style={{ fontSize: 14, lineHeight: '20px' }}>{form.hint}</p>}
            {form.reason && (
                <Field multiline rows={4} label={form.reason.label} value={text} onChange={(e) => setText(e.target.value)}
                    maxLength={form.reason.maxLength || 1000} counter={(form.reason.maxLength || 1000) > 1000} />
            )}
            {form.days && (
                <Field label={form.days.label} type='number' inputMode='numeric' min={form.days.min} max={form.days.max}
                    value={days} onChange={(e) => setDays(e.target.value)} className='ui-input mono'
                    hint={t('deal.f.daysHint', { min: form.days.min, max: form.days.max })}
                    error={days && !daysOk ? t('deal.f.daysHint', { min: form.days.min, max: form.days.max }) : null} />
            )}
        </Sheet>
    );
}
