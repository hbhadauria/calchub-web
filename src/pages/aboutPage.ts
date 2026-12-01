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
    'Financial calculations stay 100% on your device. Usage analytics are off by default; opting in loads a privacy-hardened Google Analytics 4 property with Google Signals & ad personalization disabled.';
  if (analyticsStatus.privacySignalActive) {
    analyticsNote =
      'Global Privacy Control (GPC) or Do Not Track is enabled in your browser — usage analytics are automatically disabled (0 bytes sent).';
  } else if (!analyticsStatus.configured) {
    analyticsNote =
      'Analytics Measurement ID is not configured in this build — 0 analytics bytes are sent even if toggled.';
  } else if (analyticsStatus.active) {
    analyticsNote =
      'Opted in: only sanitized page paths & structural UI counts are shared. Google Signals, ad personalization, & cross-site ad cookies stay disabled. Verify anytime in DevTools → Network.';
  }

  return `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${baseUrl}" data-nav="home" data-reset-filter="true">All Calculators</a>
      <span class="crumb-sep">/</span>
      <strong aria-current="page">About &amp; Privacy</strong>
    </nav>

    <section class="hero-banner">
      <div style="flex:1;min-width:260px;">
        <span class="status-tag status-ready" style="margin-bottom:10px;display:inline-block;">
          Open Source · 100% Client-Side Math · Privacy-First
        </span>
        <h1>Private Financial Math, Built for Clarity.</h1>
        <p>
          CalcHub is an open-source, offline-first suite of 42 financial calculators spanning Investment,
          Loan, Tax, Retirement, and Trading. Every equation runs locally in your browser in TypeScript with
          zero accounts, zero ads, and optional opt-in anonymous usage metrics.
        </p>
        <div class="hero-cta-row" style="margin-top:16px;">
          <a href="${baseUrl}" class="btn btn-get-app" data-nav="home" data-reset-filter="true">Explore Calculators</a>
          <button type="button" class="btn" data-open-get-app="true">Get App (PWA &amp; Mobile)</button>
          <a href="${baseUrl}android" class="btn" data-nav="android">Android App &amp; Screenshots</a>
        </div>
      </div>

      <div class="telemetry-strip" aria-label="Local runtime telemetry">
        <div class="telemetry-item">
          <span class="telemetry-label">Financial Data Sent</span>
          <strong class="telemetry-val tnum kpi-gain">0 Bytes</strong>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-label">Execution Engine</span>
          <strong class="telemetry-val tnum">100% Client-Side</strong>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-label">Ads &amp; Ad Tracking</span>
          <strong class="telemetry-val tnum kpi-gain">0 (Disabled)</strong>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-label">Optional Usage Stats</span>
          <strong class="telemetry-val tnum" id="about-analytics-status">${analyticsStatus.statusLabel}</strong>
        </div>
        <div class="telemetry-item">
          <span class="telemetry-label">Local Storage Keys</span>
          <strong class="telemetry-val tnum">${storageKeysCount} Active</strong>
        </div>
      </div>
    </section>

    <div class="section-header">
      <h2>Architecture &amp; Methodology</h2>
      <p>How CalcHub stays fast offline while keeping every scenario private on your device.</p>
    </div>

    <div class="principles-grid">
      <div class="principle-card spotlight-card">
        <div class="principle-icon">🧮</div>
        <h3>100% Client-Side Engine</h3>
        <p>
          All 42 calculators execute directly inside your browser runtime in TypeScript. No salary, loan,
          tax, or portfolio inputs ever leave your device, and usage stats are strictly opt-in and off by default.
        </p>
      </div>

      <div class="principle-card spotlight-card">
        <div class="principle-icon">💾</div>
        <h3>Device Storage Sandbox</h3>
        <p>
          Appearance preferences, starred favorites, and your analytics opt-in choice stay locally in browser
          <code>localStorage</code>. Export or clear your saved browser data anytime.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px;">
          <button type="button" class="btn" id="export-local-json">Export JSON</button>
          <button type="button" class="btn" id="clear-local-storage">Clear Local Data</button>
        </div>
      </div>

      <div class="principle-card spotlight-card">
        <div class="principle-icon">📐</div>
        <h3>Shared Parity &amp; Educational Scope</h3>
        <p>
          Web formulas share catalog definitions and test vectors with CalcHub Android for consistent
          math. Results are estimates for learning and planning only, not certified financial advice.
        </p>
      </div>
    </div>

    <div class="section-header" id="privacy-analytics">
      <h2>Privacy &amp; Optional Usage Analytics</h2>
      <p>Full transparency on what stays strictly on your device versus optional aggregate product counts.</p>
    </div>

    <div class="panel analytics-control-card">
      <div class="analytics-control-main">
        <div>
          <span class="status-tag ${analyticsStatus.active ? 'status-ready' : ''}" id="analytics-control-badge">
            ${analyticsStatus.statusLabel}
          </span>
          <h3>Anonymous Usage Stats Preference</h3>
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
    </div>

    <div class="panel milestone-table-wrap" style="margin-top:14px;">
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

    <div class="section-header">
      <h2>Creator, Open Source &amp; Companion Apps</h2>
      <p>Built by Harshit Bhadauria for transparent, offline-first financial clarity across web and Android.</p>
    </div>

    <div class="principles-grid">
      <div class="install-card spotlight-card">
        <span class="cat-badge cat-investment" style="align-self:flex-start;">Creator · Portfolio &amp; Blog</span>
        <h3>Built by Harshit Bhadauria</h3>
        <p style="margin:0;font-size:13px;color:var(--ink-secondary);">
          Explore other developer tools, engineering architecture notes, and articles on how CalcHub PWA
          and CalcHub Android are designed.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
          <a href="${portfolioUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
            Portfolio &amp; Blog (hbhadauria.github.io) ↗
          </a>
        </div>
      </div>

      <div class="install-card spotlight-card">
        <span class="cat-badge cat-tax" style="align-self:flex-start;">MIT License · Web PWA</span>
        <h3>Open-Source Code &amp; Caching</h3>
        <p style="margin:0;font-size:13px;color:var(--ink-secondary);">
          CalcHub Web caches static assets and calculator routes locally via a Service Worker so it launches
          offline and alerts you with a one-click Reload prompt whenever a new build ships.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
          <a href="${githubRepoUrl}" target="_blank" rel="noopener noreferrer" class="btn">
            View Source on GitHub ↗
          </a>
        </div>
      </div>

      <div class="install-card spotlight-card">
        <span class="cat-badge cat-trading" style="align-self:flex-start;">iOS · Desktop · Android</span>
        <h3>Install Anywhere or Get Android</h3>
        <p style="margin:0;font-size:13px;color:var(--ink-secondary);">
          Use the unified <strong>Get App</strong> sheet for OS-tailored Safari PWA / Desktop install steps,
          or download our native Jetpack Compose app on Google Play.
        </p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
          <button type="button" class="btn btn-primary" data-open-get-app="true">Open Get App Guide</button>
          <a href="${playStoreUrl}" target="_blank" rel="noopener noreferrer" class="btn">Google Play ↗</a>
          <a href="${baseUrl}android" class="btn" data-nav="android">Android Showcase →</a>
        </div>
      </div>
    </div>

    <div class="section-header">
      <h2>CalcHub vs. Traditional Cloud Calculators</h2>
      <p>How client-side execution compares with ad-supported financial websites.</p>
    </div>

    <div class="panel milestone-table-wrap">
      <table class="milestone-table">
        <thead>
          <tr>
            <th>Capability</th>
            <th>CalcHub Web (PWA)</th>
            <th>Typical Cloud Calculators</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Financial Inputs</td>
            <td class="kpi-gain">0 bytes ever leave your device</td>
            <td>Inputs often logged server-side</td>
          </tr>
          <tr>
            <td>Usage Analytics</td>
            <td class="kpi-gain">Opt-in only (hardened GA4, off by default)</td>
            <td>Always-on tracking scripts &amp; profiling</td>
          </tr>
          <tr>
            <td>Offline Support</td>
            <td class="kpi-gain">Full local Service Worker cache</td>
            <td>Requires active internet connection</td>
          </tr>
          <tr>
            <td>Account / Login</td>
            <td class="kpi-gain">None required (localStorage only)</td>
            <td>Often gated behind sign-up or lead forms</td>
          </tr>
          <tr>
            <td>Ads &amp; Retargeting</td>
            <td class="kpi-gain">Zero ads, Google Signals disabled</td>
            <td>Retargeting pixels &amp; banner ads</td>
          </tr>
        </tbody>
      </table>
    </div>

    <section class="feedback-banner spotlight-card">
      <div>
        <h3>Calculation Accuracy, Bug Reports &amp; Feature Ideas</h3>
        <p>
          All calculations are for educational purposes only—please verify important financial decisions independently.
          Notice an issue, rounding edge-case, or want a new calculator added? Open a structured template on GitHub.
        </p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="${githubBugReportUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
          Report Bug ↗
        </a>
        <a href="${githubFeatureRequestUrl}" target="_blank" rel="noopener noreferrer" class="btn">
          Request Feature ↗
        </a>
      </div>
    </section>
  `;
}
