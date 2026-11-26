'use client'
// "The other party writes the terms" - a personal invite link (addressed deal). The counterpart opens it, fills in
// the terms and creates a deal addressed only to you; you accept the terms - and the deal is immediately "Accepted".
// "How it works" - four steps with icons, the full text - behind "?".
import { BellRing, CircleCheck, PenLine, Route, Send } from 'lucide-react';
import Card from '../../ui/Card';
import HelpTip from '../../ui/HelpTip';
import SectionHead from '../../ui/SectionHead';
import InviteCard from '../../deal/InviteCard';
import { t, tl } from '../../i18n';

const STEPS = [[Send, 'amber'], [PenLine, 'indigo'], [BellRing, 'blue'], [CircleCheck, 'green']];

export default function InvitePage() {
    return (
        <div className='page create-page'>
            <div className='stack' style={{ gap: 4 }}>
                <h1 className='page-title'>{t('create.choose.otherTitle')}</h1>
                <span className='muted' style={{ fontSize: 15, lineHeight: '22px' }}>{t('invite.subtitle')}</span>
            </div>
            <InviteCard />
            <Card className='fx-rise' style={{ '--i': 1 }}>
                <div className='stack' style={{ gap: 14 }}>
                    <SectionHead icon={Route} tone='neutral' title={t('invite.howTitle')} aside={(
                        <HelpTip title={t('invite.howTitle')}>
                            <ol className='prohibited-list'>{tl('invite.how').map((x, i) => <li key={i}>{x}</li>)}</ol>
                        </HelpTip>
                    )} />
                    <ol className='vsteps'>
                        {tl('invite.steps').map((text, i) => {
                            const [Icon, tone] = STEPS[i] || STEPS[0];
                            return (
                                <li key={i} className='vsteps__item'>
                                    <span className='ui-icon-tile fx-pop' data-tone={tone} style={{ '--i': i + 1 }}>
                                        <Icon size={18} aria-hidden='true' />
                                    </span>
                                    <span className='vsteps__text'>{text}</span>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            </Card>
        </div>
    );
}
