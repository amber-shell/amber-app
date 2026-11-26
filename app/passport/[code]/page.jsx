'use client'
// GROW-05 "Deal passport" - the public page. Opens both in Telegram (startapp=passport_<code>) and in a regular
// browser (the link goes into a portfolio). Data - GET /api/public/passport/<code> without auth; a hidden
// and a non-existent passport answer the same way (404). No amounts: only facts from the deal log.
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { BadgeCheck, EyeOff, ShieldCheck } from 'lucide-react';
import Card from '../../ui/Card';
import Avatar from '../../ui/Avatar';
import Memo from '../../ui/Memo';
import { SkeletonCard } from '../../ui/Skeleton';
import EmptyState from '../../ui/EmptyState';
import PassportFacts from '../PassportFacts';
import { officialLinks } from '../../lib/official';
import { personName } from '../../lib/format';
import { t } from '../../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function PassportPage() {
    const { code } = useParams();
    const [state, setState] = useState({ loading: true });   // { loading } | { data } | { missing } | { error }

    useEffect(() => {
        let alive = true;
        (async () => {
            try {
                const r = await fetch(`${API_URL}/api/public/passport/${encodeURIComponent(code)}`,
                    { headers: { 'ngrok-skip-browser-warning': 'true' } });
                if (!alive) return;
                if (r.status === 404) return setState({ missing: true });
                if (!r.ok) throw new Error();
                setState({ data: await r.json() });
            } catch {
                if (alive) setState({ error: true });
            }
        })();
        return () => { alive = false; };
    }, [code]);

    if (state.loading) {
        return <div className='page'><SkeletonCard hero lines={2} /><SkeletonCard lines={4} /></div>;
    }
    if (state.missing || state.error) {
        return (
            <div className='page'>
                <EmptyState icon={EyeOff} title={state.missing ? t('passport.missing') : t('common.errorGeneric')}>
                    {state.missing ? t('passport.missingText') : null}
                </EmptyState>
            </div>
        );
    }

    const { user, facts } = state.data;
    const host = typeof window !== 'undefined' ? window.location.host : '';
    return (
        <div className='page'>
            <Card variant='hero' className='fx-rise'>
                <div className='profile-hero'>
                    <span className='fx-pop'><Avatar user={user} size={72} /></span>
                    <span className='profile-head__name'>{user.first_name || personName(user)}</span>
                    {user.username && <span className='muted'>@{user.username}</span>}
                    <span className='ui-pill ui-pill--sm' data-tone='green'>
                        <BadgeCheck size={13} aria-hidden='true' />{t('passport.badge')}
                    </span>
                </div>
            </Card>

            <Card className='fx-rise' style={{ '--i': 1 }}>
                <PassportFacts facts={facts} />
            </Card>

            <div className='fx-rise' style={{ '--i': 2 }}>
                <Memo icon={ShieldCheck} title={t('passport.howTitle')}
                    items={[t('passport.how1'), t('passport.how2'), t('passport.how3', { bot: officialLinks.bot, host })]} />
            </div>
        </div>
    );
}
