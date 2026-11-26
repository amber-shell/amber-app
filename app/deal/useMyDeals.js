'use client'
// My deals (GET /api/deals/my) - for the home screen and the list. Refresh themselves on socket (re)connect
// and on the deal_updated event of any deal.
import { useCallback, useEffect, useState } from 'react';
import { useWebSocket } from '../context/WebSocketContext';
import { getTelegramInitData } from '../utils/telegram';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export function useMyDeals() {
    const { lastMessage, isConnected } = useWebSocket();
    const [deals, setDeals] = useState(null);   // null - still loading
    const [error, setError] = useState(null);

    const load = useCallback(async () => {
        const initData = getTelegramInitData();
        if (!initData) { setDeals([]); return; }
        try {
            const r = await fetch(`${API_URL}/api/deals/my`, {
                headers: { 'Authorization': `Bearer ${initData}`, 'ngrok-skip-browser-warning': 'true' },
            });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            setDeals((await r.json()).deals || []);
            setError(null);
        } catch (e) {
            setError(e.message);
            setDeals((prev) => prev ?? []);
        }
    }, []);

    useEffect(() => { load(); }, [load]);
    useEffect(() => { if (isConnected) load(); }, [isConnected, load]);
    useEffect(() => { if (lastMessage?.event === 'deal_updated') load(); }, [lastMessage, load]);

    return { deals, error, reload: load };
}

// Money held in escrows (deals after the deposit and before closing)
export const ESCROW_STATUSES = new Set(['funded', 'in_progress', 'refund_requested', 'submitted', 'disputed', 'releasing', 'refunding']);
export const CLOSED_STATUSES = new Set(['completed', 'refunded', 'cancelled']);

// Sum of money strings without float errors: in integer millionths (USDT has 6 decimals)
export function sumAmounts(values) {
    const units = values.reduce((acc, v) => acc + Math.round(Number(v || 0) * 1e6), 0);
    return String(units / 1e6);
}
