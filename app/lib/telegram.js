// Wrappers around Telegram.WebApp. Everything is safe to call outside Telegram (does nothing in a browser).

export function tg() {
    return typeof window !== 'undefined' ? window.Telegram?.WebApp : undefined;
}

export function tgVersionAtLeast(version) {
    try {
        return Boolean(tg()?.isVersionAtLeast?.(version));
    } catch {
        return false;
    }
}

// Light haptic feedback on taps. Telegram 6.1+.
function hapticApi() {
    return tgVersionAtLeast('6.1') ? tg().HapticFeedback : null;
}
export const haptic = {
    impact(style = 'light') { try { hapticApi()?.impactOccurred(style); } catch { /* outside Telegram */ } },
    notify(type = 'success') { try { hapticApi()?.notificationOccurred(type); } catch { /* outside Telegram */ } },
    select() { try { hapticApi()?.selectionChanged(); } catch { /* outside Telegram */ } },
};

// Telegram header and bottom bar color matching our theme (otherwise the header keeps the Telegram theme color and
// looks detached from the screen)
export function paintTelegramChrome(hex) {
    const app = tg();
    if (!app || !hex) return;
    try {
        if (tgVersionAtLeast('6.1')) {
            app.setHeaderColor(hex);
            app.setBackgroundColor(hex);
        }
        if (tgVersionAtLeast('7.10')) app.setBottomBarColor(hex);
    } catch { /* old Telegram client */ }
}

// Telegram cloud storage (6.9+): settings move between devices together with the account
export function cloudGet(key) {
    return new Promise((resolve) => {
        const app = tg();
        if (!app || !tgVersionAtLeast('6.9')) return resolve(null);
        try {
            app.CloudStorage.getItem(key, (err, value) => resolve(err ? null : (value || null)));
        } catch {
            resolve(null);
        }
    });
}
export function cloudRemove(keys) {
    const app = tg();
    if (!app || !tgVersionAtLeast('6.9')) return;
    try { app.CloudStorage.removeItems(keys); } catch { /* not critical */ }
}
export function cloudSet(key, value) {
    const app = tg();
    if (!app || !tgVersionAtLeast('6.9')) return;
    try { app.CloudStorage.setItem(key, value); } catch { /* not critical */ }
}

// Native Telegram dialogs (6.2+) instead of browser confirm/alert - they look like part of Telegram.
// Outside Telegram - the regular window.confirm / window.alert.
export function confirmDialog(message) {
    return new Promise((resolve) => {
        const app = tg();
        if (app && tgVersionAtLeast('6.2')) {
            try { app.showConfirm(message.slice(0, 4000), (ok) => resolve(Boolean(ok))); return; } catch { /* below */ }
        }
        resolve(window.confirm(message));
    });
}
export function alertDialog(message) {
    return new Promise((resolve) => {
        const app = tg();
        if (app && tgVersionAtLeast('6.2')) {
            try { app.showAlert(message.slice(0, 4000), () => resolve()); return; } catch { /* below */ }
        }
        window.alert(message);
        resolve();
    });
}

// Links: t.me - inside Telegram (openTelegramLink), others - in the external browser (openLink)
export function openTelegramLink(url) {
    const app = tg();
    try { if (app?.openTelegramLink) { app.openTelegramLink(url); return; } } catch { /* below */ }
    window.open(url, '_blank', 'noopener');
}
export function openExternalLink(url) {
    const app = tg();
    try { if (app?.openLink) { app.openLink(url); return; } } catch { /* below */ }
    window.open(url, '_blank', 'noopener');
}

// Copying: not every Telegram WebView has the Clipboard API - fallback via a hidden field
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        try {
            const area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            const ok = document.execCommand('copy');
            document.body.removeChild(area);
            return ok;
        } catch {
            return false;
        }
    }
}

// localStorage may be unavailable (private mode, blocked) - then we simply do not remember
export function localGet(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
}
export function localSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* not critical */ }
}
