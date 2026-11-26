// Which screens are "root" (bottom menu tabs) and where the menu is hidden.
// Root screens have no Telegram "Back" button; the others do.
export const TAB_ROUTES = ['/', '/deals', '/activity', '/profile'];

export function isTabRoute(pathname) {
    return TAB_ROUTES.includes(pathname);
}

// Deal page, service card and creation - own buttons at the bottom of the screen, the menu is hidden
export function hidesBottomNav(pathname) {
    return /^\/deals\/[^/]+/.test(pathname || '') || /^\/services\/[^/]+/.test(pathname || '')
        || (pathname || '').startsWith('/createdeal') || pathname === '/official'
        || /^\/passport\/[^/]+/.test(pathname || '') || (pathname || '').startsWith('/tutorial');
}
