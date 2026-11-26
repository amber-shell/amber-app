'use client'
// Bottom sheet: forms and memos slide over the screen instead of stretching the page.
// Closes via: the cross, a tap on the backdrop, Escape. While open, page scrolling underneath is locked.
// footer - pinned buttons at the bottom of the sheet (do not scroll with the content).
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { t } from '../i18n';

const CLOSE_MS = 200;   // = --dur-2, closing animation duration

// top - a sheet above the onboarding window (TermsGate, layer 9800): "Service rules" are opened from it
export default function Sheet({ open, onClose, title, children, footer, labelledBy, top = false }) {
    const [mounted, setMounted] = useState(open);
    const [closing, setClosing] = useState(false);
    const titleId = useId();
    const panelRef = useRef(null);

    // Opening - immediately; closing - first the animation, then removal from the DOM
    useEffect(() => {
        if (open) {
            setMounted(true);
            setClosing(false);
            return undefined;
        }
        if (!mounted) return undefined;
        setClosing(true);
        const timer = setTimeout(() => { setMounted(false); setClosing(false); }, CLOSE_MS);
        return () => clearTimeout(timer);
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    // onClose via a ref: the parent usually passes a new function on every render
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    useEffect(() => {
        if (!open) return undefined;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current?.(); };
        document.addEventListener('keydown', onKey);
        panelRef.current?.focus();
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!mounted || typeof document === 'undefined') return null;

    return createPortal(
        <div className={top ? 'ui-sheet-root ui-sheet-root--top' : 'ui-sheet-root'} data-closing={closing || undefined}>
            <div className='ui-sheet-backdrop' onClick={onClose} aria-hidden='true' />
            <div className='ui-sheet' role='dialog' aria-modal='true' aria-labelledby={labelledBy || (title ? titleId : undefined)}
                ref={panelRef} tabIndex={-1}>
                <div className='ui-sheet__grabber' aria-hidden='true' />
                {title && (
                    <div className='ui-sheet__head'>
                        <h2 className='ui-sheet__title' id={titleId}>{title}</h2>
                        <button type='button' className='ui-icon-btn' onClick={onClose} aria-label={t('common.close')}>
                            <X size={20} aria-hidden='true' />
                        </button>
                    </div>
                )}
                <div className='ui-sheet__body'>{children}</div>
                {footer && <div className='ui-sheet__foot'>{footer}</div>}
            </div>
        </div>,
        document.body,
    );
}
