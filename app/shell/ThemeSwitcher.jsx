'use client'
// Theme switcher: System (as in Telegram) / Light / Dark. The choice is stored in the Telegram cloud.
import { Monitor, Moon, Palette, Sun } from 'lucide-react';
import SectionHead from '../ui/SectionHead';
import { useTheme } from '../providers/ThemeProvider';
import Tabs from '../ui/Tabs';
import Card from '../ui/Card';
import { t } from '../i18n';

export default function ThemeSwitcher() {
    const { pref, setPref } = useTheme();
    return (
        <Card>
            <div className='stack' style={{ gap: 12 }}>
                <SectionHead icon={Palette} tone='indigo' title={t('theme.title')} />
                <Tabs label={t('theme.title')} value={pref} onChange={setPref} items={[
                    { value: 'system', label: t('theme.system'), icon: Monitor },
                    { value: 'light', label: t('theme.light'), icon: Sun },
                    { value: 'dark', label: t('theme.dark'), icon: Moon },
                ]} />
                <span className='ui-hint'>{t('theme.hint')}</span>
            </div>
        </Card>
    );
}
