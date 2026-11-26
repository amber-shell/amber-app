'use client'
// "Time machine" - dev environment only (NEXT_PUBLIC_DEV=1; the backend additionally requires ENV=dev):
// moves the deal deadlines back to test reminders and automatic actions in minutes.
import { FastForward } from 'lucide-react';
import Button from '../ui/Button';
import { t } from '../i18n';

export default function DevTimeMachine({ onShift }) {
    if (process.env.NEXT_PUBLIC_DEV !== '1') return null;
    return (
        <section className='dev-card' aria-label={t('deal.dev.title')}>
            <div className='row'>
                <FastForward size={15} aria-hidden='true' />
                <span className='dev-card__title'>{t('deal.dev.title')}</span>
            </div>
            <span className='dev-card__hint'>{t('deal.dev.hint')}</span>
            <div className='dev-card__row'>
                {[1, 24, 72, 168].map((h) => (
                    <Button key={h} size='sm' variant='secondary' haptic={null} onClick={() => onShift(h)}>
                        <span className='mono'>+{h >= 24 ? `${h / 24}d` : `${h}h`}</span>
                    </Button>
                ))}
            </div>
        </section>
    );
}
