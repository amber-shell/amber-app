'use client'
// "?" hint: an icon next to an unclear place, a tap opens a sheet with a short explanation.
import { useState } from 'react';
import { CircleHelp } from 'lucide-react';
import Sheet from './Sheet';
import { t } from '../i18n';
import { haptic } from '../lib/telegram';

export default function HelpTip({ title, children, label, size = 18 }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type='button' className='ui-icon-btn' aria-label={label || `${t('common.help')} ${title || ''}`.trim()}
                onClick={() => { haptic.select(); setOpen(true); }}
                style={{ margin: '-10px -12px -10px 0' }}>
                <CircleHelp size={size} aria-hidden='true' />
            </button>
            <Sheet open={open} onClose={() => setOpen(false)} title={title}>
                <div className='text-2' style={{ fontSize: 15, lineHeight: '22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {children}
                </div>
            </Sheet>
        </>
    );
}
