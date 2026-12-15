# Changelog

All notable changes to CalcHub Web will be documented in this file.

## [Unreleased]

## [1.2.0] - 2026-12-15

### Added
- **Page Metadata & Static Content**: Added descriptive static page content and route metadata across calculator and info pages
- **Calculator Test Coverage**: Expanded shared cross-platform test coverage across all 42 calculators
- **Quick Search, Shorthand Inputs & Shareable Links**: Added keyboard command search with smart presets, Indian number shorthand entry, and shareable scenario links
- **Outcome Summaries, Next Steps & Share Cards**: Added plain-language result summaries, connected next-step links, and offline PNG summary card downloads
- **Tools Lab & Local Scenario Vault**: Added interactive comparison, unit and rule utilities, formula directory, and local saved scenarios

### Changed
- **Ledger Theme Polish**: Refined Ledger Paper light and dark palette tokens for higher contrast and visual consistency

## [1.1.1] - 2026-12-03

### Fixed
- Added mobile PWA safe-area spacing and a top status-bar shield so headers and scrolled content stay clear of iOS status bars and notches.
- Updated the Minimal Black theme to render in pure neutral monochrome across UI accents, badges, icons, and charts in both light and dark modes.

## [1.1.0] - 2026-12-03

### Added
- **Interactive Learn Lab (`/learn`)**: Added a zero-typing financial education hub powered by `shared/learn.json`, including 5 Life-Stage Playbooks with unlockable cheat-sheets, 10 Guess First challenges, 12 Myth vs. Math cards, 12 live Sandbox Missions, 6-category Mastery Rings, ranks, medals, and offline Money IQ Card PNG export.
- **Inline Calculator Insights & Home Spotlight**: Added one-tap `"Aha! Try This"` insights across all 42 calculators and a dismissible Home spotlight strip backed by `localStorage`.

### Changed
- Unified container widths across Home, Calculator workspaces, Learn, and About for consistent desktop and mobile framing, added result-first mobile calculator ordering, and updated mobile navigation icons.

## [1.0.1] - 2026-12-03

### Changed
- Improved mobile navigation with a compact header, icon-based theme toggle, and mobile bottom navigation bar.
- Set Popular calculators as the default home view and refined catalog sort control alignment.
- Streamlined the About & Privacy page for cleaner readability across desktop and mobile.

## [1.0.0] - 2026-12-01

### Added
- **42 Client-Side Financial Calculators**: Implemented the complete CalcHub suite across Investment, Loan, Tax, Retirement, Trading, and Other categories backed by shared catalog definitions (`shared/calculators.json`) and parity tests (`shared/test-vectors.json`).
- **Liquid Obsidian Bento Interface**: Added an asymmetric Home hero with a live interactive Quick SIP simulator, 4-column Bento catalog cards with semantic icon tiles and real per-calculator preview charts (`growthArea`, stepped `step-up-sip`, `stackedBar`, `comparisonBar`), unified global topbar search (`⌘K`), clickable breadcrumbs, and preset/slider controls.
- **Interactive Multi-Chart Suite & CSV Export**: Added glowing donut breakdowns, hover/touch-scrubbable wealth trajectory and stacked bar charts, regime comparison bars, and client-side Milestone CSV downloads.
- **Adaptive Multi-Theme Appearance**: Added Aurora (Light/Dark + Aurora-only gradient washes), Ledger Paper, Dot Matrix, and Minimal Black skins persisted in browser `localStorage`.
- **Offline PWA, Unified `Get App`, `/about` & `/android`**: Configured Workbox precaching with an update reload toast, an OS-aware `Get App` install sheet, a unified About & Privacy architecture page, and an Android companion showcase.
- **Privacy-Hardened Opt-In Analytics**: Added an isolated optional GA4 module (`VITE_GA_MEASUREMENT_ID`) that sends 0 bytes by default, honors Global Privacy Control / Do Not Track, disables Google Signals & ad personalization, and exposes live opt-in/out controls and disclosure tables on `/about`.
- **Issue Templates, Site Verification & Release Tooling**: Added `.github/ISSUE_TEMPLATE/` forms (`bug_report.md`, `feature_request.md`) wired to contextual UI links, added `npm run verify` (`scripts/verify-site.mjs`), set Pages CD to manual `workflow_dispatch`, expanded security checks, and added Release PR + tag/GitHub Release workflows.
- **CI & Automated Pages Deployment**: Added PR build/test checks, CodeQL static analysis, Dependabot updates, and static GitHub Pages route generation for all calculators.
