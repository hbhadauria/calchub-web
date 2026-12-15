<p align="center">
  <img src="docs/assets/banner.png" alt="CalcHub Web — 42 Offline-First Financial Calculators" width="100%" />
</p>

<div align="center">

# CalcHub Web (PWA)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![CI](https://github.com/hbhadauria/calchub-web/actions/workflows/pr-checks.yml/badge.svg)](https://github.com/hbhadauria/calchub-web/actions/workflows/pr-checks.yml)
[![Deploy Pages](https://github.com/hbhadauria/calchub-web/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/hbhadauria/calchub-web/actions/workflows/deploy-pages.yml)
[![Security](https://github.com/hbhadauria/calchub-web/actions/workflows/security.yml/badge.svg)](https://github.com/hbhadauria/calchub-web/actions/workflows/security.yml)
[![Release](https://img.shields.io/github/v/release/hbhadauria/calchub-web)](https://github.com/hbhadauria/calchub-web/releases/latest)

**42 offline-first, 100% client-side financial calculators running directly in your browser.**

[**Live Web App (PWA)**](https://hbhadauria.github.io/calchub-web/) · [**Android App (Google Play)**](https://play.google.com/store/apps/details?id=com.hsb.calchub) · [**Android Repo**](https://github.com/hbhadauria/CalcHub)

</div>

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/assets/web_home.png" alt="CalcHub Web Home and Live SIP Simulator" width="460" /><br /><sub><b>Discovery Hub &amp; Live Quick Simulator</b></sub></td>
    <td align="center"><img src="docs/assets/web_sip_workbench.png" alt="SIP Workbench with Live Charts and Chaining" width="460" /><br /><sub><b>Sticky Split-Pane Workbench &amp; Chaining</b></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/assets/web_tools_lab.png" alt="Tools Lab and Local Scenario Vault" width="460" /><br /><sub><b>Tools Lab &amp; Local Scenario Vault</b></sub></td>
    <td align="center"><img src="docs/assets/web_learn_lab.png" alt="Interactive Learn Lab" width="460" /><br /><sub><b>Interactive Learn Lab</b></sub></td>
  </tr>
</table>

---

Offline-first, **100% client-side** Progressive Web App companion to [CalcHub Android](https://github.com/hbhadauria/CalcHub).

- **42 calculators, zero servers**: All financial models across Investment, Loan, Tax, Retirement, Trading, and Other run locally in your browser in TypeScript with parity test vectors.
- **Desktop Workbench & Power Tools**: Sticky split-pane results, `⌘K` / `/` intent-aware command search with shorthand prefill, Indian shorthand numeric entry (`50k`, `1.5L`, `2.5Cr`), shareable scenario query links, and Milestone CSV export.
- **Outcome Summaries, Chaining & Share Cards**: Plain-language result headlines, connected next-step links passing inputs forward, and offline 1080×600 PNG verdict share cards rendered client-side.
- **Learn Lab & Tools Lab (`/learn`, `/tools`)**: Interactive Life-Stage Playbooks, Guess First challenges, Myth vs. Math cards, live Sandbox Missions, INR units & words, Rule of 72/114/144, SIP vs. Home Loan prepayment comparison, a 42-formula directory, and a local `localStorage` Scenario Vault with exact input restoration.
- **Local storage & opt-in privacy**: Preferences, favorites, saved scenarios, and Learn progress stay strictly in browser `localStorage` with clear controls on `/about`. Optional GA4 usage metrics (`VITE_GA_MEASUREMENT_ID`) are off by default, honor GPC/DNT, and never collect financial inputs.
- **4 adaptive visual skins & pre-rendered routes**: Aurora (with selectable gradient washes), Ledger Paper, Dot Matrix, and Minimal Black across Light, Dark, and System modes, paired with pre-rendered static HTML metadata and JSON-LD across all routes.
- **Educational purpose only**: Independent open-source calculator suite for learning and scenario estimation only—verify important financial or tax decisions independently.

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
