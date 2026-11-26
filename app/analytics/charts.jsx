'use client'
// Business analytics: own SVG charts without libraries.
// Rules: one color per series (amber, light/dark - own shades, contrast-checked,
// --viz-mark in analytics.css); bars <= 24px, 4px rounding only at the data end, square at zero; line 2px;
// grid - thin solid lines; a value label - only at the maximum (the rest - tooltip and table); tooltip
// on hover/tap and from the keyboard (arrows), text - only in text colors; negative values (gas per day
// when more came back than went out) go down from zero.
import { useEffect, useMemo, useRef, useState } from 'react';

const H = 180;              // chart area height
const PAD = { top: 18, right: 8, bottom: 22, left: 40 };

function useWidth() {
    const ref = useRef(null);
    const [w, setW] = useState(0);
    useEffect(() => {
        if (!ref.current) return undefined;
        const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
        ro.observe(ref.current);
        return () => ro.disconnect();
    }, []);
    return [ref, w];
}

// "Nice" axis bounds: 0...max with a 1/2/5 x 10^n step
function niceScale(min, max, ticks = 4) {
    const lo = Math.min(0, min);
    const hi = Math.max(0, max);
    if (hi === lo) return { lo: 0, hi: 1, step: 1 };
    const raw = (hi - lo) / ticks;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}

// Bar path: 4px rounding at the data end, a right angle at zero
function barPath(x, w, y0, y1) {
    const up = y1 < y0;
    const h = Math.abs(y1 - y0);
    if (h < 0.5) return '';
    const r = Math.min(4, w / 2, h);
    if (up) {
        return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
    }
    return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

function Tooltip({ x, width, title, value, sub }) {
    // The value is primary, the label secondary; does not overflow the edges
    const left = Math.max(0, Math.min(x - 70, width - 140));
    return (
        <div className='viz-tip' style={{ left }} role='status'>
            <span className='viz-tip__value mono'>{value}</span>
            <span className='viz-tip__label'>{title}</span>
            {sub && <span className='viz-tip__label'>{sub}</span>}
        </div>
    );
}

/**
 * Bars by interval. labels - interval labels (already formatted), values - numbers,
 * format(v) - how to show a number, title - for screen readers.
 */
export function ColumnChart({ labels, values, format, title }) {
    const [ref, width] = useWidth();
    const [active, setActive] = useState(null);
    const n = values.length;
    const { lo, hi, step } = useMemo(() => niceScale(Math.min(...values, 0), Math.max(...values, 0)), [values]);
    const innerW = Math.max(0, width - PAD.left - PAD.right);
    const band = n ? innerW / n : 0;
    const barW = Math.max(2, Math.min(24, band - 2));   // <= 24px, a background-colored gap between neighbours
    const y = (v) => PAD.top + (hi - v) / (hi - lo) * (H - PAD.top - PAD.bottom);
    const y0 = y(0);
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
    const maxI = values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
    const xLabels = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1];

    const pick = (clientX) => {
        const box = ref.current.getBoundingClientRect();
        const i = Math.floor((clientX - box.left - PAD.left) / band);
        setActive(i >= 0 && i < n ? i : null);
    };
    const onKey = (e) => {
        if (e.key === 'ArrowRight') setActive((i) => Math.min(n - 1, (i ?? -1) + 1));
        else if (e.key === 'ArrowLeft') setActive((i) => Math.max(0, (i ?? n) - 1));
        else return;
        e.preventDefault();
    };

    return (
        <div className='viz' ref={ref}>
            {width > 0 && (
                <svg width={width} height={H} role='img' aria-label={title} tabIndex={0}
                    onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)}
                    onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
                    onKeyDown={onKey} onBlur={() => setActive(null)}>
                    {ticks.map((v) => (
                        <g key={v}>
                            <line className='viz-grid' x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
                            <text className='viz-axis' x={PAD.left - 6} y={y(v) + 4} textAnchor='end'>{format(v, true)}</text>
                        </g>
                    ))}
                    {values.map((v, i) => {
                        const x = PAD.left + i * band + (band - barW) / 2;
                        return (
                            <path key={i} d={barPath(x, barW, y0, y(v))}
                                className={`viz-bar${active === i ? ' is-active' : ''}${active !== null && active !== i ? ' is-dim' : ''}`} />
                        );
                    })}
                    <line className='viz-baseline' x1={PAD.left} x2={width - PAD.right} y1={y0} y2={y0} />
                    {values[maxI] > 0 && active === null && (
                        <text className='viz-label' x={PAD.left + maxI * band + band / 2} y={y(values[maxI]) - 5}
                            textAnchor={maxI === 0 ? 'start' : maxI === n - 1 ? 'end' : 'middle'}>{format(values[maxI])}</text>
                    )}
                    {xLabels.map((i) => (
                        <text key={i} className='viz-axis' x={PAD.left + i * band + band / 2} y={H - 6}
                            textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}>{labels[i]}</text>
                    ))}
                </svg>
            )}
            {active !== null && (
                <Tooltip x={PAD.left + active * band + band / 2} width={width} title={labels[active]} value={format(values[active])} />
            )}
        </div>
    );
}

