import { describe, expect, it } from 'vitest';
import calculatorsJson from '../shared/calculators.json';
import { CALCULATOR_SPECS } from '../src/data/calculatorSpecs';
import mainTs from '../src/main.ts?raw';
import aboutTs from '../src/pages/aboutPage.ts?raw';
import androidTs from '../src/pages/androidPage.ts?raw';
import indexHtml from '../index.html?raw';
import {
  renderCardPreviewChart,
  renderCardSparkline,
  renderDonutChart,
  renderGrowthAreaChart,
  renderStackedBarChart
} from '../src/ui/charts';
import {
  CALCULATOR_ICON_MAP,
  renderCalculatorOrb,
  SEMANTIC_ICON_PATHS
} from '../src/ui/icons';

describe('UI charts, sparklines & semantic icons', () => {
  it('renders unique SVG gradient IDs for full-width card sparklines', () => {
    const a = renderCardSparkline('investment', 'sip');
    const b = renderCardSparkline('loan', 'emi');
    expect(a).toContain('class="card-sparkline"');
    expect(b).toContain('class="card-sparkline"');
    const idA = a.match(/id="(spark-grad-\d+)"/)?.[1];
    const idB = b.match(/id="(spark-grad-\d+)"/)?.[1];
    expect(idA).toBeTruthy();
    expect(idB).toBeTruthy();
    expect(idA).not.toBe(idB);
  });

  it('renders glowing donut chart SVG with center label', () => {
    const svg = renderDonutChart({
      primaryValue: 1200000,
      secondaryValue: 1123391,
      centerLabel: '48% Gain'
    });
    expect(svg).toContain('<svg');
    expect(svg).toContain('donut-arc');
    expect(svg).toContain('48% Gain');
  });

  it('renders scrubbable growth area and stacked bar charts with unique IDs', () => {
    const colors = { primaryColor: '#6366F1', secondaryColor: '#34D399' };
    const area1 = renderGrowthAreaChart(
      [
        { label: 'Yr 0', base: 0, total: 0 },
        { label: 'Yr 5', base: 600000, total: 824864 }
      ],
      { base: 'Invested', total: 'Total Wealth' },
      colors,
      { compact: true, idPrefix: 'hero-sip' }
    );
    const area2 = renderGrowthAreaChart(
      [
        { label: 'Yr 0', base: 0, total: 0 },
        { label: 'Yr 10', base: 1200000, total: 2323391 }
      ],
      { base: 'Invested', total: 'Total Wealth' },
      colors
    );

    expect(area1).toContain('data-scrub-growth=');
    expect(area1).toContain('class="scrub-line"');
    expect(area1).toContain('class="chart-tooltip"');
    const grad1 = area1.match(/id="(hero-sip-\d+)"/)?.[1];
    const grad2 = area2.match(/id="(growth-area-grad-\d+)"/)?.[1];
    expect(grad1).toBeTruthy();
    expect(grad2).toBeTruthy();
    expect(grad1).not.toBe(grad2);

    const stacked = renderStackedBarChart(
      [
        { label: 'Yr 1', primary: 120000, secondary: 8093 },
        { label: 'Yr 2', primary: 240000, secondary: 32000 }
      ],
      { primary: 'Invested', secondary: 'Returns' },
      colors
    );
    expect(stacked).toContain('data-scrub-stacked="true"');
    expect(stacked).toContain('class="scrub-bar-group"');
    expect(stacked).toContain('class="chart-tooltip"');
  });

  it('maps all 42 calculators meaningfully across 12 curated semantic icon tiles', () => {
    const semanticKeys = Object.keys(SEMANTIC_ICON_PATHS);
    expect(semanticKeys).toHaveLength(12);
    expect(new Set(Object.values(SEMANTIC_ICON_PATHS)).size).toBe(12);
    expect(calculatorsJson).toHaveLength(42);

    for (const calc of calculatorsJson) {
      const key = CALCULATOR_ICON_MAP[calc.slug];
      expect(key, `Missing semantic icon map for ${calc.slug}`).toBeTruthy();
      expect(SEMANTIC_ICON_PATHS[key], `Invalid semantic icon key for ${calc.slug}`).toBeTruthy();
      const tileHtml = renderCalculatorOrb(calc.slug, calc.category);
      expect(tileHtml).toContain('class="icon-tile');
      expect(tileHtml).toContain(`tile-${calc.category}`);
      expect(tileHtml).toContain('<svg');
    }
  });

  it('renders real per-calculator card preview charts across all 42 specs', () => {
    const seenKinds = new Set<string>();
    const gradientIds = new Set<string>();

    for (const calc of calculatorsJson) {
      const spec = CALCULATOR_SPECS[calc.slug];
      expect(spec, `Missing CALCULATOR_SPECS entry for ${calc.slug}`).toBeDefined();

      const defaults: Record<string, number> = {};
      for (const field of spec.fields) {
        defaults[field.key] = field.defaultValue;
      }
      const evaluated = spec.evaluate(defaults);
      seenKinds.add(evaluated.secondaryChart.kind);

      const svg = renderCardPreviewChart(calc.category, calc.slug, evaluated.secondaryChart);
      expect(svg).toContain('class="card-sparkline"');
      expect(svg).toContain(`data-chart-kind="${evaluated.secondaryChart.kind}"`);
      if (calc.slug === 'step-up-sip') {
        expect(svg).toContain('data-chart-style="stepped"');
      }

      const gradMatch = svg.match(/id="(card-chart-grad-\d+)"/);
      if (gradMatch) {
        expect(gradientIds.has(gradMatch[1])).toBe(false);
        gradientIds.add(gradMatch[1]);
      }
    }

    expect(seenKinds.has('growthArea')).toBe(true);
    expect(seenKinds.has('stackedBar')).toBe(true);
    expect(seenKinds.has('comparisonBar')).toBe(true);
  });
});

