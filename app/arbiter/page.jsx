'use client'
// Arbitration: open disputes (oldest first) and the latest resolved. Visible to arbiters only.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import Tabs from '../ui/Tabs';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Skeleton';
import { formatAmount } from '../ui/Amount';
import { getTelegramInitData } from '../utils/telegram';
import { useWebSocket } from '../context/WebSocketContext';
import { formatDateShort, timeLeft, useNow } from '../lib/format';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const RESULT = {
    releasing: 'arbiter.forExecutorPending', completed: 'arbiter.forExecutor',
    refunding: 'arbiter.forCustomerPending', refunded: 'arbiter.forCustomer',
};

function DisputeRow({ d, now }) {
    const handler = d.arbiter ? (d.arbiter.is_me ? t('arbiter.you') : d.arbiter.name || t('arbiter.anotherArbiter')) : null;
    const open = d.status === 'disputed';
    const left = open && d.deadline ? timeLeft(d.deadline, now) : null;
    return (
        <Link href={`/deals/${d.id}`} className='dispute-row' onClick={() => haptic.select()}>
            <div className='row-between'>
                <span className='mono muted' style={{ fontSize: 12 }}>{d.number}</span>
                {open && (
                    <span className='ui-pill ui-pill--sm' data-tone={handler ? 'indigo' : 'red'}>
                        {handler ? t('arbiter.inWork', { name: handler }) : t('arbiter.notAssigned')}
                    </span>
                )}
            </div>
            <div className='row-between' style={{ alignItems: 'baseline' }}>
                <span className='dispute-row__title'>{d.title}</span>
                <span className='mono' style={{ fontSize: 15 }}>{formatAmount(d.amount)}</span>
            </div>
            {open ? (
                <div className='stack' style={{ gap: 2 }}>
                    <span className='ui-list__sub'>{t('arbiter.openedBy', { side: d.opened_by === 'staff' ? t('arbiter.staffSide') : d.opened_by === 'executor' ? t('deal.executor').toLowerCase() : t('deal.customer').toLowerCase(), date: formatDateShort(d.opened_at) })}</span>
                    {d.deadline && (
                        <span className={`ui-list__sub${left?.overdue ? ' danger' : ''}`}>
                            {t('arbiter.reviewUntil', { date: formatDateShort(d.deadline) })}
                            {left && !left.overdue && <> · <span className='mono'>{t('deal.left', { time: left.text })}</span></>}
                        </span>
                    )}
                </div>
            ) : (
                <span className='ui-list__sub'>
                    {RESULT[d.status] ? t(RESULT[d.status]) : d.status} · {formatDateShort(d.status_changed_at)}{handler ? ` · ${handler}` : ''}
                </span>
            )}
            {d.is_party && <span className='ui-error'>{t('arbiter.youAreParty')}</span>}
        </Link>
    );
}

export default function Arbitration() {
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [tab, setTab] = useState('open');
    const now = useNow();
    const { lastMessage, isConnected } = useWebSocket();

    const load = useCallback(async () => {
        try {
            const r = await fetch(`${API_URL}/api/arbiter/disputes`, {
                headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
            });
            if (r.status === 403) throw new Error(t('arbiter.arbitersOnly'));
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            setData(await r.json());
            setError(null);
        } catch (e) {
            setError(e.message);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { if (isConnected) load(); }, [isConnected, load]);
    useEffect(() => { if (lastMessage?.event === 'deal_updated') load(); }, [lastMessage, load]);

    const list = data ? (tab === 'open' ? data.open : data.resolved) : [];
    return (
        <div className='page'>
            <h1 className='page-title'>{t('arbiter.title')}</h1>
            {error && !data ? <EmptyState icon={Scale} title={error} /> : (
                <>
                    <Tabs label={t('arbiter.title')} value={tab} onChange={setTab} items={[
                        { value: 'open', label: t('arbiter.open'), count: data ? data.open.length : undefined },
                        { value: 'resolved', label: t('arbiter.resolved'), count: data ? data.resolved.length : undefined },
                    ]} />
                    {!data ? <SkeletonCard lines={3} /> : list.length === 0 ? (
                        tab === 'open'
                            ? <EmptyState icon={Scale} title={t('arbiter.emptyOpen')}>{t('arbiter.emptyOpenText')}</EmptyState>
                            : <EmptyState icon={Scale} title={t('arbiter.emptyResolved')} />
                    ) : (
                        <div className='stack' style={{ gap: 10 }}>
                            {list.map((d) => <DisputeRow key={d.id} d={d} now={now} />)}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
