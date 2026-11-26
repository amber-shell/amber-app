'use client'
// On/off switch (role=switch: screen readers announce "on/off").
// Label and explanation on the left, the switch itself on the right; the whole row is tappable.
import { haptic } from '../lib/telegram';

export default function Switch({ checked, onChange, label, hint, disabled = false, busy = false }) {
    return (
        <button type='button' role='switch' aria-checked={checked} className='ui-switch-row'
            disabled={disabled || busy} onClick={() => { haptic.select(); onChange(!checked); }}>
            <span className='ui-switch-row__text'>
                <span className='ui-switch-row__label'>{label}</span>
                {hint && <span className='ui-switch-row__hint'>{hint}</span>}
            </span>
            <span className='ui-switch' data-on={checked ? 'true' : 'false'} data-busy={busy ? 'true' : 'false'} aria-hidden='true'>
                <span className='ui-switch__knob' />
            </span>
        </button>
    );
}