describe('Copy, Navigation & Theme hygiene rules', () => {
  const sources = [mainTs, aboutTs, androidTs];

  it('never includes guarantee copy or Open Calculator card buttons', () => {
    for (const content of sources) {
      expect(content).not.toMatch(/guarant/i);
      expect(content).not.toContain('Open Calculator');
    }
    expect(JSON.stringify(calculatorsJson)).not.toMatch(/guarant/i);
  });

  it('keeps Android package identifier restricted strictly to PLAY_STORE_URL', () => {
    const matches = mainTs.match(/com\.hsb\.calchub/g) ?? [];
    expect(matches).toHaveLength(1);
    expect(mainTs).toContain("const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hsb.calchub';");
    expect(aboutTs).not.toContain('com.hsb.calchub');
    expect(androidTs).not.toContain('com.hsb.calchub');
  });

  it('uses unified Get App navbar CTA, single live topbar search, clickable category breadcrumbs, and Aurora-only gradient controls', () => {
    expect(mainTs).toContain('data-open-get-app="true"');
    expect(mainTs).not.toContain('Install App (PWA)');
    expect(mainTs.match(/id="catalog-search"/g) ?? []).toHaveLength(1);
    expect(mainTs).not.toContain('topbar-search-trigger');
    expect(mainTs).toContain('data-nav-category=');
    expect(mainTs).toContain('Gradient washes apply to the Aurora skin only.');
    expect(mainTs).toContain('https://hbhadauria.github.io/');
  });

  it('isolates GA4 strictly to analytics module and exposes honest about disclosure & controls', () => {
    for (const content of [mainTs, aboutTs, androidTs, indexHtml]) {
      expect(content).not.toContain('googletagmanager');
      expect(content).not.toMatch(/\bgtag\s*\(/);
    }
    expect(aboutTs).toContain('id="privacy-analytics"');
    expect(aboutTs).toContain('id="analytics-opt-in"');
    expect(aboutTs).toContain('id="analytics-opt-out"');
    expect(aboutTs).toContain('What NEVER Leaves Your Device');
    expect(mainTs).toContain('/issues/new/choose');
    expect(mainTs).toContain('template=bug_report.md');
    expect(mainTs).toContain('template=feature_request.md');
    expect(aboutTs).toContain('Report Bug ↗');
    expect(aboutTs).toContain('Request Feature ↗');
  });

  it('defaults catalog to popular, renders icon-only theme button, mobile bottom nav, and decluttered about page', () => {
    expect(mainTs).toContain("let selectedFilter: 'all' | 'popular' | 'favorites' | Category = 'popular';");
    expect(mainTs).toContain('class="btn theme-icon-btn"');
    expect(mainTs).toContain('class="mobile-bottom-nav"');
    expect(mainTs).toContain('data-mobile-nav="calculators"');
    expect(mainTs).toContain('data-mobile-nav="search"');
    expect(mainTs).toContain('data-mobile-nav="favorites"');
    expect(mainTs).toContain('data-mobile-nav="about"');
    expect(indexHtml).toContain('viewport-fit=cover');
    expect(aboutTs).not.toContain('CalcHub vs. Traditional Cloud Calculators');
    expect(aboutTs).toContain('id="privacy-breakdown-details"');
  });

  it('keeps Calculators, Learn, and About aligned to the same container width without narrow shell caps', async () => {
    const fsSpec = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsSpec)) as {
      readFileSync: (path: URL, encoding: string) => string;
    };
    const mainCss = fs.readFileSync(new URL('../src/styles/main.css', import.meta.url), 'utf8');
    const chartsTs = fs.readFileSync(new URL('../src/ui/charts.ts', import.meta.url), 'utf8');
    expect(mainCss).toMatch(/\.about-shell\s*\{[^}]*width:\s*100%/);
    expect(mainCss).toMatch(/\.learn-shell\s*\{[^}]*width:\s*100%/);
    expect(mainCss).toContain('.learn-mission-filters .chip.active');
    expect(mainCss).toContain('.guess-snap-row .chip.active');
    expect(mainCss).toContain('padding-top: env(safe-area-inset-top, 0px);');
    expect(mainCss).toContain('top: calc(10px + env(safe-area-inset-top, 0px));');
    expect(mainCss).toContain('top: calc(8px + env(safe-area-inset-top, 0px));');
    expect(mainCss).toContain(':root[data-skin="minimal_black"] .icon-tile');
    expect(mainCss).toContain(':root[data-skin="minimal_black"] .cat-badge');
    expect(chartsTs).toContain('var(--spark-investment, #34D399)');
    expect(chartsTs).toContain('var(--spark-secondary, #6366F1)');
  });

  it('defines refined Ledger Paper tokens matching Android across light and dark modes', async () => {
    const fsSpec = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsSpec)) as {
      readFileSync: (path: URL, encoding: string) => string;
    };
    const tokensCss = fs.readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
    expect(tokensCss).toContain('--bg-app: #F6F2E9;');
    expect(tokensCss).toContain('--accent-primary: #0F5C44;');
    expect(tokensCss).toContain('--loss-ink: #B54826;');
    expect(tokensCss).toContain('--bg-app: #131210;');
  });
});
