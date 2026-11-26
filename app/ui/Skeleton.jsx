import { t } from '../i18n';

// Skeleton: a grey "silhouette" of the content while it loads (instead of "Loading...").
export default function Skeleton({ width = '100%', height = 14, radius, className = '', style }) {
    return (
        <span className={`ui-skel ${className}`} aria-hidden='true'
            style={{ width, height, borderRadius: radius, ...style }} />
    );
}

// A ready-made "card is loading" placeholder: a title and a few lines
export function SkeletonCard({ lines = 3, hero = false }) {
    return (
        <div className={`ui-card ${hero ? 'ui-card--hero' : ''}`} role='status' aria-label={t('common.loading')}>
            <div className='stack' style={{ gap: 10 }}>
                <Skeleton width='35%' height={12} />
                {hero && <Skeleton width='55%' height={40} radius={10} />}
                {Array.from({ length: lines }, (_, i) => (
                    <Skeleton key={i} width={`${90 - i * 15}%`} />
                ))}
            </div>
        </div>
    );
}
