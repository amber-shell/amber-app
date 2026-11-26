'use client'
// Form field: label, input (input or textarea), hint, error, character counter.
// Other props go straight to <input>/<textarea> (value, onChange, placeholder, maxLength...).
import { useId } from 'react';

export default function Field({ label, aside, hint, error, multiline = false, counter = false, id, ...inputProps }) {
    const autoId = useId();
    const fieldId = id || autoId;
    const hintId = `${fieldId}-hint`;
    const Tag = multiline ? 'textarea' : 'input';
    const length = String(inputProps.value ?? '').length;
    const max = inputProps.maxLength;

    return (
        <div className='ui-field'>
            {label && (
                <label className='ui-label' htmlFor={fieldId}>
                    <span>{label}</span>
                    {(aside || (counter && max)) && (
                        <span className='ui-label__aside'>{aside || <span className='mono'>{length}/{max}</span>}</span>
                    )}
                </label>
            )}
            <Tag id={fieldId} className={multiline ? 'ui-textarea' : 'ui-input'}
                aria-invalid={error ? 'true' : undefined} aria-describedby={hint || error ? hintId : undefined}
                {...inputProps} />
            {error ? <span className='ui-error' id={hintId}>{error}</span>
                : hint ? <span className='ui-hint' id={hintId}>{hint}</span> : null}
        </div>
    );
}
