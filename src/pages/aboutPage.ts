import type { AnalyticsStatus } from '../analytics/ga4';

export interface AboutPageProps {
  baseUrl: string;
  playStoreUrl: string;
  githubRepoUrl: string;
  githubBugReportUrl: string;
  githubFeatureRequestUrl: string;
  portfolioUrl: string;
  storageKeysCount: number;
  analyticsStatus: AnalyticsStatus;
}

export function renderAboutPage({
  baseUrl,
  playStoreUrl,
  githubRepoUrl,
  githubBugReportUrl,
  githubFeatureRequestUrl,
  portfolioUrl,
  storageKeysCount,
  analyticsStatus
}: AboutPageProps): string {
  const disableControls = analyticsStatus.privacySignalActive;
  const disableAllowBtn = disableControls || !analyticsStatus.configured;

  let analyticsNote =
    'Usage stats are off by default. Opting in shares anonymous route and UI counts with Google Signals & ad personalization disabled.';
  if (analyticsStatus.privacySignalActive) {
    analyticsNote =
      'Global Privacy Control (GPC) or Do Not Track is enabled in your browser — usage analytics are automatically disabled (0 bytes sent).';
  } else if (!analyticsStatus.configured) {
    analyticsNote =
      'Analytics Measurement ID is not configured in this build — 0 analytics bytes are sent even if toggled.';
  } else if (analyticsStatus.active) {
    analyticsNote =
      'Opted in: only sanitized route paths & UI counts are shared. Google Signals, ad personalization, & cross-site cookies stay off.';
  }

  return `
    <div class="about-shell">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="${baseUrl}" data-nav="home" data-reset-filter="true">All Calculators</a>
        <span class="crumb-sep">/</span>
        <strong aria-current="page">About &amp; Privacy</strong>
      </nav>

      <section class="hero-banner about-hero">
        <div>
          <span class="status-tag status-ready" style="margin-bottom:10px;display:inline-block;">
            Open Source · Client-Side Math · Privacy-First
          </span>
          <h1>Private Financial Math, Built for Clarity.</h1>
          <p>
            CalcHub is an open-source, offline-first suite of 42 financial calculators running locally in your browser in TypeScript.
            Results are for educational planning only—verify important financial decisions independently.
          </p>
        </div>

        <div class="about-stats-row" aria-label="Local runtime summary">
          <div class="about-stat-item">
            <strong class="tnum">42</strong>
            <span>Offline Calculators</span>
          </div>
          <div class="about-stat-item">
            <strong class="tnum kpi-gain">0 Bytes</strong>
            <span>Financial Data Sent</span>
          </div>
          <div class="about-stat-item">
            <strong class="tnum">${storageKeysCount}</strong>
            <span>Local Storage Keys</span>
          </div>
        </div>
      </section>

      <div class="principles-grid">
        <div class="principle-card spotlight-card">
          <div class="about-principle-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <rect x="4" y="4" width="16" height="16" rx="2"/>
              <rect x="9" y="9" width="6" height="6"/>
              <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>
            </svg>
          </div>
          <h3>100% Client-Side Math</h3>
          <p>
            Every formula runs directly in your browser runtime. No salary, loan, tax, or portfolio inputs ever leave your device.
          </p>
        </div>

        <div class="principle-card spotlight-card">
          <div class="about-principle-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3"/>
              <path d="M3 5v14a9 3 0 0 0 18 0V5"/>
              <path d="M3 12a9 3 0 0 0 18 0"/>
            </svg>
          </div>
          <h3>Local Storage Only</h3>
          <p>
            Zero accounts, zero ads, and zero retargeting pixels. Appearance settings and starred favorites stay in browser <code>localStorage</code>.
          </p>
        </div>

        <div class="principle-card spotlight-card">
          <div class="about-principle-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>
              <path d="M9.5 12l2 2 3.5-4"/>
            </svg>
          </div>
          <h3>Android Parity &amp; Educational Scope</h3>
          <p>
            Formulas share catalog specs and test vectors with CalcHub Android for consistent results across web and mobile.
          </p>
        </div>
      </div>

      <section class="panel about-privacy-panel" id="privacy-analytics">
        <div class="analytics-control-main">
          <div>
            <span class="status-tag ${analyticsStatus.active ? 'status-ready' : ''}" id="analytics-control-badge">
              ${analyticsStatus.statusLabel}
            </span>
            <h3>Privacy &amp; Your Data</h3>
            <p>${analyticsNote}</p>
          </div>
          <div class="segmented-row" role="group" aria-label="Optional analytics preference">
            <button
              type="button"
              class="chip ${!analyticsStatus.active ? 'active' : ''}"
              id="analytics-opt-out"
              ${disableControls ? 'disabled' : ''}
            >Off (0 bytes)</button>
            <button
              type="button"
              class="chip ${analyticsStatus.active ? 'active' : ''}"
              id="analytics-opt-in"
              ${disableAllowBtn ? 'disabled' : ''}
            >Allow Anonymous Stats</button>
          </div>
        </div>

        <div class="about-divider"></div>

        <div class="about-storage-row">
          <div>
            <strong>Device Storage (<code>localStorage</code>)</strong>
            <span>${storageKeysCount} active key${storageKeysCount === 1 ? '' : 's'} saved locally for theme, favorites, &amp; consent.</span>
          </div>
          <div class="about-actions-row">
            <button type="button" class="btn" id="export-local-json">Export JSON</button>
            <button type="button" class="btn" id="clear-local-storage">Clear Local Data</button>
          </div>
        </div>

        <div class="about-divider"></div>

        <details class="about-privacy-details" id="privacy-breakdown-details">
          <summary>See what stays on-device vs. optional anonymous stats</summary>
          <div class="milestone-table-wrap" style="margin-top:12px;">
            <table class="milestone-table">
              <thead>
                <tr>
                  <th>Data Category</th>
                  <th>What NEVER Leaves Your Device</th>
                  <th>Optional Anonymous Stats (Opt-In Only)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Financial Inputs</td>
                  <td class="kpi-gain">All rupee amounts, sliders, salaries, loans, tax deductions, &amp; presets</td>
                  <td>Never collected</td>
                </tr>
                <tr>
                  <td>Results &amp; Exports</td>
                  <td class="kpi-gain">Calculated projections, charts, amortization tables, &amp; CSV rows</td>
                  <td>CSV download count only (calculator slug, never data rows)</td>
                </tr>
                <tr>
                  <td>Personal &amp; Local Data</td>
                  <td class="kpi-gain">Search bar queries, starred favorites, &amp; localStorage JSON</td>
                  <td>Never collected</td>
                </tr>
                <tr>
                  <td>App Navigation</td>
                  <td class="kpi-gain">Works fully offline via Service Worker cache</td>
                  <td>Sanitized route path (e.g. <code>/calchub-web/sip</code>, no query strings)</td>
                </tr>
                <tr>
                  <td>Feature &amp; UI Events</td>
                  <td class="kpi-gain">Appearance preferences stay local</td>
                  <td>Calculator opened, theme skin/polarity, Get App &amp; PWA install counts</td>
                </tr>
                <tr>
                  <td>Ads &amp; Profiling</td>
                  <td class="kpi-gain">Zero ads, zero cross-site tracking pixels</td>
                  <td>Google Signals &amp; ad personalization disabled; honors GPC / DNT</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section class="panel about-meta-card spotlight-card">
        <div class="about-meta-col">
          <h3>Built by Harshit Bhadauria</h3>
          <p>
            Open-source under the MIT license with offline Service Worker caching and architecture notes on engineering &amp; AI workflows.
          </p>
          <div class="about-actions-row">
            <a href="${portfolioUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              Portfolio &amp; Blog ↗
            </a>
            <a href="${githubRepoUrl}" target="_blank" rel="noopener noreferrer" class="btn">
              GitHub Source ↗
            </a>
          </div>
        </div>

        <div class="about-meta-col about-meta-col-border">
          <h3>Companion App &amp; Feedback</h3>
          <p>
            Try the native Android build on Google Play, or open a structured GitHub template for rounding edge cases and new calculators.
          </p>
          <div class="about-actions-row">
            <a href="${baseUrl}android" class="btn" data-nav="android">Android App →</a>
            <a href="${playStoreUrl}" target="_blank" rel="noopener noreferrer" class="btn">Google Play ↗</a>
            <a href="${githubBugReportUrl}" target="_blank" rel="noopener noreferrer" class="btn">Report Bug ↗</a>
            <a href="${githubFeatureRequestUrl}" target="_blank" rel="noopener noreferrer" class="btn">Request Feature ↗</a>
          </div>
        </div>
      </section>
    </div>
  `;
}
