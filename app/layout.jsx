import { Inter, Geist_Mono } from "next/font/google";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/deal.css";
import "./styles/screens.css";
import "./styles/analytics.css";
import "./styles/fx.css";
import Script from "next/script";
import ClientProviders from "./utils/ClientProviders";
import ErudaLoader from "./utils/ErudaLoader";

// Inter - all text; Geist Mono - digits (amounts, deal numbers, deadlines). Cyrillic subsets are loaded for the Russian interface.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"], display: "swap" });

// Theme before the first render (otherwise the wrong one flashes for a split second): the user's choice from localStorage,
// "system" - the Telegram theme, outside Telegram - the device theme. After that ThemeProvider manages the theme.
const THEME_BOOT = `try{var p=localStorage.getItem('ambershell_theme')||'system',t=p;if(p==='system'){var w=window.Telegram&&window.Telegram.WebApp;t=(w&&w.colorScheme)||(window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}document.documentElement.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){}`;

export const metadata = {
    title: "AmberShell",
    description: "Safe USDT deals inside Telegram",
};

export const viewport = {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" data-theme="dark" className={`${inter.variable} ${geistMono.variable} container`} suppressHydrationWarning>
            <head>
                <Script src="https://telegram.org/js/telegram-web-app.js?64" strategy="beforeInteractive" />
                <Script id="theme-boot" strategy="beforeInteractive">{THEME_BOOT}</Script>
                <ErudaLoader />
            </head>
            <body suppressHydrationWarning>
                <ClientProviders>{children}</ClientProviders>
            </body>
        </html>
    );
}
