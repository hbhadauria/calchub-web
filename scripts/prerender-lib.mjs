const SITE_ORIGIN = 'https://hbhadauria.github.io';
const BASE_PATH = '/calchub-web';
const SITE_ROOT_URL = `${SITE_ORIGIN}${BASE_PATH}/`;
const OG_IMAGE_URL = `${SITE_ROOT_URL}android-assets/feature_graphic_1024x500.png`;

const CATEGORY_LABELS = {
  investment: 'Investment',
  loan: 'Loan',
  tax: 'Tax & Salary',
  retirement: 'Retirement',
  trading: 'Trading',
  other: 'Savings & Utilities'
};

const EDUCATIONAL_NOTICE =
  'Independent open-source educational calculator — not affiliated with or endorsed by any government agency. Results are estimates for learning and planning only; verify important financial, tax, or loan decisions independently.';

export function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safeJsonLd(data) {
  return JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}

function categoryLabel(category) {
  return CATEGORY_LABELS[category] ?? 'Financial';
}

function findInsightForCalc(calc, learnCatalog) {
  const insights = Array.isArray(learnCatalog?.insights) ? learnCatalog.insights : [];
  return insights.find((item) => item.calcSlug === calc.slug) ?? null;
}

function buildNavFooterLinks() {
  return `
    <nav class="ssr-nav-links" aria-label="Primary sections">
      <a href="${BASE_PATH}/">All 42 Calculators</a>
      <a href="${BASE_PATH}/learn">Learn Lab</a>
      <a href="${BASE_PATH}/tools">Tools Lab</a>
      <a href="${BASE_PATH}/about">About &amp; Privacy</a>
      <a href="${BASE_PATH}/android">Android App</a>
    </nav>
  `;
}

export function buildHomeBodyHtml(calculators) {
  const grouped = new Map();
  for (const calc of calculators) {
    const list = grouped.get(calc.category) ?? [];
    list.push(calc);
    grouped.set(calc.category, list);
  }

  const sectionsHtml = [...grouped.entries()]
    .map(([category, items]) => {
      const links = items
        .map(
          (calc) =>
            `<li><a href="${BASE_PATH}/${escapeHtml(calc.slug)}">${escapeHtml(calc.name)} Calculator</a> — ${escapeHtml(calc.subtitle)}</li>`
        )
        .join('');
      return `
        <section class="ssr-section">
          <h2>${escapeHtml(categoryLabel(category))} Calculators (${items.length})</h2>
          <ul class="ssr-link-list">${links}</ul>
        </section>
      `;
    })
    .join('');

  return `
    <main class="ssr-shell">
      <header class="ssr-header">
        <p class="ssr-eyebrow">100% Client-Side · Offline PWA · Zero Servers</p>
        <h1>CalcHub — ${calculators.length} Offline-First Financial Calculators</h1>
        <p class="ssr-lead">
          Plan SIP, Step-Up SIP, Home Loan EMI, Income Tax FY26, PPF, NPS, FIRE, CAGR, and ${calculators.length} total Indian personal finance tools directly in your browser. All calculations and preferences stay locally on your device.
        </p>
        ${buildNavFooterLinks()}
      </header>
      <div class="ssr-grid">
        ${sectionsHtml}
      </div>
      <footer class="ssr-footer">
        <p>${escapeHtml(EDUCATIONAL_NOTICE)}</p>
      </footer>
    </main>
  `;
}

