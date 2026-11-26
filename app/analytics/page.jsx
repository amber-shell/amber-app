'use client'
// Analytics. Visible to the analyst and the owner (server: 403 analyst_only).
// Data - GET /api/analytics/report (app/analytics_report.py): aggregate numbers only, no personal data.
// Top to bottom: period (presets + bucket) -> "Now" -> revenue for the period -> dynamics of one chosen metric
// (bars + table) -> funnel -> money -> TON costs -> users and online per day -> deal kinds ->
// disputes and risks -> sources -> services. Revenue in USDT and gas in TON are separate, without exchange-rate conversion.
// When the period changes, the previous charts stay (semi-transparent) while the new ones load.
// "Export to Excel" - the same report for the same period as an .xlsx file, the bot sends it to the chat.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChartColumn, FileSpreadsheet, RefreshCw, Table2 } from 'lucide-react';
import Card from '../ui/Card';
import Button from '../ui/Button';
import Tabs from '../ui/Tabs';
import Chips from '../ui/Chips';
import HelpTip from '../ui/HelpTip';
import EmptyState from '../ui/EmptyState';
import { SkeletonCard } from '../ui/Skeleton';
import { ColumnChart, LineChart, BarList } from './charts';
import { getTelegramInitData } from '../utils/telegram';
import { alertDialog, haptic, localGet, localSet } from '../lib/telegram';
import { errorMessage } from '../deal/useDeal';
import { locale, t } from '../i18n';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const PREF_KEY = 'ambershell_analytics';
const PRESETS = { '7': { days: 7, bucket: 'day' }, '30': { days: 30, bucket: 'day' },
    '90': { days: 90, bucket: 'week' }, '365': { days: 365, bucket: 'month' } };

// ---------- formatting ----------
const num = (v) => Number(v) || 0;

function fmtCount(v, axis) {
    const n = num(v);
    if (axis && Math.abs(n) >= 10000) return new Intl.NumberFormat(locale(), { notation: 'compact' }).format(n);
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(n);
}

function fmtUsdt(v, axis) {
    const n = num(v);
    if (Math.abs(n) >= 10000 || (axis && Math.abs(n) >= 1000)) {
        return new Intl.NumberFormat(locale(), { notation: 'compact', maximumFractionDigits: 1 }).format(n);
    }
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(n);
}

function fmtTon(v) {
    const n = num(v);
    return new Intl.NumberFormat(locale(), { maximumFractionDigits: Math.abs(n) < 1 ? 3 : 2 }).format(n);
}

function bucketLabel(iso, bucket) {
    const d = new Date(`${iso}T00:00:00Z`);
    const opts = bucket === 'month' ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
        : { day: 'numeric', month: 'short', timeZone: 'UTC' };
    return new Intl.DateTimeFormat(locale(), opts).format(d);
}

const timeFmt = (d) => new Intl.DateTimeFormat(locale(), { hour: '2-digit', minute: '2-digit' }).format(d);

function isoDay(d) {
    return d.toISOString().slice(0, 10);
}

// Period bounds for a preset: the last N days in UTC, including today (the server computes the same way)
function periodOf(prefs) {
    const preset = PRESETS[prefs.preset] || PRESETS['30'];
    const to = new Date();
    const from = new Date(to.getTime() - (preset.days - 1) * 86400000);
    return { from: isoDay(from), to: isoDay(to), bucket: prefs.bucket };
}

function loadPrefs() {
    try { return { preset: '30', bucket: 'day', metric: 'revenue', ...JSON.parse(localGet(PREF_KEY) || '{}') }; } catch {
        return { preset: '30', bucket: 'day', metric: 'revenue' };
    }
}

// Metrics for the "Dynamics" chart: series, total for the period and format
const METRICS = [
    { key: 'revenue', get: (r) => r.money.revenue, total: (r) => r.money.totals.revenue, fmt: fmtUsdt, unit: 'USDT' },
    { key: 'deposits', get: (r) => r.money.deposits, total: (r) => r.money.totals.deposits, fmt: fmtUsdt, unit: 'USDT' },
    { key: 'deals', get: (r) => r.deals.created, total: (r) => r.deals.created_total, fmt: fmtCount },
    { key: 'completed', get: (r) => r.deals.completed, total: (r) => r.deals.totals.completed, fmt: fmtCount },
    { key: 'new_users', get: (r) => r.users.new, total: (r) => r.users.new_total, fmt: fmtCount },
    { key: 'active', get: (r) => r.users.active, total: (r) => r.users.active_total, fmt: fmtCount },
    { key: 'online', get: (r) => r.online.max, total: (r) => Math.max(0, ...r.online.max), fmt: fmtCount },
    { key: 'gas', get: (r) => r.costs.gas, total: (r) => r.costs.totals.gas, fmt: fmtTon, unit: 'TON' },
];

