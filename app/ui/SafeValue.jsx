'use client'
// A delivery field value / a link from a statement. ONLY an http(s) link is clickable: everything else (tracking number,
// javascript:... etc.) is plain text, otherwise a javascript: link would run foreign code on tap.
// Links open in the external browser via Telegram (openLink).
import { ArrowUpRight } from 'lucide-react';
import { openExternalLink } from '../lib/telegram';

export default function SafeValue({ value }) {
    if (/^https?:\/\//i.test(value || '')) {
        return (
            <a className='ui-link' href={value} target='_blank' rel='noreferrer noopener'
                onClick={(e) => { e.preventDefault(); openExternalLink(value); }}>
                <span className='ui-link__text'>{value}</span>
                <ArrowUpRight size={13} aria-hidden='true' />
            </a>
        );
    }
    return <span className='ui-break'>{value}</span>;
}
