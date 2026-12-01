# Contributing to CalcHub Web

Thanks for your interest in contributing!

## Guidelines
- File issues for calculation discrepancies, bugs, or feature suggestions.
- Fork the repository and open a pull request against `main`.
- Keep PRs small, focused, and free of third-party analytics, trackers, or external data transmission.
- Keep `shared/calculators.json` and formula tests under `tests/` in sync with financial math rules.

## Local Checks
- Run `npm test` (Vitest unit, parity, and copy-hygiene checks) and `npm run build` (`tsc`, Vite PWA bundle, and static route generation) before opening a PR.

## Security
- Never include credentials or secrets in PRs or issues. To report a security issue, follow `.github/SECURITY.md`.