// ---------- pieces ----------
function Stat({ label, value, unit, sub, help }) {
    return (
        <div className='an-stat'>
            <span className='an-stat__label'>{label}{help}</span>
            <span className='an-stat__value'>{value}{unit && <span className='an-stat__unit'> {unit}</span>}</span>
            {sub && <span className='an-stat__sub'>{sub}</span>}
        </div>
    );
}

function Section({ title, help, aside, children }) {
    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <div className='row-between'>
                    <span className='caps'>{title}</span>
                    {aside || (help && <HelpTip title={title}><p>{help}</p></HelpTip>)}
                </div>
                {children}
            </div>
        </Card>
    );
}

function Rows({ rows }) {
    return (
        <div className='money-table'>
            {rows.filter(Boolean).map(([label, value, total]) => (
                <div key={label} className={total ? 'is-total' : undefined}><span>{label}</span><span className='mono'>{value}</span></div>
            ))}
        </div>
    );
}

export default function AnalyticsPage() {
    const [prefs, setPrefs] = useState(loadPrefs);
    const [report, setReport] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);
    const [showTable, setShowTable] = useState(false);
    const [exporting, setExporting] = useState(false);

    const exportXlsx = async () => {
        setExporting(true);
        try {
            const p = periodOf(prefs);
            const r = await fetch(`${API_URL}/api/analytics/export`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getTelegramInitData()}`,
                    'ngrok-skip-browser-warning': 'true' },
                body: JSON.stringify({ date_from: p.from, date_to: p.to, bucket: p.bucket }),
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(errorMessage(data.detail));
            haptic.notify('success');
            await alertDialog(t('analytics.exportSent'));
        } catch (e) {
            haptic.notify('error');
            await alertDialog(e.message || t('common.errorGeneric'));
        } finally {
            setExporting(false);
        }
    };

    const setPref = (patch) => setPrefs((p) => {
        const next = { ...p, ...patch };
        localSet(PREF_KEY, JSON.stringify(next));
        return next;
    });

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const q = new URLSearchParams(periodOf(prefs));
            const r = await fetch(`${API_URL}/api/analytics/report?${q}`, {
                headers: { 'Authorization': `Bearer ${getTelegramInitData()}`, 'ngrok-skip-browser-warning': 'true' },
            });
            const data = await r.json().catch(() => ({}));
            if (!r.ok) { setError(typeof data.detail === 'string' ? data.detail : 'generic'); return; }
            setError(null);
            setReport(data);
        } catch {
            setError('generic');
        } finally {
            setLoading(false);
        }
    }, [prefs.preset, prefs.bucket]);
    useEffect(() => { load(); }, [load]);

    const metric = METRICS.find((m) => m.key === prefs.metric) || METRICS[0];
    const series = useMemo(() => (report ? metric.get(report).map(num) : []), [report, metric]);
    const labels = useMemo(() => (report ? report.labels.map((d) => bucketLabel(d, report.period.bucket)) : []),
        [report]);

    if (error === 'analyst_only') {
        return <div className='page'><EmptyState icon={ChartColumn} title={t('analytics.title')}>{t('analytics.noAccess')}</EmptyState></div>;
    }
    if (!report) {
        return (
            <div className='page'>
                <h1 className='page-title'>{t('analytics.title')}</h1>
                {error ? <EmptyState icon={ChartColumn} title={t('common.errorGeneric')} /> : <><SkeletonCard lines={3} /><SkeletonCard lines={6} /></>}
            </div>
        );
    }

    const r = report;
    const now = r.now;
    const funnel = r.deals.funnel;
    const created = Math.max(1, funnel.created);
    const pct = (n) => `${Math.round(n / created * 100)}%`;
    const presetDays = (PRESETS[prefs.preset] || PRESETS['30']).days;

    return (
        <div className={`page analytics${loading ? ' is-loading' : ''}`}>
            <div className='row-between'>
                <div className='stack' style={{ gap: 2 }}>
                    <h1 className='page-title'>{t('analytics.title')}</h1>
                    <span className='ui-hint'>{t('analytics.updated', { time: timeFmt(new Date(r.generated_at)) })}</span>
                </div>
                <button type='button' className='ui-icon-btn' aria-label={t('analytics.refresh')}
                    onClick={() => { haptic.select(); load(); }}>
                    <RefreshCw size={18} aria-hidden='true' />
                </button>
            </div>

            {/* Period - one row above all cards: everything below is computed for it */}
            <div className='stack' style={{ gap: 8 }}>
                <Chips label={t('analytics.period')} value={prefs.preset} onChange={(v) => setPref({ preset: v, bucket: PRESETS[v].bucket })}
                    items={Object.keys(PRESETS).map((k) => ({ value: k, label: t(`analytics.preset.${k}`) }))} />
                <Tabs label={t('analytics.bucket')} value={prefs.bucket} onChange={(v) => setPref({ bucket: v })}
                    items={['day', 'week', 'month'].map((b) => ({ value: b, label: t(`analytics.bucketName.${b}`) }))} />
            </div>

            <Section title={t('analytics.nowTitle')} help={t('analytics.nowHelp')}>
                <div className='an-grid'>
                    <Stat label={t('analytics.online')} value={fmtCount(now.online)} sub={t('analytics.onlineSub')} />
                    <Stat label={t('analytics.active1d')} value={fmtCount(now.active_1d)}
                        sub={t('analytics.activeSub', { d7: fmtCount(now.active_7d), d30: fmtCount(now.active_30d) })} />
                    <Stat label={t('analytics.inEscrow')} value={fmtUsdt(now.in_escrow)} unit='USDT' sub={t('analytics.openDeals', { n: now.open_deals })} />
                    <Stat label={t('analytics.users')} value={fmtCount(now.users_total)} sub={t('analytics.openDisputes', { n: now.open_disputes })} />
                    {now.operator_balance !== null && (
                        <Stat label={t('analytics.operator')} value={fmtTon(now.operator_balance)} unit='TON'
                            sub={now.operator_days_left !== null ? t('analytics.daysLeft', { days: Math.floor(now.operator_days_left) }) : t('analytics.daysUnknown')} />
                    )}
                </div>
            </Section>

            <Card variant='hero'>
                <div className='stack' style={{ gap: 4 }}>
                    <span className='muted' style={{ fontSize: 14 }}>{t('analytics.revenueTitle', { days: presetDays })}</span>
                    <span className='an-hero'>{fmtUsdt(r.money.totals.revenue)}<span className='an-hero__unit'> USDT</span></span>
                    <span className='ui-hint'>{t('analytics.revenueSub', { n: r.deals.totals.completed, gas: fmtTon(r.costs.totals.gas) })}</span>
                </div>
            </Card>

            <Section title={t('analytics.trendTitle')} aside={(
                <button type='button' className='ui-btn ui-btn--link' aria-pressed={showTable} onClick={() => setShowTable((x) => !x)}>
                    <span className='ui-btn__label'><Table2 size={16} aria-hidden='true' />{showTable ? t('analytics.showChart') : t('analytics.showTable')}</span>
                </button>
            )}>
                <Chips label={t('analytics.metric')} value={metric.key} onChange={(v) => setPref({ metric: v })}
                    items={METRICS.map((m) => ({ value: m.key, label: t(`analytics.m.${m.key}`) }))} />
                <div className='stack' style={{ gap: 2 }}>
                    <span className='an-metric-total'>{metric.fmt(metric.total(r))}{metric.unit && <span className='an-stat__unit'> {metric.unit}</span>}</span>
                    <span className='ui-hint'>{t(`analytics.mHint.${metric.key}`)}</span>
                </div>
                {showTable ? (
                    <div className='kv'>
                        {r.labels.map((d, i) => (
                            <div key={d} className='kv__row'><span>{labels[i]}</span><span className='mono'>{metric.get(r)[i]}</span></div>
                        ))}
                    </div>
                ) : (
                    <ColumnChart labels={labels} values={series} format={(v, axis) => metric.fmt(v, axis)} title={t(`analytics.m.${metric.key}`)} />
                )}
            </Section>

            <Section title={t('analytics.funnelTitle')} help={t('analytics.funnelHelp')}>
                {funnel.created === 0 ? <span className='ui-hint'>{t('analytics.noDeals')}</span> : (
                    <BarList max={funnel.created} rows={['created', 'accepted', 'funded', 'completed'].map((k) => ({
                        key: k, label: t(`analytics.stage.${k}`), value: funnel[k], text: `${funnel[k]} · ${pct(funnel[k])}`,
                    }))} />
                )}
                {funnel.created > 0 && (
                    <span className='ui-hint'>{t('analytics.funnelLost', { cancelled: funnel.cancelled, refunded: funnel.refunded })}</span>
                )}
            </Section>

            <Section title={t('analytics.moneyTitle')} help={t('analytics.moneyHelp')}>
                <Rows rows={[
                    [t('analytics.deposits'), `${fmtUsdt(r.money.totals.deposits)} USDT`],
                    [t('analytics.payouts'), `${fmtUsdt(r.money.totals.payouts)} USDT`],
                    [t('analytics.refunds'), `${fmtUsdt(r.money.totals.refunds)} USDT`],
                    [t('analytics.avgDeposit'), `${fmtUsdt(r.money.avg_deposit)} USDT`],
                    [t('analytics.revenue'), `${fmtUsdt(r.money.totals.revenue)} USDT`, true],
                ]} />
            </Section>

            <Section title={t('analytics.costsTitle')} help={t('analytics.costsHelp')}>
                <Rows rows={[
                    [t('analytics.gasTotal'), `${fmtTon(r.costs.totals.gas)} TON`, true],
                    [t('analytics.batteries', { n: r.costs.batteries_count }), `${fmtTon(r.costs.totals.batteries)} TON`],
                    r.costs.gas_topups_count > 0 && [t('analytics.gasTopups', { n: r.costs.gas_topups_count }), `${fmtTon(r.costs.totals.gas_topups)} TON`],
                    r.costs.per_completed_deal && [t('analytics.gasPerDeal'), `${fmtTon(r.costs.per_completed_deal)} TON`],
                    [t('analytics.topups'), `${fmtTon(r.costs.totals.topups)} TON`],
                ]} />
                <span className='ui-hint'>{r.costs.synced_at
                    ? t('analytics.gasSynced', { time: timeFmt(new Date(r.costs.synced_at)) }) : t('analytics.gasNotSynced')}</span>
            </Section>

            <Section title={t('analytics.usersTitle')}>
                <Rows rows={[
                    [t('analytics.newUsers'), fmtCount(r.users.new_total)],
                    [t('analytics.activeUsers'), fmtCount(r.users.active_total)],
                    [t('analytics.totalUsers'), fmtCount(r.users.total_end)],
                ]} />
                <div className='stack' style={{ gap: 6 }}>
                    <span className='ui-label'>{t('analytics.online24')}</span>
                    {r.online.last24h.length === 0 ? <span className='ui-hint'>{t('analytics.noOnline')}</span> : (
                        <LineChart title={t('analytics.online24')} format={(v) => fmtCount(v)} formatTime={timeFmt}
                            points={r.online.last24h.map((p) => ({ t: new Date(p.at), v: p.users,
                                sub: t('analytics.peak', { n: p.peak }) }))} />
                    )}
                </div>
            </Section>

            <Section title={t('analytics.kindsTitle')}>
                <BarList rows={['customer', 'invoice', 'addressed', 'service'].map((k) => ({
                    key: k, label: t(`analytics.kind.${k}`), value: r.deals.by_kind[k] }))} />
            </Section>

            <Section title={t('analytics.riskTitle')} help={t('analytics.riskHelp')}>
                <Rows rows={[
                    [t('analytics.disputesOpened'), r.disputes.opened_total],
                    [t('analytics.disputesResolved'), t('analytics.disputesSplit', {
                        executor: r.disputes.resolved_executor, customer: r.disputes.resolved_customer })],
                    [t('analytics.amlRed'), r.risk.aml_red],
                    [t('analytics.amlYellow'), r.risk.aml_yellow],
                    [t('analytics.payoutReview'), t('analytics.payoutReviewSplit', { n: r.risk.payout_review, rejected: r.risk.payout_rejected })],
                    [t('analytics.prohibited'), r.risk.prohibited_words + r.risk.prohibited_words_severe],
                ]} />
            </Section>

            <Section title={t('analytics.sourcesTitle')} help={t('analytics.sourcesHelp')}>
                {r.sources.by_source.length === 0 ? <span className='ui-hint'>{t('analytics.noUsers')}</span> : (
                    <BarList rows={r.sources.by_source.map((s) => ({ key: s.source, label: s.source === 'other' ? t('analytics.sourceOther') : t(`analytics.source.${s.source}`), value: s.users }))} />
                )}
                {r.sources.labels.length > 0 && (
                    <div className='stack' style={{ gap: 6 }}>
                        <span className='ui-label'>{t('analytics.labelsTitle')}</span>
                        <BarList rows={r.sources.labels.map((s) => ({ key: s.label, label: s.label, value: s.users }))} />
                    </div>
                )}
            </Section>

            <Section title={t('analytics.servicesTitle')}>
                <Rows rows={[
                    [t('analytics.servicesActive'), r.services.active],
                    [t('analytics.serviceOrders'), t('analytics.serviceOrdersSplit', { n: r.services.orders, confirmed: r.services.orders_confirmed })],
                ]} />
            </Section>

            <Card>
                <div className='stack' style={{ gap: 10 }}>
                    <Button variant='secondary' block icon={FileSpreadsheet} loading={exporting} onClick={exportXlsx}>
                        {t('analytics.export')}
                    </Button>
                    <span className='ui-hint'>{t('analytics.exportHint')}</span>
                </div>
            </Card>

            <span className='ui-hint' style={{ textAlign: 'center' }}>{t('analytics.privacy')}</span>
        </div>
    );
}
