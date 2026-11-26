'use client'
// A party's dispute statement: the memo always, text up to 2000 characters, up to 5 links, "N of M left".
import { useEffect, useState } from 'react';
import Sheet from '../../ui/Sheet';
import Button from '../../ui/Button';
import Field from '../../ui/Field';
import Memo from '../../ui/Memo';
import LinksEditor from './LinksEditor';
import { confirmDialog } from '../../lib/telegram';
import { t, tl } from '../../i18n';

export default function StatementSheet({ deal, open, onClose, doAction, acting }) {
    const usage = deal.dispute?.statements?.[deal.role];
    const maxLinks = deal.dispute?.max_links || 5;
    const [text, setText] = useState('');
    const [links, setLinks] = useState([]);
    useEffect(() => { if (open) { setText(''); setLinks([]); } }, [open]);
    if (!usage) return null;
    const left = usage.limit - usage.used;
    const ready = text.trim() && links.every((x) => x.value.trim());

    const send = async () => {
        if (!(await confirmDialog(t('deal.f.statementConfirm')))) return;
        const ok = await doAction('statement', {
            text: text.trim(),
            links: links.map((x) => ({ label: x.label.trim(), value: x.value.trim() })),
        });
        if (ok) onClose();
    };

    return (
        <Sheet open={open} onClose={onClose} title={t('deal.f.statementTitle')} footer={left > 0 && (
            <Button size='lg' block disabled={!ready} loading={acting === 'statement'} onClick={send}>{t('deal.a.statement')}</Button>
        )}>
            {left <= 0 ? <p className='text-2'>{t('deal.f.statementLimit', { limit: usage.limit })}</p> : (
                <>
                    <Memo title={t('deal.f.statementMemoTitle')} items={[
                        ...tl('deal.f.statementMemo'), t('deal.dispute.statementsLeft', { left, limit: usage.limit }),
                    ]} />
                    <Field multiline rows={6} label={t('deal.f.statementPlaceholder')} value={text}
                        onChange={(e) => setText(e.target.value)} maxLength={2000} counter />
                    <LinksEditor value={links} onChange={setLinks} max={maxLinks} />
                </>
            )}
        </Sheet>
    );
}
