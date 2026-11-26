'use client'
// Work delivery by the customer's form: "what was done" (required) + all form fields (required) + own links.
import { useEffect, useState } from 'react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Field from '../../ui/Field';
import Memo from '../../ui/Memo';
import LinksEditor from './LinksEditor';
import { confirmDialog } from '../../lib/telegram';
import { t, tl } from '../../i18n';

const MAX_EXTRA_LINKS = 10;

export default function SubmitWorkSheet({ deal, open, onClose, doAction, acting }) {
    const labels = deal.delivery_fields || [];
    const [text, setText] = useState('');
    const [fields, setFields] = useState(() => labels.map(() => ''));
    const [extra, setExtra] = useState([]);

    useEffect(() => {
        if (open) { setText(''); setFields(labels.map(() => '')); setExtra([]); }
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    const ready = text.trim() && fields.every((v) => v.trim()) && extra.every((x) => x.value.trim());

    const send = async () => {
        if (!(await confirmDialog(t('deal.f.submitConfirm')))) return;
        const ok = await doAction('submit', {
            work: {
                text: text.trim(),
                fields: fields.map((v) => v.trim()),
                extra_links: extra.map((x) => ({ label: x.label.trim(), value: x.value.trim() })),
            },
        });
        if (ok) onClose();
    };

    return (
        <Sheet open={open} onClose={onClose} title={t('deal.f.submitTitle')} footer={(
            <>
                <Button size='lg' block disabled={!ready} loading={acting === 'submit'} onClick={send}>{t('deal.a.submit')}</Button>
                <span className='ui-hint' style={{ textAlign: 'center' }}>{t('deal.f.submitNote')}</span>
            </>
        )}>
            <Memo title={t('deal.f.submitMemoTitle')} items={tl('deal.f.submitMemo')} />
            <Field multiline rows={5} label={t('deal.f.whatDone')} placeholder={t('deal.f.whatDonePlaceholder')}
                value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} counter />
            {labels.map((label, i) => (
                <Field key={i} label={label} aside={t('deal.f.requiredByCustomer')} value={fields[i] || ''} maxLength={1000}
                    onChange={(e) => setFields((list) => list.map((v, j) => (j === i ? e.target.value : v)))} />
            ))}
            <LinksEditor value={extra} onChange={setExtra} max={MAX_EXTRA_LINKS} />
        </Sheet>
    );
}