export function buildCalculatorBodyHtml(calc, calculators, learnCatalog) {
  const catLabel = categoryLabel(calc.category);
  const insight = findInsightForCalc(calc, learnCatalog);
  const related = calculators
    .filter((item) => item.category === calc.category && item.slug !== calc.slug)
    .slice(0, 6);

  const relatedLinksHtml = related
    .map(
      (item) =>
        `<li><a href="${BASE_PATH}/${escapeHtml(item.slug)}">${escapeHtml(item.name)} Calculator</a> — ${escapeHtml(item.subtitle)}</li>`
    )
    .join('');

  const insightBlock = insight
    ? `
      <section class="ssr-section">
        <h2>Key Financial Insight</h2>
        <p><strong>Try this scenario:</strong> ${escapeHtml(insight.prompt)}</p>
        <p>${escapeHtml(insight.takeaway)}</p>
      </section>
    `
    : '';

  const faqItems = buildCalculatorFaqItems(calc, insight);
  const faqHtml = faqItems
    .map(
      (item) => `
        <div class="ssr-faq-item">
          <h3>${escapeHtml(item.question)}</h3>
          <p>${escapeHtml(item.answer)}</p>
        </div>
      `
    )
    .join('');

  return `
    <main class="ssr-shell">
      <nav class="ssr-breadcrumb" aria-label="Breadcrumb">
        <a href="${BASE_PATH}/">All Calculators</a>
        <span>/</span>
        <span>${escapeHtml(catLabel)}</span>
        <span>/</span>
        <strong aria-current="page">${escapeHtml(calc.name)}</strong>
      </nav>

      <header class="ssr-header">
        <p class="ssr-eyebrow">${escapeHtml(catLabel)} · Offline Client-Side Calculator</p>
        <h1>${escapeHtml(calc.name)} Calculator</h1>
        <p class="ssr-lead">
          ${escapeHtml(calc.subtitle)}. Run instant offline projections (sample benchmark: ${escapeHtml(calc.sampleValue)}) with interactive charts, milestone tables, and zero server uploads.
        </p>
        ${buildNavFooterLinks()}
      </header>

      <section class="ssr-section">
        <h2>Formula &amp; Methodology</h2>
        <p><code>${escapeHtml(calc.formula)}</code></p>
        <p>All inputs are computed locally in TypeScript inside your browser runtime for instant offline feedback.</p>
      </section>

      ${insightBlock}

      <section class="ssr-section">
        <h2>Frequently Asked Questions</h2>
        ${faqHtml}
      </section>

      ${
        related.length > 0
          ? `
        <nav class="ssr-section" aria-label="Related calculators">
          <h2>Related ${escapeHtml(catLabel)} Calculators</h2>
          <ul class="ssr-link-list">${relatedLinksHtml}</ul>
        </nav>
      `
          : ''
      }

      <footer class="ssr-footer">
        <p>${escapeHtml(EDUCATIONAL_NOTICE)}</p>
      </footer>
    </main>
  `;
}

function buildCalculatorFaqItems(calc, insight) {
  const catLabel = categoryLabel(calc.category);
  return [
    {
      question: `How does the ${calc.name} Calculator compute results?`,
      answer: `${calc.name} (${calc.subtitle}) uses the formula: ${calc.formula}. Calculations run locally in your browser with zero external requests.`
    },
    {
      question: `What is a practical way to test scenarios in the ${calc.name} Calculator?`,
      answer: insight
        ? `${insight.prompt} ${insight.takeaway}`
        : `Adjust the sliders or numeric fields to compare short-term vs. long-term ${catLabel.toLowerCase()} scenarios (sample benchmark: ${calc.sampleValue}).`
    },
    {
      question: `Is my financial data private when using CalcHub's ${calc.name} tool?`,
      answer: `Yes. CalcHub is 100% client-side and works offline as a PWA. Financial inputs stay on your device. ${EDUCATIONAL_NOTICE}`
    }
  ];
}

