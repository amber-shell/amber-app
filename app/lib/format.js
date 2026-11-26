'use client'
// Dates and countdowns. Dates from the backend are ISO in UTC (with "Z"): the time zone - the device's, the language -
// the interface's (locale()).
import { useEffect, useState } from 'react';
import { locale, t } from '../i18n';

// "28 Nov, 14:00"
export function formatDateShort(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

// "28 Nov 2026"
export function formatDay(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

// Time left: { text: '5d 14h' | '3h 20m' | '12m' (localised in Russian), overdue }. now - from useNow so the countdown ticks.
export function timeLeft(iso, now = Date.now()) {
    if (!iso) return null;
    const ms = new Date(iso).getTime() - now;
    const [d, h, m] = [t('time.d'), t('time.h'), t('time.m')];
    if (ms <= 0) return { text: `0${m}`, overdue: true };
    const minutes = Math.floor(ms / 60000);
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    if (days > 0) return { text: `${days}${d} ${hours}${h}`, overdue: false };
    if (hours > 0) return { text: `${hours}${h} ${mins}${m}`, overdue: false };
    return { text: `${Math.max(mins, 1)}${m}`, overdue: false };
}

// Current time, updated once per interval (a minute by default): for countdowns that tick by themselves
export function useNow(intervalMs = 60000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(timer);
    }, [intervalMs]);
    return now;
}

// Display name: @username or the name
export function personName(user) {
    if (!user) return '';
    return user.username ? `@${user.username}` : (user.first_name || 'Telegram');
}
