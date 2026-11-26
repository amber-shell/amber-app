// SEC-11: the environment's official links. The bot is taken from the Mini App link (https://t.me/<bot>/<app>), so dev
// and prod have their own names without a separate variable. Project channel - NEXT_PUBLIC_CHANNEL_LINK (may be absent).
// OPS-06: the emergency refund page (amber-emergency/index.html) lives OUTSIDE our infrastructure -
// NEXT_PUBLIC_LIFELINE_URL (empty until the page is published: then the link is not shown).
const MINI_APP_LINK = process.env.NEXT_PUBLIC_MINI_APP_LINK || 'https://t.me/ambershell_bot/AmberShellApp';
const CHANNEL_LINK = process.env.NEXT_PUBLIC_CHANNEL_LINK || '';
const LIFELINE_URL = process.env.NEXT_PUBLIC_LIFELINE_URL || '';
// Documentation site (amber-website, VitePress): Russian at the root, English under /en/. Empty - no "Help" line.
const DOCS_URL = (process.env.NEXT_PUBLIC_DOCS_URL || '').replace(/\/+$/, '');
const TESTNET = (process.env.NEXT_PUBLIC_TONVIEWER_URL || 'https://testnet.tonviewer.com').includes('testnet');

// The "Users" section in the interface language (or null if the documentation site is not set)
export function docsLink(lang) {
    if (!DOCS_URL) return null;
    return `${DOCS_URL}${lang === 'ru' ? '' : '/en'}/guide/`;
}

export function officialBot() {
    const m = MINI_APP_LINK.match(/^https:\/\/t\.me\/([A-Za-z0-9_]+)/);
    return m ? m[1] : 'ambershell_bot';
}

export const officialLinks = {
    bot: `@${officialBot()}`,
    botUrl: `https://t.me/${officialBot()}`,
    miniApp: MINI_APP_LINK,
    channel: CHANNEL_LINK,
    lifeline: LIFELINE_URL,
};

// Link to the emergency refund page with the contract address and network filled in (or null if there is no page).
export function lifelineLink(escrowAddress) {
    if (!LIFELINE_URL) return null;
    if (!escrowAddress) return LIFELINE_URL;
    return `${LIFELINE_URL}?address=${encodeURIComponent(escrowAddress)}&net=${TESTNET ? 'testnet' : 'mainnet'}`;
}
