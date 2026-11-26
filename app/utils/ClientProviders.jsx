'use client'
// App-wide wiring (the client part of the layout): Telegram, theme, "who am I", socket, menu, rules.
import { useEffect, Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { useTelegramViewport } from '../useTelegramViewport';
import { WebSocketProvider } from '../context/WebSocketContext';
import { ThemeProvider } from '../providers/ThemeProvider';
import { MeProvider } from '../providers/MeProvider';
import { LanguageProvider } from '../providers/LanguageProvider';
import { TonConnectRoot, WalletProvider } from '../wallet/WalletProvider';
import BottomNav from '../shell/BottomNav';
import TermsGate from '../shell/TermsGate';
import { hidesBottomNav } from '../shell/routes';
import { useTelegramBackButton } from '../shell/useTelegramBackButton';
import { useStartParam } from '../shell/useStartParam';
import ErrorDebugger from './ErrorDebugger';

function AppShell({ children }) {
    const pathname = usePathname() || '/';
    useTelegramBackButton();
    useStartParam();
    const showNav = !hidesBottomNav(pathname);
    return (
        <>
            <main className='app-main' data-nav={showNav}>
                {/* key by path - smooth appearance of each new screen */}
                <div key={pathname} className='page-transition'>{children}</div>
            </main>
            {showNav && <BottomNav />}
            <TermsGate />
        </>
    );
}

export default function ClientProviders({ children }) {
    useTelegramViewport();

    useEffect(() => {
        const tg = window.Telegram?.WebApp;
        if (tg) {
            tg.ready();
            tg.expand();
        }
        const onError = (e) => {
            console.error('[ERR]', e.message, e.filename, e.lineno, e.colno, e.error?.stack);
        };
        const onRejection = (e) => {
            console.error('[REJECTION]', e.reason, e.reason?.stack);
        };
        const onVisibility = () => console.log('[LIFECYCLE] visibility:', document.visibilityState);

        window.addEventListener('error', onError);
        window.addEventListener('unhandledrejection', onRejection);
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onRejection);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    return (
        <>
            <ErrorDebugger />
            <ThemeProvider>
                <WebSocketProvider>
                    <Suspense fallback={null}>
                        <MeProvider>
                            {/* TON Connect is above LanguageProvider: a language change must not recreate the connection */}
                            <TonConnectRoot>
                                <LanguageProvider>
                                    <WalletProvider>
                                        <AppShell>{children}</AppShell>
                                    </WalletProvider>
                                </LanguageProvider>
                            </TonConnectRoot>
                        </MeProvider>
                    </Suspense>
                </WebSocketProvider>
            </ThemeProvider>
        </>
    );
}
