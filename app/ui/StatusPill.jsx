// Status pill. variant: full (icon, border) | sm (smaller) | dot (dot + text, for lists).
import { statusInfo } from './statuses';

export default function StatusPill({ status, variant = 'full', label }) {
    const info = statusInfo(status);
    const Icon = info.icon;
    const classes = ['ui-pill', variant === 'sm' && 'ui-pill--sm', variant === 'dot' && 'ui-pill--dot'].filter(Boolean).join(' ');
    return (
        <span className={classes} data-tone={info.tone}>
            {variant === 'dot'
                ? <span className='ui-pill__dot' aria-hidden='true' />
                : <Icon size={variant === 'sm' ? 12 : 14} strokeWidth={2.2} aria-hidden='true' />}
            {label || info.label}
        </span>
    );
}