/** Time line (online per day): points = [{t: Date, v, sub}] - with a crosshair and a tooltip. */
export function LineChart({ points, format, formatTime, title }) {
    const [ref, width] = useWidth();
    const [active, setActive] = useState(null);
    const n = points.length;
    const max = Math.max(1, ...points.map((p) => p.v));
    const { hi, step } = niceScale(0, max, 3);
    const innerW = Math.max(0, width - PAD.left - PAD.right);
    const t0 = n ? points[0].t.getTime() : 0;
    const t1 = n ? points[n - 1].t.getTime() : 1;
    const x = (t) => PAD.left + (t1 === t0 ? innerW / 2 : (t.getTime() - t0) / (t1 - t0) * innerW);
    const y = (v) => PAD.top + (hi - v) / hi * (H - PAD.top - PAD.bottom);
    const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    const area = n ? `${line}L${x(points[n - 1].t)},${y(0)}L${x(points[0].t)},${y(0)}Z` : '';
    const ticks = [];
    for (let v = 0; v <= hi + step / 2; v += step) ticks.push(v);

    const pick = (clientX) => {
        const box = ref.current.getBoundingClientRect();
        const px = clientX - box.left;
        let best = null;
        points.forEach((p, i) => { if (best === null || Math.abs(x(p.t) - px) < Math.abs(x(points[best].t) - px)) best = i; });
        setActive(best);
    };
    const onKey = (e) => {
        if (e.key === 'ArrowRight') setActive((i) => Math.min(n - 1, (i ?? -1) + 1));
        else if (e.key === 'ArrowLeft') setActive((i) => Math.max(0, (i ?? n) - 1));
        else return;
        e.preventDefault();
    };
    const a = active !== null ? points[active] : null;

    return (
        <div className='viz' ref={ref}>
            {width > 0 && n > 0 && (
                <svg width={width} height={H} role='img' aria-label={title} tabIndex={0}
                    onPointerMove={(e) => pick(e.clientX)} onPointerDown={(e) => pick(e.clientX)}
                    onPointerLeave={(e) => { if (e.pointerType === 'mouse') setActive(null); }}
                    onKeyDown={onKey} onBlur={() => setActive(null)}>
                    {ticks.map((v) => (
                        <g key={v}>
                            <line className='viz-grid' x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
                            <text className='viz-axis' x={PAD.left - 6} y={y(v) + 4} textAnchor='end'>{format(v)}</text>
                        </g>
                    ))}
                    <path className='viz-area' d={area} />
                    <path className='viz-line' d={line} />
                    {a && <line className='viz-cross' x1={x(a.t)} x2={x(a.t)} y1={PAD.top} y2={y(0)} />}
                    {a && <circle className='viz-dot' cx={x(a.t)} cy={y(a.v)} r={4} />}
                    {!a && <circle className='viz-dot' cx={x(points[n - 1].t)} cy={y(points[n - 1].v)} r={4} />}
                    <text className='viz-axis' x={PAD.left} y={H - 6} textAnchor='start'>{formatTime(points[0].t)}</text>
                    <text className='viz-axis' x={width - PAD.right} y={H - 6} textAnchor='end'>{formatTime(points[n - 1].t)}</text>
                </svg>
            )}
            {a && <Tooltip x={x(a.t)} width={width} title={formatTime(a.t)} value={format(a.v)} sub={a.sub} />}
        </div>
    );
}

/** Horizontal bars by row: rows = [{key, label, value, text}], one color; width - relative to the maximum. */
export function BarList({ rows, max }) {
    const top = max ?? Math.max(1, ...rows.map((r) => r.value));
    return (
        <ul className='viz-list'>
            {rows.map((r) => (
                <li key={r.key} className='viz-list__row'>
                    <span className='viz-list__label'>{r.label}</span>
                    <span className='viz-list__value mono'>{r.text ?? r.value}</span>
                    <span className='viz-list__track' aria-hidden='true'>
                        <span className='viz-list__fill' style={{ width: `${top ? Math.max(r.value ? 2 : 0, r.value / top * 100) : 0}%` }} />
                    </span>
                </li>
            ))}
        </ul>
    );
}
