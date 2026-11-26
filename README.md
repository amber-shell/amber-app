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
