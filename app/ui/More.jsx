'use client'
// "Details" - an expandable block inside a sheet: one line is visible, the long
// explanation - on tap. Used inside a sheet instead of "?" (HelpTip would open a second sheet on top of the first).
import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

export default function More({ label, children }) {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <div className='ui-more' data-open={open || undefined}>
            <button type='button' className='ui-more__toggle' aria-expanded={open} aria-controls={id}
                onClick={() => { haptic.select(); setOpen((o) => !o); }}>
                <span>{label || t('common.details')}</span>
                <ChevronDown size={15} className='ui-more__chevron' aria-hidden='true' />
            </button>
            {open && <div id={id} className='ui-more__body'>{children}</div>}
        </div>
    );
}
