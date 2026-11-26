'use client'
// The bottom menu is the same for everyone, 5 slots: Home - Deals - "+" (new deal) - Feed - Profile.
// Staff sections (Control, Arbitration) are not separate icons (they would not fit) but a block on Home and in Profile;
// the red badge on "Home" - how many cases await the staff member (open problems + disputes nobody has taken).
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, BriefcaseBusiness, House, Plus, UserRound } from 'lucide-react';
import { useMe } from '../providers/MeProvider';
import { haptic } from '../lib/telegram';
import { t } from '../i18n';

function NavItem({ href, icon: Icon, label, active, badge }) {
    return (
        <Link href={href} className='ui-nav__item' aria-current={active ? 'page' : undefined} onClick={() => haptic.select()}>
            <Icon size={22} strokeWidth={2} aria-hidden='true' />
            {badge > 0 && (
                <span className='ui-badge' aria-label={t('nav.attention', { n: badge })}>{badge > 99 ? '99+' : badge}</span>
            )}
            {label}
        </Link>
    );
}

export default function BottomNav() {
    const pathname = usePathname() || '/';
    const { me } = useMe();
    const staffBadge = (me?.open_incidents || 0) + (me?.unassigned_disputes || 0);

    return (
        <nav className='ui-nav' aria-label={t('common.mainNav')}>
            <div className='ui-nav__inner'>
                <NavItem href='/' icon={House} label={t('nav.home')} active={pathname === '/'} badge={staffBadge} />
                <NavItem href='/deals' icon={BriefcaseBusiness} label={t('nav.deals')} active={pathname === '/deals'} />
                <div className='ui-nav__plus-wrap'>
                    <Link href='/createdeal' className='ui-nav__plus' aria-label={t('nav.newDeal')} onClick={() => haptic.impact('medium')}>
                        <Plus size={24} strokeWidth={2.4} aria-hidden='true' />
                    </Link>
                </div>
                <NavItem href='/activity' icon={Activity} label={t('nav.activity')} active={pathname === '/activity'} />
                <NavItem href='/profile' icon={UserRound} label={t('nav.profile')} active={pathname === '/profile'} />
            </div>
        </nav>
    );
}
