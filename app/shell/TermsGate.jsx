'use client'
// First visit: introduction to AmberShell + accepting the rules. Shown until the backend confirms that the current
// rules version is accepted (/api/me -> terms_accepted). "Accept" writes to the database (POST /api/me/terms) - so the
// window appears once per account, and again for a new rules version.
// If /api/me did not respond (network, opened in a browser without Telegram) - do not block: check on the next request.
// Three one-line cards, the full rules - in the "Service rules" sheet.
import { useState } from 'react';
import { ChevronRight, FileText, HandCoins, Lock, Scale } from 'lucide-react';
import Sheet from '../ui/Sheet';
import { useMe } from '../providers/MeProvider';
import { getTelegramInitData } from '../utils/telegram';
import { haptic } from '../lib/telegram';
import Button from '../ui/Button';
import Logo from '../ui/Logo';
import AnimatedEmoji from '../ui/AnimatedEmoji';
import { t } from '../i18n';
import { termsRules } from '../lib/terms';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function Perk({ icon: Icon, tone, title, text, i }) {
    return (
        <div className='perk fx-rise' style={{ '--i': i }}>
            <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i }}><Icon size={22} aria-hidden='true' /></span>
            <span className='stack' style={{ gap: 2, minWidth: 0 }}>
                <span className='perk__title'>{title}</span>
                <span className='perk__text'>{text}</span>
            </span>
        </div>
    );
}

export default function TermsGate() {
    const { me, refresh } = useMe();
    const [agreed, setAgreed] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(null);
    const [rulesOpen, setRulesOpen] = useState(false);

    if (!me || me.terms_accepted) return null;
    const rules = termsRules();

    const accept = async () => {
        setSending(true);
        setError(null);
        try {
            const r = await fetch(`${API_URL}/api/me/terms`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${getTelegramInitData()}`,
                    'ngrok-skip-browser-warning': 'true',
                },
                body: JSON.stringify({ version: me.terms_version }),
            });
            if (r.status === 409) {
                // The rules were updated while the window was open - show the new version
                setError(t('onboarding.outdated'));
                setAgreed(false);
                await refresh();
                return;
            }
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            haptic.notify('success');
            await refresh();
        } catch {
            haptic.notify('error');
            setError(t('common.errorGeneric'));
        } finally {
            setSending(false);
        }
    };

    return (
        <div className='ui-onboarding' role='dialog' aria-modal='true' aria-labelledby='onboarding-title'>
            <div className='ui-onboarding__inner'>
                <div className='ui-onboarding__hero fx-rise'>
                    <div className='onboarding-brand'>
                        <Logo height={34} />
                        <AnimatedEmoji name='wave' size={72} />
                    </div>
                    <h1 className='ui-onboarding__title' id='onboarding-title' style={{ margin: 0 }}>{t('onboarding.title')}</h1>
                    <p className='muted' style={{ margin: 0, fontSize: 15, lineHeight: '22px' }}>{t('onboarding.subtitle')}</p>
                </div>

                <div className='stack' style={{ gap: 10 }}>
                    <Perk i={1} icon={Lock} tone='amber' title={t('onboarding.f1Title')} text={t('onboarding.f1Text')} />
                    <Perk i={2} icon={HandCoins} tone='green' title={t('onboarding.f2Title')} text={t('onboarding.f2Text')} />
                    <Perk i={3} icon={Scale} tone='indigo' title={t('onboarding.f3Title')} text={t('onboarding.f3Text')} />
                </div>

                <button type='button' className='nav-row fx-rise' style={{ '--i': 4 }}
                    onClick={() => { haptic.select(); setRulesOpen(true); }}>
                    <span className='ui-icon-tile' data-tone='neutral'><FileText size={18} aria-hidden='true' /></span>
                    <span className='nav-row__body'>
                        <span className='nav-row__title'>{t('onboarding.termsTitle')}</span>
                        <span className='nav-row__sub'>{t('onboarding.rulesSub', { n: rules.length })}</span>
                    </span>
                    <ChevronRight size={18} className='nav-row__chevron' aria-hidden='true' />
                </button>
                <Sheet top open={rulesOpen} onClose={() => setRulesOpen(false)} title={t('onboarding.termsTitle')}>
                    <div className='ui-onboarding__terms' style={{ maxHeight: 'none' }}>
                        <p style={{ margin: 0 }}>{t('onboarding.termsIntro')}</p>
                        {rules.map((r) => (
                            <p key={r.n} style={{ margin: 0 }}><b>{r.title}</b> {r.text}</p>
                        ))}
                    </div>
                </Sheet>

                <div className='stack' style={{ gap: 12, marginTop: 'auto' }}>
                    <label className='ui-check'>
                        <input type='checkbox' checked={agreed} onChange={(e) => { haptic.select(); setAgreed(e.target.checked); }} />
                        <span>{t('onboarding.agree')}</span>
                    </label>
                    {error && <span className='ui-error' role='alert'>{error}</span>}
                    <Button size='lg' block disabled={!agreed} loading={sending} onClick={accept}>
                        {t('onboarding.accept')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
