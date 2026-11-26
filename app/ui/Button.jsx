'use client'
// Button. variant: primary (one per screen, amber) | secondary | ghost | plain | danger | link.
// size: md (48px) | lg (54px) | sm (36px). href -> a Next.js link with the same look. loading -> a spinner instead of the text.
// On tap - light Telegram haptic feedback (haptic=null - none).
import Link from 'next/link';
import { haptic as vibrate } from '../lib/telegram';
import Spinner from './Spinner';

export default function Button({
    variant = 'primary', size = 'md', block = false, icon: Icon, iconOnly = false, loading = false,
    href, onClick, haptic = 'light', disabled = false, type = 'button', className = '', children, ...rest
}) {
    const classes = [
        'ui-btn', `ui-btn--${variant}`, size !== 'md' && `ui-btn--${size}`,
        block && 'ui-btn--block', iconOnly && 'ui-btn--icon', className,
    ].filter(Boolean).join(' ');

    const handleClick = (event) => {
        if (disabled || loading) return;
        if (haptic) vibrate.impact(haptic);
        onClick?.(event);
    };
    const content = (
        <>
            {loading && <Spinner />}
            <span className='ui-btn__label'>
                {Icon && <Icon size={size === 'sm' ? 16 : 18} strokeWidth={2.1} aria-hidden='true' />}
                {children}
            </span>
        </>
    );

    if (href && !disabled) {
        return <Link href={href} className={classes} onClick={handleClick} {...rest}>{content}</Link>;
    }
    return (
        <button type={type} className={classes} onClick={handleClick} disabled={disabled || loading}
            aria-busy={loading || undefined} {...rest}>
            {content}
        </button>
    );
}
