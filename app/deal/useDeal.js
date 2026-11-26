'use client'
// Loading the deal and acting on it. The screen refreshes itself: on socket (re)connect and on this deal's
// deal_updated event. After any action (success or error) the real state is reread from the server.
import { useCallback, useEffect, useState } from 'react';
import { useWebSocket } from '../context/WebSocketContext';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, haptic } from '../lib/telegram';
import { hasT, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

function headers() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getTelegramInitData()}`,
        'ngrok-skip-browser-warning': 'true',
    };
}

// Backend error code -> readable text (FastAPI returns 422 as an array - a generic text is shown)
export function errorMessage(detail) {
    if (typeof detail === 'string') return hasT(`errors.${detail}`) ? t(`errors.${detail}`) : detail;
    return t('common.errorGeneric');
}

export function useDeal(dealId) {
    const { lastMessage, isConnected } = useWebSocket();
    const [deal, setDeal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);   // { status, message }
    const [acting, setActing] = useState(null); // which action is running

    const fetchDeal = useCallback(async () => {
        if (!dealId) return;
        try {
            const r = await fetch(`${API_URL}/api/deals/${dealId}`, { headers: headers() });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                setError({ status: r.status, message: errorMessage(data.detail), code: data.detail });
                return;
            }
            setDeal(await r.json());
            setError(null);
        } catch {
            setError({ status: 0, message: t('common.errorGeneric') });
        } finally {
            setLoading(false);
        }
    }, [dealId]);

    useEffect(() => { fetchDeal(); }, [fetchDeal]);
    useEffect(() => { if (isConnected) fetchDeal(); }, [isConnected, fetchDeal]);
    useEffect(() => {
        if (lastMessage?.event === 'deal_updated' && String(lastMessage.deal_id) === String(dealId)) fetchDeal();
    }, [lastMessage, dealId, fetchDeal]);

    // POST /api/deals/{id}/{action}. true - success (the sheet closes on it).
    const doAction = useCallback(async (action, body = {}) => {
        if (acting) return false;
        setActing(action);
        let ok = false;
        try {
            const r = await fetch(`${API_URL}/api/deals/${dealId}/${action}`, {
                method: 'POST', headers: headers(), body: JSON.stringify(body),
            });
            if (!r.ok) {
                const data = await r.json().catch(() => ({}));
                throw new Error(errorMessage(data.detail));
            }
            ok = true;
            haptic.notify('success');
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message || t('common.errorGeneric'));
        } finally {
            setActing(null);
            fetchDeal();
        }
        return ok;
    }, [acting, dealId, fetchDeal]);

    // DEV: simulated deposit (simulate) and the "time machine" (dev environment only; the backend requires ENV=dev)
    const devFund = useCallback(async () => {
        await fetch(`${API_URL}/api/dev/deals/${dealId}/fund`, { method: 'POST', headers: headers() });
        fetchDeal();
    }, [dealId, fetchDeal]);
    const devShift = useCallback(async (hours) => {
        await fetch(`${API_URL}/api/dev/deals/${dealId}/shift`, {
            method: 'POST', headers: headers(), body: JSON.stringify({ hours }),
        });
        fetchDeal();
    }, [dealId, fetchDeal]);

    return { deal, loading, error, acting, doAction, refetch: fetchDeal, devFund, devShift };
}

// List of arbiters for "Hand over the case" (owner only)
export async function fetchArbiters() {
    try {
        const r = await fetch(`${API_URL}/api/admin/arbiters`, { headers: headers() });
        return r.ok ? ((await r.json()).arbiters || []) : [];
    } catch {
        return [];
    }
}