export function buildExtraRouteBodyHtml(slug, calculators, learnCatalog) {
  const topPopular = calculators.filter((c) => c.isPopular).slice(0, 6);
  const quickLinks = topPopular
    .map((c) => `<li><a href="${BASE_PATH}/${escapeHtml(c.slug)}">${escapeHtml(c.name)} Calculator</a></li>`)
    .join('');

  if (slug === 'learn') {
    const playbooksCount = Array.isArray(learnCatalog?.playbooks) ? learnCatalog.playbooks.length : 5;
    const guessesCount = Array.isArray(learnCatalog?.guesses) ? learnCatalog.guesses.length : 10;
    const mythsCount = Array.isArray(learnCatalog?.myths) ? learnCatalog.myths.length : 12;
    const missionsCount = Array.isArray(learnCatalog?.missions) ? learnCatalog.missions.length : 12;
    return `
      <main class="ssr-shell">
        <header class="ssr-header">
          <p class="ssr-eyebrow">Interactive Financial Literacy · 100% Offline</p>
          <h1>Learn &amp; Financial Lab</h1>
          <p class="ssr-lead">
            Build financial intuition with ${playbooksCount} guided Life-Stage Playbooks, ${guessesCount} zero-typing Guess First slider challenges, ${mythsCount} Myth vs. Math cards, and ${missionsCount} live Sandbox Missions across all ${calculators.length} calculators.
          </p>
          ${buildNavFooterLinks()}
        </header>
        <section class="ssr-section">
          <h2>Popular Calculators to Explore</h2>
          <ul class="ssr-link-list">${quickLinks}</ul>
        </section>
        <footer class="ssr-footer"><p>${escapeHtml(EDUCATIONAL_NOTICE)}</p></footer>
      </main>
    `;
  }

  if (slug === 'tools') {
    return `
      <main class="ssr-shell">
        <header class="ssr-header">
          <p class="ssr-eyebrow">Offline Tools Lab &amp; Vault · 100% Client-Side</p>
          <h1>Tools Lab &amp; Scenario Vault</h1>
          <p class="ssr-lead">
            Convert INR to Lakhs and Crores, check Rule of 72/114/144 doubling horizons, compare SIP vs. Home Loan prepayment, browse all ${calculators.length} formulas, and restore locally saved scenarios.
          </p>
          ${buildNavFooterLinks()}
        </header>
        <section class="ssr-section">
          <h2>Popular Calculators to Explore</h2>
          <ul class="ssr-link-list">${quickLinks}</ul>
        </section>
        <footer class="ssr-footer"><p>${escapeHtml(EDUCATIONAL_NOTICE)}</p></footer>
      </main>
    `;
  }

  if (slug === 'android') {
    return `
      <main class="ssr-shell">
        <header class="ssr-header">
          <p class="ssr-eyebrow">Native Android Companion · Open Source</p>
          <h1>CalcHub for Android</h1>
          <p class="ssr-lead">
            Install the native offline Android app with all ${calculators.length} financial calculators, 4 adaptive visual skins, Interactive Learn Lab, Tools Lab, and zero network permissions.
          </p>
          ${buildNavFooterLinks()}
        </header>
        <section class="ssr-section">
          <h2>Try Popular Calculators in Browser Now</h2>
          <ul class="ssr-link-list">${quickLinks}</ul>
        </section>
        <footer class="ssr-footer"><p>${escapeHtml(EDUCATIONAL_NOTICE)}</p></footer>
      </main>
    `;
  }

  // 'about' and 'privacy'
  const heading = slug === 'privacy' ? 'Privacy & Local Storage Architecture' : 'About CalcHub & Privacy';
  return `
    <main class="ssr-shell">
      <header class="ssr-header">
        <p class="ssr-eyebrow">Open Source · Client-Side Math · Privacy-First</p>
        <h1>${heading}</h1>
        <p class="ssr-lead">
          CalcHub executes all ${calculators.length} financial formulas locally in your browser runtime. Salaries, loans, tax deductions, favorites, and Learn Lab progress never leave your device.
        </p>
        ${buildNavFooterLinks()}
      </header>
      <section class="ssr-section">
        <h2>Local Storage &amp; Privacy Controls</h2>
        <p>Preferences and favorites stay strictly in browser localStorage with one-click JSON export and clear controls. Optional usage metrics are disabled by default and honor Global Privacy Control (GPC) and Do Not Track.</p>
      </section>
      <section class="ssr-section">
        <h2>Explore Calculators</h2>
        <ul class="ssr-link-list">${quickLinks}</ul>
      </section>
      <footer class="ssr-footer"><p>${escapeHtml(EDUCATIONAL_NOTICE)}</p></footer>
    </main>
  `;
}

