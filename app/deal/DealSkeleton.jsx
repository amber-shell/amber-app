// Deal page skeleton while it loads
import Skeleton, { SkeletonCard } from '../ui/Skeleton';
import { t } from '../i18n';

export default function DealSkeleton() {
    return (
        <div className='page deal-page' role='status' aria-label={t('common.loading')}>
            <div className='stack' style={{ gap: 10 }}>
                <div className='row-between'>
                    <Skeleton width={120} height={13} />
                    <Skeleton width={96} height={28} radius={14} />
                </div>
                <Skeleton width='75%' height={24} radius={8} />
                <Skeleton width='55%' height={13} />
            </div>
            <SkeletonCard hero lines={2} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={2} />
        </div>
    );
}
