export function getTelegramInitData() {
    if (typeof window === 'undefined') return 'test_init_data';

    const webApp = window.Telegram?.WebApp;

    if (webApp) {
        // Tell Telegram the app is ready
        return webApp.initData || 'test_init_data';
    }

    // If opened in a regular browser (for development)
    return '';
}