export function buildRouteMetadata(route, calculators, learnCatalog) {
  if (route.kind === 'home') {
    const title = `CalcHub — ${calculators.length} Offline-First Financial Calculators (PWA)`;
    const description = `${calculators.length} private client-side Indian financial calculators (SIP, Home Loan EMI, Income Tax FY26, PPF, FIRE, CAGR) with interactive charts and offline PWA support.`;
    const canonicalUrl = SITE_ROOT_URL;
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'CalcHub Web',
      url: SITE_ROOT_URL,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript for interactive charts',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      description
    };
    return { title, description, canonicalUrl, ogUrl: canonicalUrl, jsonLd };
  }

  if (route.kind === 'calc') {
    const { calc } = route;
    const catLabel = categoryLabel(calc.category);
    const title = `${calc.name} Calculator — CalcHub Web`;
    const description = `Free offline ${calc.name} calculator (${catLabel}): ${calc.subtitle}. Formula: ${calc.formula}. 100% client-side with interactive charts and milestone tables.`;
    const canonicalUrl = `${SITE_ROOT_URL}${calc.slug}/`;
    const insight = findInsightForCalc(calc, learnCatalog);
    const faqItems = buildCalculatorFaqItems(calc, insight);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: `${calc.name} Calculator — CalcHub Web`,
          url: canonicalUrl,
          applicationCategory: 'FinanceApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
          description
        },
        {
          '@type': 'FAQPage',
          mainEntity: faqItems.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer
            }
          }))
        }
      ]
    };
    return { title, description, canonicalUrl, ogUrl: canonicalUrl, jsonLd };
  }

  const slug = route.slug;
  if (slug === 'learn') {
    const title = 'Learn & Financial Lab — CalcHub Web';
    const description =
      'Interactive offline financial literacy lab with Life-Stage Playbooks, Guess First slider challenges, Myth vs. Math cards, and live Sandbox Missions.';
    const canonicalUrl = `${SITE_ROOT_URL}learn/`;
    return {
      title,
      description,
      canonicalUrl,
      ogUrl: canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: title,
        url: canonicalUrl,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        description
      }
    };
  }

  if (slug === 'tools') {
    const title = 'Tools Lab & Scenario Vault — CalcHub Web';
    const description = `Offline Indian finance Tools Lab: INR unit converter, Rule of 72/114/144, SIP vs. Home Loan prepayment comparison, local Scenario Vault, and all ${calculators.length} formulas.`;
    const canonicalUrl = `${SITE_ROOT_URL}tools/`;
    return {
      title,
      description,
      canonicalUrl,
      ogUrl: canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: title,
        url: canonicalUrl,
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        description
      }
    };
  }

  if (slug === 'android') {
    const title = 'Download CalcHub Android App — CalcHub Web';
    const description = `Download CalcHub for Android: ${calculators.length} offline financial calculators, 4 visual themes, Interactive Learn Lab, and zero network permissions.`;
    const canonicalUrl = `${SITE_ROOT_URL}android/`;
    return {
      title,
      description,
      canonicalUrl,
      ogUrl: canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'CalcHub: Financial Calculator',
        operatingSystem: 'Android',
        applicationCategory: 'FinanceApplication',
        url: canonicalUrl,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        description
      }
    };
  }

  const aboutCanonical = `${SITE_ROOT_URL}about/`;
  if (slug === 'privacy') {
    const title = 'Privacy & Local Storage — CalcHub Web';
    const description =
      'Privacy architecture of CalcHub Web: 100% client-side financial math, browser localStorage preferences, GPC/DNT respect, and zero remote calculation uploads.';
    return {
      title,
      description,
      canonicalUrl: aboutCanonical,
      ogUrl: aboutCanonical,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'AboutPage',
        name: title,
        url: aboutCanonical,
        description
      }
    };
  }

  const title = 'About & Privacy — CalcHub Web';
  const description = `About CalcHub Web: open-source, 100% client-side suite of ${calculators.length} Indian financial calculators with localStorage persistence and Android parity.`;
  return {
    title,
    description,
    canonicalUrl: aboutCanonical,
    ogUrl: aboutCanonical,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: title,
      url: aboutCanonical,
      description
    }
  };
}

