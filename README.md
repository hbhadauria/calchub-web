# CalcHub Web (PWA)

Offline-first, **100% client-side** Progressive Web App companion to [CalcHub Android](https://play.google.com/store/apps/details?id=com.hsb.calchub).

- **42 calculators, zero servers**: All financial models across Investment, Loan, Tax, Retirement, Trading, and Other run locally in your browser in TypeScript.
- **Local storage & opt-in privacy**: Theme settings and favorites stay strictly in browser `localStorage` with export/clear controls on `/about`. Optional GA4 usage metrics (`VITE_GA_MEASUREMENT_ID`) are off by default, honor GPC/DNT, and never collect financial inputs.
- **Interactive projections**: Scrubbable growth curves, stacked principal/interest bars, donut breakdowns, comparison charts, and Milestone CSV export.
- **4 adaptive visual skins**: Aurora (with selectable gradient washes), Ledger Paper, Dot Matrix, and Minimal Black across Light, Dark, and System modes.
- **Offline PWA + Companion Showcase**: Installable on iOS Safari, Windows, macOS, Linux, and Android with local cache reload notifications, plus `/about` and `/android` showcase pages.
- **Educational purpose only**: Results are estimates for learning and scenario exploration, not financial or tax advice.

## Tech Stack
- **Vite + TypeScript** (strict mode)
- **PWA** via `vite-plugin-pwa` (Workbox offline precaching + prompt update reload banner)
- **Vitest** unit & parity test suite synced with `shared/test-vectors.json`
- **GitHub Pages** static deployment at `/calchub-web/` with pre-rendered route HTML files

## Local Development

```bash
npm install
npm test
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Contributing & Security
See [CONTRIBUTING.md](.github/CONTRIBUTING.md) for pull request guidelines and [SECURITY.md](.github/SECURITY.md) for vulnerability reporting.
