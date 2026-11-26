'use client'
// Activity feed: what happened in all my deals -
// GET /api/activity, newest first, grouped by day. Refreshes itself on the deal_updated event.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity as ActivityIcon } from 'lucide-react';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Skeleton';
import { useWebSocket } from '../context/WebSocketContext';
import { getTelegramInitData } from '../utils/telegram';
import { haptic } from '../lib/telegram';
import { hasT, locale, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

async function fetchActivity(before) {
    const r = await fetch(`${API_URL}/api/activity${before ? `?before=${before}` : ''}`, {
        headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
}

function dayLabel(iso) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return t('activity.today');
    if (d.toDateString() === yesterday.toDateString()) return t('activity.yesterday');
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function actor(e) {
    if (e.is_me) return t('activity.you');
    if (e.actor_role === 'system') return t('eventActor.system');
    if (e.is_former_participant) return t('eventActor.former');
    const role = hasT(`eventActor.${e.actor_role}`) ? t(`eventActor.${e.actor_role}`) : e.actor_role;
    return e.actor_name ? `${role} ${e.actor_name}` : role;
}

export default function Activity() {
    const { lastMessage, isConnected } = useWebSocket();
    const [events, setEvents] = useState(null);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);

    const load = useCallback(async () => {
        try {
            const data = await fetchActivity();
            setEvents(data.events);
            setHasMore(data.has_more);
        } catch {
            setEvents((prev) => prev ?? []);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { if (isConnected) load(); }, [isConnected, load]);
    useEffect(() => { if (lastMessage?.event === 'deal_updated') load(); }, [lastMessage, load]);

    const more = async () => {
        if (!events?.length) return;
        setLoadingMore(true);
        try {
            const data = await fetchActivity(events[events.length - 1].id);
            setEvents((prev) => [...prev, ...data.events]);
            setHasMore(data.has_more);
        } finally {
            setLoadingMore(false);
        }
    };

    // Groups by day
    const groups = [];
    for (const e of events || []) {
        const label = dayLabel(e.at);
        if (!groups.length || groups[groups.length - 1].label !== label) groups.push({ label, items: [] });
        groups[groups.length - 1].items.push(e);
    }

    return (
        <div className='page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('activity.title')}</h1>
                <span className='muted' style={{ fontSize: 14 }}>{t('activity.subtitle')}</span>
            </div>
            {events === null ? <SkeletonCard lines={5} /> : events.length === 0 ? (
                <EmptyState icon={ActivityIcon} title={t('activity.empty')}>{t('activity.emptyText')}</EmptyState>
            ) : (
                <>
                    {groups.map((g) => (
                        <section key={g.label} className='stack' style={{ gap: 8 }}>
                            <span className='caps'>{g.label}</span>
                            <div className='ui-list'>
                                {g.items.map((e) => (
                                    <Link key={e.id} href={`/deals/${e.deal.id}`} className='ui-list__row activity-row' onClick={() => haptic.select()}>
                                        <span className='activity-row__dot' data-system={e.actor_role === 'system' || undefined} aria-hidden='true' />
                                        <span className='ui-list__main'>
                                            <span className='activity-row__text'>
                                                <b>{actor(e)}</b> · {hasT(`events.${e.action}`) ? t(`events.${e.action}`) : e.action}
                                            </span>
                                            <span className='ui-list__sub'>
                                                {e.deal.title} · <span className='mono'>{e.deal.number}</span>
                                            </span>
                                        </span>
                                        <span className='mono muted activity-row__time'>
                                            {new Date(e.at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    ))}
                    {hasMore && <Button variant='secondary' block loading={loadingMore} onClick={more}>{t('activity.loadMore')}</Button>}
                </>
            )}
        </div>
    );
}