function replaceMetaAttr(html, attrName, attrValue, newContent) {
  const escaped = escapeHtml(newContent);
  const re = new RegExp(
    `(<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${attrValue}["'][^>]*\\bcontent\\s*=\\s*)(["'])[^"']*\\2([^>]*>)`,
    'i'
  );
  if (re.test(html)) {
    return html.replace(re, `$1"${escaped}"$3`);
  }
  const reverseRe = new RegExp(
    `(<meta\\b[^>]*\\bcontent\\s*=\\s*)(["'])[^"']*\\2([^>]*\\b${attrName}\\s*=\\s*["']${attrValue}["'][^>]*>)`,
    'i'
  );
  if (reverseRe.test(html)) {
    return html.replace(reverseRe, `$1"${escaped}"$3`);
  }
  return html;
}

function stripJsonLdScripts(html) {
  const doubleMarker = 'type="application/ld+json"';
  const singleMarker = "type='application/ld+json'";
  let current = html;
  while (true) {
    const lower = current.toLowerCase();
    let idx = lower.indexOf(doubleMarker);
    if (idx === -1) idx = lower.indexOf(singleMarker);
    if (idx === -1) return current;
    const openStart = lower.lastIndexOf('<script', idx);
    const closeTag = '</script>';
    const closeEnd = lower.indexOf(closeTag, idx);
    if (openStart === -1 || closeEnd === -1) return current;
    let after = closeEnd + closeTag.length;
    while (after < current.length && /\s/.test(current[after])) after += 1;
    current = current.slice(0, openStart) + current.slice(after);
  }
}

export function renderRouteHtml(baseHtml, route, calculators, learnCatalog) {
  const meta = buildRouteMetadata(route, calculators, learnCatalog);

  let bodyHtml = '';
  if (route.kind === 'home') {
    bodyHtml = buildHomeBodyHtml(calculators);
  } else if (route.kind === 'calc') {
    bodyHtml = buildCalculatorBodyHtml(route.calc, calculators, learnCatalog);
  } else {
    bodyHtml = buildExtraRouteBodyHtml(route.slug, calculators, learnCatalog);
  }

  let out = baseHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(meta.title)}</title>`);
  out = replaceMetaAttr(out, 'name', 'description', meta.description);
  out = replaceMetaAttr(out, 'property', 'og:title', meta.title);
  out = replaceMetaAttr(out, 'property', 'og:description', meta.description);
  out = replaceMetaAttr(out, 'property', 'og:url', meta.ogUrl);
  out = replaceMetaAttr(out, 'property', 'og:image', OG_IMAGE_URL);
  out = replaceMetaAttr(out, 'name', 'twitter:title', meta.title);
  out = replaceMetaAttr(out, 'name', 'twitter:description', meta.description);
  out = replaceMetaAttr(out, 'name', 'twitter:image', OG_IMAGE_URL);

  out = out.replace(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*>\s*/gi, '');
  out = stripJsonLdScripts(out);

  const headInject =
    `\n    <link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />\n` +
    `    <script type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>\n`;

  out = out.replace(/<\/head>/i, `${headInject}  </head>`);
  out = out.replace(/<div\s+id=["']app["']\s*><\/div>/i, `<div id="app">${bodyHtml}</div>`);

  return out;
}
