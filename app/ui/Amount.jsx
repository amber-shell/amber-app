// Amount: a large monospace number + a small grey unit ("900 USDT").
// value - a string from the backend (amounts are computed there in integer units; here they are only shown). size: xl | lg | md.
export function formatAmount(value) {
    if (value === null || value === undefined || value === '') return '-';
    const [int, frac] = String(value).split('.');
    const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const cleanFrac = (frac || '').replace(/0+$/, '');
    return cleanFrac ? `${grouped}.${cleanFrac}` : grouped;
}

export default function Amount({ value, unit = 'USDT', size = 'md', className = '' }) {
    return (
        <span className={`ui-amount ui-amount--${size} ${className}`}>
            <span className='ui-amount__value'>{formatAmount(value)}</span>
            {unit && <span className='ui-amount__unit'>{unit}</span>}
        </span>
    );
}
