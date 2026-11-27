# AmberShell - Telegram Mini App

AmberShell is an escrow service for deals in USDT on TON inside Telegram: the customer's money is locked in a
per-deal smart contract and goes to the executor only after the work is accepted.

This repository is the Mini App (Next.js, JavaScript). The backend lives in `amber-api`, the documentation site in
`amber-website`, the emergency refund page in `amber-emergency`.

```powershell
npm ci
npm run dev      # http://localhost:3000
npm test         # UI checks (tests/)
npm run build
```

Variables - see `.env.example` (`NEXT_PUBLIC_*` are baked in at build time).

## Third-party assets

Animated emoji in `public/emoji/` are [Noto Animated Emoji](https://googlefonts.github.io/noto-emoji-animation/)
by Google, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), unmodified Lottie JSON. They are
played with [lottie-web](https://github.com/airbnb/lottie-web) (MIT, light build). Adding an emoji: download
`https://fonts.gstatic.com/s/e/notoemoji/latest/<codepoint>/lottie.json` into `public/emoji/<name>.json` and add the
name to `EMOJI` in `app/ui/AnimatedEmoji.jsx`.
