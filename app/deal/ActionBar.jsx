'use client'
// Buttons at the bottom of the screen, in thumb reach: the main action is large, the second and "more" below it.
// Rare actions (withdraw, dispute, cancel...) are in the "More" sheet so they are not pressed by accident.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ellipsis } from 'lucide-react';
import Button from '../ui/Button';
import Sheet from '../ui/Sheet';
import ActionList from '../ui/ActionList';
import { t } from '../i18n';

export default function ActionBar({ actions, onRun, busy }) {
    const [moreOpen, setMoreOpen] = useState(false);
    const [mounted, setMounted] = useState(false);   // portal into body - browser only
    useEffect(() => setMounted(true), []);
    const { primary, secondary, more } = actions;
    if (!mounted || (!primary && !secondary && !more.length)) return null;

    const busyId = (a) => a && (busy === a.action || busy === a.id);
    const secondaryButton = secondary && (
        <Button variant={secondary.variant === 'danger' ? 'danger' : 'secondary'} icon={secondary.icon} block
            loading={busyId(secondary)} onClick={() => onRun(secondary)}>
            {secondary.label}
        </Button>
    );
    const moreButton = more.length > 0 && (
        secondary
            ? <Button variant='secondary' iconOnly icon={Ellipsis} aria-label={t('deal.a.more')} onClick={() => setMoreOpen(true)} />
            : <Button variant='secondary' block icon={Ellipsis} onClick={() => setMoreOpen(true)}>{t('deal.a.more')}</Button>
    );

    // The bar goes into body via a portal: pinning (position: fixed) does not depend on page wrappers
    return createPortal(
        <>
            <div className='action-bar'>
                <div className='action-bar__inner'>
                    {primary && (
                        <Button size='lg' block variant={primary.variant === 'danger' ? 'danger' : 'primary'} icon={primary.icon}
                            loading={busyId(primary)} haptic='medium' onClick={() => onRun(primary)}>
                            {primary.label}
                        </Button>
                    )}
                    {(secondaryButton || moreButton) && (
                        <div className={`action-bar__row${secondaryButton && moreButton ? ' has-more' : ''}`}>
                            {secondaryButton}
                            {moreButton}
                        </div>
                    )}
                </div>
            </div>
            <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title={t('deal.a.more')}>
                <ActionList items={more} onPick={(item) => { setMoreOpen(false); onRun(item); }} />
            </Sheet>
        </>,
        document.body,
    );
}
