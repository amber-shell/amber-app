// TON Connect manifest for the wallet: app name, URL and icon.
// Built from the request URL, so each environment (dev, prod) has its own manifest without manual edits.
// The wallet puts the domain from url into ton_proof - the backend checks it against FRONTEND_ORIGINS.
export function GET(request) {
    const origin = new URL(request.url).origin;
    return Response.json(
        {
            url: origin,
            name: 'AmberShell',
            // Wallets cache the icon by URL: when the image changes, change the file name too (v3 - the current logo)
            iconUrl: `${origin}/tonconnect-icon-v3.png`,
        },
        // Wallets read the manifest from their servers and from the browser - allow reading from any origin
        { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=300' } },
    );
}
