'use client'
// List of my deals: "Active / Closed" tabs, those where it is my turn on top.
// "Services" - my services by link: status, orders awaiting confirmation; the tab is shown if there are services.
import { useEffect, useState } from 'react';
import { Archive, BriefcaseBusiness, Store } from 'lucide-react';
import Tabs from '../ui/Tabs';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Skeleton';
import { DealRow } from '../deal/DealRow';
import { ServiceRow } from '../deal/ServiceRow';
import { getTelegramInitData } from '../utils/telegram';
import { useWebSocket } from '../context/WebSocketContext';
import { attentionFor } from '../deal/attention';
import { CLOSED_STATUSES, useMyDeals } from '../deal/useMyDeals';
import { useNow } from '../lib/format';
import { t } from '../i18n';

export default function MyDeals() {
    const { deals } = useMyDeals();
    const now = useNow();
    const [tab, setTab] = useState('active');
    const [services, setServices] = useState(null);
    const { lastMessage } = useWebSocket();
    useEffect(() => {
        let alive = true;
        fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/services/my`, {
            headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
        }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive) setServices(d ? d.services : []); })
            .catch(() => { if (alive) setServices([]); });
        return () => { alive = false; };
    }, [lastMessage]);   // a new order arrives as a deal_updated event - the counters update

    const all = deals || [];
    const active = all.filter((d) => !CLOSED_STATUSES.has(d.status));
    const closed = all.filter((d) => CLOSED_STATUSES.has(d.status));
    // Active: those where it is my turn first (order within groups - as received, newest first)
    const activeSorted = [...active].sort((a, b) => Number(Boolean(attentionFor(b, now))) - Number(Boolean(attentionFor(a, now))));
    const list = tab === 'active' ? activeSorted : closed;

    return (
        <div className='page'>
            <h1 className='page-title'>{t('deals.title')}</h1>
            <Tabs label={t('deals.title')} value={tab} onChange={setTab} items={[
                { value: 'active', label: t('deals.active'), count: deals ? active.length : undefined },
                { value: 'closed', label: t('deals.closed'), count: deals ? closed.length : undefined },
                ...(services?.length ? [{ value: 'services', label: t('deals.services'), count: services.length }] : []),
            ]} />
            {tab === 'services' ? (
                <>
                    <div className='ui-list'>
                        {(services || []).map((x) => <ServiceRow key={x.id} service={x} />)}
                    </div>
                    <Button variant='secondary' block icon={Store} href='/createdeal/service'>{t('deals.newService')}</Button>
                </>
            ) : deals === null ? (
                <SkeletonCard lines={4} />
            ) : list.length === 0 ? (
                tab === 'active'
                    ? <EmptyState icon={BriefcaseBusiness} title={t('deals.emptyActive')}
                        action={<Button href='/createdeal'>{t('home.createFirst')}</Button>}>{t('deals.emptyActiveText')}</EmptyState>
                    : <EmptyState icon={Archive} title={t('deals.emptyClosed')}>{t('deals.emptyClosedText')}</EmptyState>
            ) : (
                <div className='ui-list'>
                    {list.map((d) => <DealRow key={d.id} deal={d} attention={tab === 'active' ? attentionFor(d, now) : null} />)}
                </div>
            )}
        </div>
    );
}
