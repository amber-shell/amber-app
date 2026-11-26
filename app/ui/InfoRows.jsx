// Summary in a sheet: a large amount on top and rows "icon - label - value".
import Amount from './Amount';

export function SumHero({ label, value }) {
    return (
        <div className='sum-hero'>
            <span className='sum-hero__label'>{label}</span>
            <Amount value={value} size='lg' />
        </div>
    );
}

export function InfoRow({ icon: Icon, label, children, tone }) {
    return (
        <div className='info-row' data-tone={tone}>
            {Icon && <Icon size={16} className='info-row__icon' aria-hidden='true' />}
            <span className='info-row__label'>{label}</span>
            <span className='info-row__value'>{children}</span>
        </div>
    );
}

export function InfoRows({ children }) {
    return <div className='info-rows'>{children}</div>;
}
