export interface DonutChartProps {
  primaryValue: number;
  secondaryValue: number;
  primaryColor?: string;
  secondaryColor?: string;
  centerLabel: string;
}

export interface GrowthSeriesPoint {
  label: string;
  base: number;
  total: number;
}

export interface GrowthChartOptions {
  compact?: boolean;
  idPrefix?: string;
}

export interface StackedBarPoint {
  label: string;
  primary: number;
  secondary: number;
}

export interface ComparisonBarItem {
  label: string;
  value: number;
  formattedValue: string;
  highlight?: boolean;
}

export type SecondaryChartData =
  | {
      kind: 'growthArea';
      title: string;
      baseLabel: string;
      totalLabel: string;
      points: GrowthSeriesPoint[];
    }
  | {
      kind: 'stackedBar';
      title: string;
      primaryLabel: string;
      secondaryLabel: string;
      bars: StackedBarPoint[];
    }
  | {
      kind: 'comparisonBar';
      title: string;
      items: ComparisonBarItem[];
    };

let svgIdSeq = 0;
function nextSvgId(prefix: string): string {
  svgIdSeq += 1;
  return `${prefix}-${svgIdSeq}`;
}

export function compactInr(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${(value / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(value / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `₹${(value / 1e3).toFixed(0)}k`;
  return `₹${Math.round(value)}`;
}

function esc(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const SPARKLINE_COLORS: Record<string, string> = {
  investment: 'var(--spark-investment, #34D399)',
  loan: 'var(--spark-loan, #F59E0B)',
  tax: 'var(--spark-tax, #38BDF8)',
  retirement: 'var(--spark-retirement, #FB7185)',
  trading: 'var(--spark-trading, #2DD4BF)',
  other: 'var(--spark-other, #A78BFA)'
};

/**
 * Sleek full-width inline neon sparkline SVG for Bento catalog cards.
 */
export function renderCardSparkline(category: string, slug: string): string {
  const stroke = SPARKLINE_COLORS[category] ?? 'var(--spark-investment, #34D399)';
  const gradId = nextSvgId('spark-grad');
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }

  const w = 200;
  const h = 34;
  const steps = 7;
  const pts: [number, number][] = [];
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const wave = ((hash >> ((i * 3) % 24)) & 7) / 7;
    const baseSlope = category === 'loan' ? 1 - t * 0.65 : t * 0.72;
    const normY = Math.min(0.92, Math.max(0.14, baseSlope * 0.75 + wave * 0.25));
    const x = 3 + t * (w - 6);
    const y = h - 4 - normY * (h - 9);
    pts.push([x, y]);
  }

  const poly = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area =
    `M ${pts[0][0].toFixed(1)} ${h - 2} ` +
    pts.map(([x, y]) => `L ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ') +
    ` L ${pts[pts.length - 1][0].toFixed(1)} ${h - 2} Z`;
  const last = pts[pts.length - 1];

  return `
    <svg class="card-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${stroke}" stop-opacity="0.28" />
          <stop offset="100%" stop-color="${stroke}" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#${gradId})" />
      <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6" fill="${stroke}" />
    </svg>
  `;
}

function downsampleEvenly<T>(items: T[], maxCount: number): T[] {
  if (items.length <= maxCount) return items;
  const sampled: T[] = [];
  for (let i = 0; i < maxCount; i += 1) {
    const idx = Math.round((i * (items.length - 1)) / (maxCount - 1));
    sampled.push(items[idx]);
  }
  return sampled;
}

/**
 * Miniature catalog card visualization driven by the calculator's own evaluated secondaryChart.
 */
export function renderCardPreviewChart(
  category: string,
  slug: string,
  chart: SecondaryChartData
): string {
  const accent = SPARKLINE_COLORS[category] ?? 'var(--spark-investment, #34D399)';
  const w = 200;
  const h = 34;

  if (chart.kind === 'growthArea') {
    if (!chart.points || chart.points.length < 2) {
      return renderCardSparkline(category, slug);
    }
    const sampled = downsampleEvenly(chart.points, 18);
    const allVals = sampled.flatMap((p) => [p.total, p.base]).filter(Number.isFinite);
    if (allVals.length === 0) {
      return renderCardSparkline(category, slug);
    }
    const minVal = Math.min(0, ...allVals);
    const maxVal = Math.max(...allVals, 1);
    const span = Math.max(maxVal - minVal, 1e-6);

    const coords = sampled.map((p, i) => {
      const x = 4 + (i / (sampled.length - 1)) * 190;
      const totalVal = Number.isFinite(p.total) ? p.total : 0;
      const baseVal = Number.isFinite(p.base) ? p.base : 0;
      const yTotal = 30 - ((totalVal - minVal) / span) * 24;
      const yBase = 30 - ((baseVal - minVal) / span) * 24;
      return { x, yTotal, yBase, total: totalVal, base: baseVal };
    });

    const gradId = nextSvgId('card-chart-grad');
    const last = coords[coords.length - 1];

    if (slug === 'step-up-sip') {
      const lineParts = [`M ${coords[0].x.toFixed(1)} ${coords[0].yTotal.toFixed(1)}`];
      for (let i = 1; i < coords.length; i += 1) {
        lineParts.push(`H ${coords[i].x.toFixed(1)} V ${coords[i].yTotal.toFixed(1)}`);
      }
      const strokePath = lineParts.join(' ');
      const areaPath =
        `M ${coords[0].x.toFixed(1)} 32 L ${coords[0].x.toFixed(1)} ${coords[0].yTotal.toFixed(1)} ` +
        lineParts.slice(1).join(' ') +
        ` L ${last.x.toFixed(1)} 32 Z`;

      return `
        <svg class="card-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" data-chart-kind="growthArea" data-chart-style="stepped" aria-hidden="true">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${accent}" stop-opacity="0.28" />
              <stop offset="100%" stop-color="${accent}" stop-opacity="0.01" />
            </linearGradient>
          </defs>
          <path d="${areaPath}" fill="url(#${gradId})" />
          <path d="${strokePath}" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="${last.x.toFixed(1)}" cy="${last.yTotal.toFixed(1)}" r="2.6" fill="${accent}" />
        </svg>
      `;
    }

    const totalPoly = coords.map((c) => `${c.x.toFixed(1)},${c.yTotal.toFixed(1)}`).join(' ');
    const areaPath =
      `M ${coords[0].x.toFixed(1)} 32 ` +
      coords.map((c) => `L ${c.x.toFixed(1)} ${c.yTotal.toFixed(1)}`).join(' ') +
      ` L ${last.x.toFixed(1)} 32 Z`;
    const showBase = coords.some((c) => Math.abs(c.total - c.base) > span * 0.03);
    const basePoly = showBase
      ? coords.map((c) => `${c.x.toFixed(1)},${c.yBase.toFixed(1)}`).join(' ')
      : '';

    return `
      <svg class="card-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" data-chart-kind="growthArea" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.28" />
            <stop offset="100%" stop-color="${accent}" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        <path d="${areaPath}" fill="url(#${gradId})" />
        ${
          showBase
            ? `<polyline fill="none" stroke="${accent}" stroke-opacity="0.34" stroke-width="1.2" stroke-dasharray="3 3" points="${basePoly}" />`
            : ''
        }
        <polyline fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${totalPoly}" />
        <circle cx="${last.x.toFixed(1)}" cy="${last.yTotal.toFixed(1)}" r="2.6" fill="${accent}" />
      </svg>
    `;
  }

  if (chart.kind === 'stackedBar') {
    if (!chart.bars || chart.bars.length === 0) {
      return renderCardSparkline(category, slug);
    }
    const sampled = downsampleEvenly(chart.bars, 12);
    const maxTotal = Math.max(
      ...sampled.map((b) => Math.max(0, b.primary) + Math.max(0, b.secondary)),
      1
    );
    const slotW = 192 / sampled.length;
    const barW = Math.max(4, Math.min(13, slotW * 0.64));

    const rects = sampled
      .map((b, i) => {
        const prim = Math.max(0, Number.isFinite(b.primary) ? b.primary : 0);
        const sec = Math.max(0, Number.isFinite(b.secondary) ? b.secondary : 0);
        const sum = prim + sec;
        const x = 4 + i * slotW + (slotW - barW) / 2;
        const totalH = Math.max(3, (sum / maxTotal) * 26);
        const primH = (prim / Math.max(sum, 1e-6)) * totalH;
        const secH = Math.max(0, totalH - primH);
        const ySec = 31 - totalH;
        const yPrim = 31 - primH;
        return `
          ${
            secH > 0.4
              ? `<rect x="${x.toFixed(1)}" y="${ySec.toFixed(1)}" width="${barW.toFixed(1)}" height="${secH.toFixed(1)}" rx="1.6" fill="var(--spark-secondary, #6366F1)" fill-opacity="0.48" />`
              : ''
          }
          ${
            primH > 0.4
              ? `<rect x="${x.toFixed(1)}" y="${yPrim.toFixed(1)}" width="${barW.toFixed(1)}" height="${primH.toFixed(1)}" rx="1.6" fill="${accent}" fill-opacity="0.92" />`
              : ''
          }
        `;
      })
      .join('');

    return `
      <svg class="card-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" data-chart-kind="stackedBar" aria-hidden="true">
        <line x1="4" y1="32" x2="196" y2="32" stroke="currentColor" stroke-opacity="0.14" stroke-width="1" />
        ${rects}
      </svg>
    `;
  }

  // comparisonBar
  if (!chart.items || chart.items.length === 0) {
    return renderCardSparkline(category, slug);
  }

  let rows: ComparisonBarItem[];
  if (chart.items.length <= 3) {
    rows = chart.items;
  } else {
    const picked = new Set<number>([0]);
    const hlIdx = chart.items.findIndex((item) => item.highlight);
    if (hlIdx > 0 && hlIdx < chart.items.length - 1) {
      picked.add(hlIdx);
    } else {
      let maxIdx = 1;
      for (let i = 1; i < chart.items.length - 1; i += 1) {
        if (Math.abs(chart.items[i].value) > Math.abs(chart.items[maxIdx].value)) {
          maxIdx = i;
        }
      }
      picked.add(maxIdx);
    }
    picked.add(chart.items.length - 1);
    rows = [...picked].sort((a, b) => a - b).map((idx) => chart.items[idx]);
  }

  const maxVal = Math.max(...rows.map((r) => (Number.isFinite(r.value) ? Math.abs(r.value) : 0)), 1);
  let highlightIdx = rows.findIndex((r) => r.highlight);
  if (highlightIdx === -1) {
    highlightIdx = 0;
    for (let i = 1; i < rows.length; i += 1) {
      if (Math.abs(rows[i].value) > Math.abs(rows[highlightIdx].value)) {
        highlightIdx = i;
      }
    }
  }

  const gradId = nextSvgId('card-chart-grad');
  const barH = rows.length === 1 ? 10 : rows.length === 2 ? 9 : 6.5;
  const ys = rows.length === 1 ? [12] : rows.length === 2 ? [5, 19] : [3, 13.75, 24.5];

  const barsSvg = rows
    .map((r, i) => {
      const y = ys[i];
      const val = Number.isFinite(r.value) ? Math.abs(r.value) : 0;
      const barWidth = Math.max(12, (val / maxVal) * 192);
      const isHighlighted = i === highlightIdx;
      return `
        <rect x="4" y="${y}" width="192" height="${barH}" rx="${(barH / 2).toFixed(2)}" fill="currentColor" fill-opacity="0.10" />
        <rect x="4" y="${y}" width="${barWidth.toFixed(1)}" height="${barH}" rx="${(barH / 2).toFixed(2)}" ${
          isHighlighted ? `fill="url(#${gradId})"` : `fill="${accent}" fill-opacity="0.38"`
        } />
      `;
    })
    .join('');

  return `
    <svg class="card-sparkline" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" data-chart-kind="comparisonBar" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.85" />
          <stop offset="100%" stop-color="${accent}" stop-opacity="1" />
        </linearGradient>
      </defs>
      ${barsSvg}
    </svg>
  `;
}

/**
 * 1. Glowing Animated Donut Breakdown Chart.
 */
export function renderDonutChart({
  primaryValue,
  secondaryValue,
  primaryColor = '#2DD4BF',
  secondaryColor = '#A3E635',
  centerLabel
}: DonutChartProps): string {
  const safePrimary = Math.max(0, Number.isFinite(primaryValue) ? primaryValue : 0);
  const safeSecondary = Math.max(0, Number.isFinite(secondaryValue) ? secondaryValue : 0);
  const total = safePrimary + safeSecondary;

  const size = 152;
  const strokeWidth = 19;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const secondaryFraction = total > 0 ? Math.min(1, Math.max(0, safeSecondary / total)) : 0;
  const dashOffset = circumference * (1 - secondaryFraction);
  const glowId = nextSvgId('donut-glow');

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Breakdown chart">
      <defs>
        <filter id="${glowId}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <circle
        cx="${size / 2}"
        cy="${size / 2}"
        r="${radius}"
        fill="none"
        stroke="${primaryColor}"
        stroke-width="${strokeWidth}"
        opacity="0.28"
      />
      <circle
        class="donut-arc"
        cx="${size / 2}"
        cy="${size / 2}"
        r="${radius}"
        fill="none"
        stroke="${secondaryColor}"
        stroke-width="${strokeWidth}"
        stroke-dasharray="${circumference.toFixed(2)}"
        stroke-dashoffset="${dashOffset.toFixed(2)}"
        stroke-linecap="round"
        filter="url(#${glowId})"
        transform="rotate(-90 ${size / 2} ${size / 2})"
      />
      <text
        x="50%"
        y="50%"
        text-anchor="middle"
        dominant-baseline="central"
        fill="currentColor"
        font-size="13"
        font-weight="800"
        class="tnum"
      >${esc(centerLabel)}</text>
    </svg>
  `;
}

/**
 * 2. Interactive Scrubbable Multi-Year Wealth Growth Area / Line Chart.
 */
export function renderGrowthAreaChart(
  points: GrowthSeriesPoint[],
  labels: { base: string; total: string; title?: string },
  colors: { primaryColor: string; secondaryColor: string },
  options: GrowthChartOptions = {}
): string {
  if (points.length < 2) return '';

  const compact = options.compact ?? false;
  const w = 440;
  const h = compact ? 150 : 196;
  const padL = compact ? 46 : 52;
  const padR = 14;
  const padT = compact ? 12 : 16;
  const padB = compact ? 24 : 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxY = Math.max(1, ...points.map((p) => Math.max(p.base, p.total)));

  const xAt = (idx: number) => padL + (idx / (points.length - 1)) * plotW;
  const yAt = (val: number) => padT + plotH - (Math.max(0, val) / maxY) * plotH;

  const totalLine = points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.total).toFixed(1)}`).join(' ');
  const baseLine = points.map((p, i) => `${xAt(i).toFixed(1)},${yAt(p.base).toFixed(1)}`).join(' ');
  const areaPath =
    `M ${xAt(0).toFixed(1)} ${(padT + plotH).toFixed(1)} ` +
    points.map((p, i) => `L ${xAt(i).toFixed(1)} ${yAt(p.total).toFixed(1)}`).join(' ') +
    ` L ${xAt(points.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.5, 1];
  const last = points[points.length - 1];
  const midIdx = Math.floor((points.length - 1) / 2);
  const gradId = nextSvgId(options.idPrefix ?? 'growth-area-grad');

  const scrubPayload = esc(
    JSON.stringify({
      points,
      baseLabel: labels.base,
      totalLabel: labels.total,
      maxY,
      w,
      h,
      padL,
      padR,
      padT,
      padB
    })
  );

  return `
    <div class="chart-card">
      <div class="chart-card-head">
        <span>${esc(labels.title ?? 'Wealth Projection Over Time')}</span>
        <div class="chart-inline-legend">
          <span><i style="background:${colors.primaryColor};"></i>${esc(labels.base)}</span>
          <span><i style="background:${colors.secondaryColor};"></i>${esc(labels.total)}</span>
        </div>
      </div>
      <div class="chart-scrub-wrap" data-scrub-growth="${scrubPayload}">
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Interactive growth area chart">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${colors.secondaryColor}" stop-opacity="0.36" />
              <stop offset="100%" stop-color="${colors.secondaryColor}" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          ${yTicks
            .map((t) => {
              const y = padT + plotH - t * plotH;
              return `
                <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.10" stroke-dasharray="3 3" />
                <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="currentColor" opacity="0.55" font-size="10" class="tnum">${esc(compactInr(maxY * t))}</text>
              `;
            })
            .join('')}
          <path d="${areaPath}" fill="url(#${gradId})" />
          <polyline fill="none" stroke="${colors.primaryColor}" stroke-width="2" stroke-dasharray="4 3" points="${baseLine}" />
          <polyline fill="none" stroke="${colors.secondaryColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" points="${totalLine}" />
          <circle cx="${xAt(points.length - 1).toFixed(1)}" cy="${yAt(last.total).toFixed(1)}" r="4.5" fill="${colors.secondaryColor}" />
          <line class="scrub-line" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="currentColor" stroke-opacity="0.45" stroke-dasharray="3 3" visibility="hidden" />
          <circle class="scrub-dot-base" cx="0" cy="0" r="4" fill="${colors.primaryColor}" stroke="#06070B" stroke-width="1.5" visibility="hidden" />
          <circle class="scrub-dot-total" cx="0" cy="0" r="5.5" fill="${colors.secondaryColor}" stroke="#06070B" stroke-width="2" visibility="hidden" />
          <text x="${xAt(0).toFixed(1)}" y="${h - 6}" text-anchor="start" fill="currentColor" opacity="0.55" font-size="10">${esc(points[0].label)}</text>
          <text x="${xAt(midIdx).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="currentColor" opacity="0.55" font-size="10">${esc(points[midIdx].label)}</text>
          <text x="${xAt(points.length - 1).toFixed(1)}" y="${h - 6}" text-anchor="end" fill="currentColor" opacity="0.55" font-size="10">${esc(last.label)}</text>
        </svg>
        <div class="chart-tooltip" hidden></div>
      </div>
    </div>
  `;
}

/**
 * 3. Interactive Stacked Column Bar Chart (e.g., Annual Principal vs. Interest).
 */
export function renderStackedBarChart(
  bars: StackedBarPoint[],
  labels: { primary: string; secondary: string; title?: string },
  colors: { primaryColor: string; secondaryColor: string }
): string {
  if (bars.length === 0) return '';

  const sampled =
    bars.length > 12
      ? bars.filter((_, i) => i % Math.ceil(bars.length / 10) === 0 || i === bars.length - 1)
      : bars;

  const w = 440;
  const h = 196;
  const padL = 52;
  const padR = 12;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxY = Math.max(1, ...sampled.map((b) => b.primary + b.secondary));
  const slotW = plotW / sampled.length;
  const barW = Math.min(28, Math.max(8, slotW * 0.62));

  return `
    <div class="chart-card">
      <div class="chart-card-head">
        <span>${esc(labels.title ?? 'Yearly Breakdown')}</span>
        <div class="chart-inline-legend">
          <span><i style="background:${colors.primaryColor};"></i>${esc(labels.primary)}</span>
          <span><i style="background:${colors.secondaryColor};"></i>${esc(labels.secondary)}</span>
        </div>
      </div>
      <div class="chart-scrub-wrap" data-scrub-stacked="true">
        <svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Interactive stacked bar chart">
          ${[0, 0.5, 1]
            .map((t) => {
              const y = padT + plotH - t * plotH;
              return `
                <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="currentColor" stroke-opacity="0.10" stroke-dasharray="3 3" />
                <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="currentColor" opacity="0.55" font-size="10" class="tnum">${esc(compactInr(maxY * t))}</text>
              `;
            })
            .join('')}
          ${sampled
            .map((b, i) => {
              const slotX = padL + i * slotW;
              const x = slotX + (slotW - barW) / 2;
              const pH = (Math.max(0, b.primary) / maxY) * plotH;
              const sH = (Math.max(0, b.secondary) / maxY) * plotH;
              const pY = padT + plotH - pH;
              const sY = pY - sH;
              return `
                <g
                  class="scrub-bar-group"
                  data-bar-label="${esc(b.label)}"
                  data-bar-primary="${b.primary}"
                  data-bar-secondary="${b.secondary}"
                  data-bar-primary-label="${esc(labels.primary)}"
                  data-bar-secondary-label="${esc(labels.secondary)}"
                >
                  <rect x="${slotX.toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${plotH}" fill="transparent" />
                  <rect x="${x.toFixed(1)}" y="${pY.toFixed(1)}" width="${barW.toFixed(1)}" height="${pH.toFixed(1)}" rx="3" fill="${colors.primaryColor}" opacity="0.82" />
                  <rect x="${x.toFixed(1)}" y="${sY.toFixed(1)}" width="${barW.toFixed(1)}" height="${sH.toFixed(1)}" rx="3" fill="${colors.secondaryColor}" />
                  <text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="currentColor" opacity="0.6" font-size="9">${esc(b.label)}</text>
                </g>
              `;
            })
            .join('')}
        </svg>
        <div class="chart-tooltip" hidden></div>
      </div>
    </div>
  `;
}

/**
 * 4. Horizontal Comparison Bar Chart (Regime comparisons, Buy vs Rent, Breakdown ratios).
 */
export function renderComparisonBarChart(
  items: ComparisonBarItem[],
  title: string,
  colors: { primaryColor: string; secondaryColor: string }
): string {
  if (items.length === 0) return '';
  const maxVal = Math.max(1, ...items.map((i) => Math.max(0, i.value)));

  return `
    <div class="chart-card">
      <div class="chart-card-head">
        <span>${esc(title)}</span>
      </div>
      <div class="compare-bars">
        ${items
          .map((item) => {
            const pct = Math.min(100, Math.max(4, (Math.max(0, item.value) / maxVal) * 100));
            const fill = item.highlight ? colors.secondaryColor : colors.primaryColor;
            return `
              <div class="compare-bar-row">
                <div class="compare-bar-meta">
                  <span>${esc(item.label)}</span>
                  <strong class="tnum">${esc(item.formattedValue)}</strong>
                </div>
                <div class="compare-bar-track">
                  <div class="compare-bar-fill" style="width:${pct.toFixed(1)}%;background:${fill};"></div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

/**
 * 5. Tabular Milestone / Schedule Progression Table.
 */
export function renderMilestoneTable(headers: string[], rows: string[][], includeCsvButton = false): string {
  if (rows.length === 0) return '';
  return `
    <div class="chart-card">
      <div class="chart-card-head">
        <span>Milestone Progression</span>
        ${
          includeCsvButton
            ? `<button type="button" class="btn-csv" id="download-milestone-csv">⬇ CSV</button>`
            : ''
        }
      </div>
      <div class="milestone-table-wrap">
        <table class="milestone-table tnum">
          <thead>
            <tr>
              ${headers.map((h) => `<th>${esc(h)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
                  <tr>
                    ${r.map((cell, idx) => `<td class="${idx === r.length - 1 ? 'kpi-gain' : ''}">${esc(cell)}</td>`).join('')}
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}
