export interface AndroidPageProps {
  baseUrl: string;
  playStoreUrl: string;
  githubIssuesUrl: string;
}

export interface AndroidScreenshot {
  file: string;
  title: string;
  caption: string;
}

export const ANDROID_SCREENSHOTS: AndroidScreenshot[] = [
  {
    file: '07_home_aurora_dark.png',
    title: 'Home Catalog (Aurora Dark)',
    caption: '42 offline calculators organized across 6 categories'
  },
  {
    file: '01_home_aurora_light.png',
    title: 'Home Catalog (Aurora Light)',
    caption: 'Crisp high-contrast daylight mode with quick search'
  },
  {
    file: '02_sip_wealth_showcase.png',
    title: 'SIP Wealth Builder',
    caption: 'Interactive sliders, KPI breakdown, and donut chart'
  },
  {
    file: '03_home_loan_emi_prepay.png',
    title: 'Home Loan EMI & Prepay',
    caption: 'Reducing EMI schedule and prepayment interest savings'
  },
  {
    file: '04_income_tax_fy26_compare.png',
    title: 'Income Tax FY26 Compare',
    caption: 'Side-by-side Old vs. New Regime tax comparison'
  },
  {
    file: '05_tools_lab_compare_vault.png',
    title: 'Tools Lab & Compare Vault',
    caption: 'Formulas lab and side-by-side scenario comparisons'
  },
  {
    file: '06_multi_theme_appearance.png',
    title: 'Multi-Theme Appearance',
    caption: 'Aurora, Ledger Paper, Dot Matrix, and Minimal Black skins'
  }
];

export function renderAndroidPage({
  baseUrl,
  playStoreUrl,
  githubIssuesUrl
}: AndroidPageProps): string {
  return `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="${baseUrl}" data-nav="home" data-reset-filter="true">All Calculators</a>
      <span class="crumb-sep">/</span>
      <a href="${baseUrl}about" data-nav="about">About &amp; Privacy</a>
      <span class="crumb-sep">/</span>
      <strong aria-current="page">Download Android App</strong>
    </nav>

    <section class="hero-banner android-hero">
      <div>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <img
            src="${baseUrl}app-icon.png"
            alt="CalcHub native app icon"
            style="width:56px;height:56px;border-radius:14px;box-shadow:0 6px 20px rgba(0,0,0,0.28);"
          />
          <div>
            <span class="status-tag status-ready">Native Android • Offline • Zero Ads</span>
            <h1 style="margin:4px 0 0;">CalcHub for Android</h1>
          </div>
        </div>
        <p style="margin-bottom:18px;">
          Take all 42 offline financial calculators in your pocket with native Jetpack Compose performance,
          4 selectable visual skins, zero network permissions, and zero user tracking.
        </p>
        <div class="hero-cta-row">
          <a href="${playStoreUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-get-app">
            Get it on Google Play
          </a>
          <a href="${baseUrl}" class="btn" data-nav="home">
            Open Web App
          </a>
          <button type="button" class="btn" data-open-get-app="true">
            Get App (PWA &amp; Desktop)
          </button>
        </div>
      </div>
      <div>
        <img
          src="${baseUrl}android-assets/feature_graphic_1024x500.png"
          alt="CalcHub Android feature graphic"
          class="android-feature-img"
        />
      </div>
    </section>

    <div class="section-header">
      <h2>Android App Screenshots</h2>
      <p>Click any screen below to inspect the native Android experience in full detail.</p>
    </div>

    <div class="gallery-grid">
      ${ANDROID_SCREENSHOTS.map(
        (shot, idx) => `
          <button
            type="button"
            class="shot-card spotlight-card"
            data-lightbox-src="${baseUrl}android-assets/${shot.file}"
            data-lightbox-title="${shot.title}"
            style="--stagger-idx:${idx};"
          >
            <img
              src="${baseUrl}android-assets/${shot.file}"
              alt="${shot.title}"
              loading="lazy"
            />
            <strong>${shot.title}</strong>
            <span>${shot.caption}</span>
          </button>
        `
      ).join('')}
    </div>

    <section class="feedback-banner spotlight-card">
      <div>
        <h3>Educational Purpose Only</h3>
        <p>
          Calculations across CalcHub Android and CalcHub Web are provided for educational and planning purposes only.
          Notice an issue with any calculation? Report it directly to the developer.
        </p>
      </div>
      <a href="${githubIssuesUrl}" target="_blank" rel="noopener noreferrer" class="btn">
        Report Issue / Request Feature ↗
      </a>
    </section>
  `;
}
