'use client'
// UX-05: offer to go through the practice deal on home: an amber "glowing"
// card with "Start" and "Hide" buttons. Visible until the person hides it or completes the practice deal;
// once hidden - the practice deal stays available in Profile.
import Button from '../ui/Button';
import AnimatedEmoji from '../ui/AnimatedEmoji';
import { useTutorialPrefs } from './useTutorialPrefs';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

export default function TutorialOffer({ style }) {
    const { loaded, hidden, done, hide } = useTutorialPrefs();
    if (!loaded || hidden || done) return null;
    return (
        <section className='ui-card tutorial-offer fx-rise' style={style} aria-label={t('tutorial.offerTitle')}>
            <div className='row' style={{ gap: 12, alignItems: 'center' }}>
                <AnimatedEmoji name='graduation' size={64} />
                <span className='stack' style={{ gap: 2, minWidth: 0 }}>
                    <span className='tutorial-offer__title'>{t('tutorial.offerTitle')}</span>
                    <span className='tutorial-offer__text'>{t('tutorial.offerText')}</span>
                </span>
            </div>
            <div className='tutorial-offer__actions'>
                <Button href='/tutorial' block className='fx-shine'>{t('tutorial.offerGo')}</Button>
                <Button variant='ghost' onClick={() => { haptic.select(); hide(); }}>{t('tutorial.offerHide')}</Button>
            </div>
            <span className='ui-hint'>{t('tutorial.offerHint')}</span>
        </section>
    );
}
