import { compactInr } from './charts';

const activeMetricFrames = new WeakMap<HTMLElement, number>();

interface ScrubGrowthPayload {
  points: { label: string; base: number; total: number }[];
  baseLabel: string;
  totalLabel: string;
  maxY: number;
  w: number;
  h: number;
  padL: number;
  padR: number;
  padT: number;
  padB: number;
}

function escapeHtmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Linear/Raycast-inspired cursor-tracking spotlight border & ambient glow.
 * Updates --mouse-x and --mouse-y CSS vars on hovered .spotlight-card elements.
 */
export function attachSpotlightCards(container: HTMLElement | Document = document): void {
  if (prefersReducedMotion()) return;

  container.addEventListener('pointermove', (event) => {
    const pointer = event as PointerEvent;
    const target = pointer.target as HTMLElement | null;
    const card = target?.closest<HTMLElement>('.spotlight-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${pointer.clientX - rect.left}px`);
    card.style.setProperty('--mouse-y', `${pointer.clientY - rect.top}px`);
  });
}

/**
 * Subtle 3D perspective tilt (--tilt-x / --tilt-y) on desktop fine-pointer Bento cards.
 */
export function attachCardTilt(container: HTMLElement | Document = document): void {
  if (prefersReducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;

  container.addEventListener('pointermove', (event) => {
    const pointer = event as PointerEvent;
    const target = pointer.target as HTMLElement | null;
    const card = target?.closest<HTMLElement>('.calc-card.spotlight-card');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((pointer.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((pointer.clientY - rect.top) / rect.height) * 2 - 1;
    const maxTilt = 3.5;
    const tiltY = Math.max(-maxTilt, Math.min(maxTilt, nx * maxTilt));
    const tiltX = Math.max(-maxTilt, Math.min(maxTilt, -ny * maxTilt));
    card.style.setProperty('--tilt-x', `${tiltX.toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${tiltY.toFixed(2)}deg`);
  });

  container.addEventListener('pointerout', (event) => {
    const pointer = event as PointerEvent;
    const target = pointer.target as HTMLElement | null;
    const card = target?.closest<HTMLElement>('.calc-card.spotlight-card');
    if (!card) return;
    const related = pointer.relatedTarget as Node | null;
    if (related && card.contains(related)) return;
    card.style.setProperty('--tilt-x', '0deg');
    card.style.setProperty('--tilt-y', '0deg');
  });
}

/**
 * Delegated interactive hover/touch scrubbing across growth area and stacked bar charts.
 */
export function attachChartScrubbers(container: HTMLElement | Document = document): void {
  const positionTooltip = (wrap: HTMLElement, tooltip: HTMLElement, clientX: number) => {
    const rect = wrap.getBoundingClientRect();
    const relX = clientX - rect.left;
    const tipW = tooltip.offsetWidth || 156;
    const placeLeft = relX > rect.width * 0.56 ? relX - tipW - 12 : relX + 12;
    const clampedLeft = Math.max(6, Math.min(rect.width - tipW - 6, placeLeft));
    tooltip.style.transform = `translate3d(${clampedLeft.toFixed(0)}px, 0, 0)`;
  };

  const hideScrub = (wrap: HTMLElement | null) => {
    if (!wrap) return;
    wrap.classList.remove('is-scrubbing');
    wrap.querySelectorAll('.scrub-bar-group.is-active').forEach((g) => g.classList.remove('is-active'));
    wrap.querySelector('.scrub-line')?.setAttribute('visibility', 'hidden');
    wrap.querySelector('.scrub-dot-base')?.setAttribute('visibility', 'hidden');
    wrap.querySelector('.scrub-dot-total')?.setAttribute('visibility', 'hidden');
    const tooltip = wrap.querySelector<HTMLElement>('.chart-tooltip');
    if (tooltip) tooltip.hidden = true;
  };

  const handlePointer = (event: Event) => {
    const pointer = event as PointerEvent;
    const target = pointer.target as HTMLElement | null;
    const wrap = target?.closest<HTMLElement>('.chart-scrub-wrap');
    if (!wrap) return;

    const svg = wrap.querySelector<SVGSVGElement>('.chart-svg');
    const tooltip = wrap.querySelector<HTMLElement>('.chart-tooltip');
    if (!svg || !tooltip) return;

    if (wrap.dataset.scrubGrowth) {
      let data: ScrubGrowthPayload;
      try {
        data = JSON.parse(wrap.dataset.scrubGrowth) as ScrubGrowthPayload;
      } catch {
        return;
      }
      if (!data.points || data.points.length < 2) return;

      const svgRect = svg.getBoundingClientRect();
      if (svgRect.width <= 0) return;

      const svgX = ((pointer.clientX - svgRect.left) / svgRect.width) * data.w;
      const plotW = data.w - data.padL - data.padR;
      const plotH = data.h - data.padT - data.padB;
      const frac = Math.max(0, Math.min(1, (svgX - data.padL) / Math.max(1, plotW)));
      const idx = Math.round(frac * (data.points.length - 1));
      const pt = data.points[idx];
      if (!pt) return;

      const x = data.padL + (idx / (data.points.length - 1)) * plotW;
      const yBase = data.padT + plotH - (Math.max(0, pt.base) / data.maxY) * plotH;
      const yTotal = data.padT + plotH - (Math.max(0, pt.total) / data.maxY) * plotH;

      const line = wrap.querySelector('.scrub-line');
      const dotBase = wrap.querySelector('.scrub-dot-base');
      const dotTotal = wrap.querySelector('.scrub-dot-total');
      line?.setAttribute('x1', x.toFixed(1));
      line?.setAttribute('x2', x.toFixed(1));
      line?.setAttribute('visibility', 'visible');

      dotBase?.setAttribute('cx', x.toFixed(1));
      dotBase?.setAttribute('cy', yBase.toFixed(1));
      dotBase?.setAttribute('visibility', 'visible');

      dotTotal?.setAttribute('cx', x.toFixed(1));
      dotTotal?.setAttribute('cy', yTotal.toFixed(1));
      dotTotal?.setAttribute('visibility', 'visible');

      const gain = pt.total - pt.base;
      tooltip.innerHTML = `
        <div class="chart-tooltip-title">${escapeHtmlText(pt.label)}</div>
        <div class="chart-tooltip-row"><span>${escapeHtmlText(data.totalLabel)}</span><strong>${compactInr(pt.total)}</strong></div>
        <div class="chart-tooltip-row"><span>${escapeHtmlText(data.baseLabel)}</span><strong>${compactInr(pt.base)}</strong></div>
        <div class="chart-tooltip-row chart-tooltip-gain"><span>Net Delta</span><strong>${gain >= 0 ? '+' : ''}${compactInr(gain)}</strong></div>
      `;
      tooltip.hidden = false;
      positionTooltip(wrap, tooltip, pointer.clientX);
      return;
    }

    if (wrap.dataset.scrubStacked) {
      const group = target?.closest<SVGGElement>('.scrub-bar-group');
      if (!group) return;
      wrap.classList.add('is-scrubbing');
      wrap.querySelectorAll('.scrub-bar-group.is-active').forEach((g) => g.classList.remove('is-active'));
      group.classList.add('is-active');

      const label = group.dataset.barLabel ?? '';
      const primary = Number(group.dataset.barPrimary ?? '0');
      const secondary = Number(group.dataset.barSecondary ?? '0');
      const pLabel = group.dataset.barPrimaryLabel ?? 'Primary';
      const sLabel = group.dataset.barSecondaryLabel ?? 'Secondary';

      tooltip.innerHTML = `
        <div class="chart-tooltip-title">${escapeHtmlText(label)}</div>
        <div class="chart-tooltip-row"><span>${escapeHtmlText(pLabel)}</span><strong>${compactInr(primary)}</strong></div>
        <div class="chart-tooltip-row chart-tooltip-gain"><span>${escapeHtmlText(sLabel)}</span><strong>${compactInr(secondary)}</strong></div>
        <div class="chart-tooltip-row"><span>Combined</span><strong>${compactInr(primary + secondary)}</strong></div>
      `;
      tooltip.hidden = false;
      positionTooltip(wrap, tooltip, pointer.clientX);
    }
  };

  container.addEventListener('pointermove', handlePointer);
  container.addEventListener('pointerdown', handlePointer);
  container.addEventListener('pointerout', (event) => {
    const pointer = event as PointerEvent;
    const target = pointer.target as HTMLElement | null;
    const wrap = target?.closest<HTMLElement>('.chart-scrub-wrap');
    if (!wrap) return;
    const related = pointer.relatedTarget as Node | null;
    if (related && wrap.contains(related)) return;
    hideScrub(wrap);
  });
}

/**
 * Positions the sliding active filter indicator pill behind the active .chip.
 */
export function syncSlidingPill(rowEl: HTMLElement | null): void {
  if (!rowEl) return;
  const indicator = rowEl.querySelector<HTMLElement>('.chip-indicator');
  const activeChip = rowEl.querySelector<HTMLElement>('.chip.active');
  if (!indicator || !activeChip) {
    if (indicator) indicator.style.opacity = '0';
    return;
  }

  const update = () => {
    indicator.style.opacity = '1';
    indicator.style.width = `${activeChip.offsetWidth}px`;
    indicator.style.height = `${activeChip.offsetHeight}px`;
    indicator.style.transform = `translate3d(${activeChip.offsetLeft}px, ${activeChip.offsetTop}px, 0)`;
  };

  requestAnimationFrame(update);
}

/**
 * Updates --slider-pct custom property on a range input for active-track gradient fills.
 */
export function syncSliderFill(inputEl: HTMLInputElement | null): void {
  if (!inputEl) return;
  const min = Number(inputEl.min || '0');
  const max = Number(inputEl.max || '100');
  const val = Number(inputEl.value || '0');
  const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 0;
  inputEl.style.setProperty('--slider-pct', `${pct.toFixed(2)}%`);
}

/**
 * Smooth rolling numeric counter for headline KPIs (~180ms cubic ease-out).
 */
export function animateMetric(
  el: HTMLElement | null,
  from: number,
  to: number,
  formatFn: (value: number) => string,
  durationMs = 180
): void {
  if (!el) return;
  const existing = activeMetricFrames.get(el);
  if (existing !== undefined) {
    cancelAnimationFrame(existing);
    activeMetricFrames.delete(el);
  }

  if (
    prefersReducedMotion() ||
    !Number.isFinite(from) ||
    !Number.isFinite(to) ||
    Math.abs(to - from) < 0.001
  ) {
    el.textContent = formatFn(to);
    return;
  }

  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / durationMs);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = from + (to - from) * eased;
    el.textContent = formatFn(current);
    if (t < 1) {
      activeMetricFrames.set(el, requestAnimationFrame(step));
    } else {
      el.textContent = formatFn(to);
      activeMetricFrames.delete(el);
    }
  };

  activeMetricFrames.set(el, requestAnimationFrame(step));
}
