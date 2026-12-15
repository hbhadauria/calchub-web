import type { EvaluatedCalculator } from '../data/calculatorSpecs';
import type { CalcHubSkin } from '../storage/localStore';

export interface VerdictCardOptions {
  slug: string;
  calculatorName: string;
  category: string;
  verdictHeadline: string;
  evaluated: EvaluatedCalculator;
  skin: CalcHubSkin;
}

interface CardPalette {
  bgStart: string;
  bgEnd: string;
  panelBg: string;
  border: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  ratioSecondary: string;
  glow: boolean;
}

function resolveCardPalette(skin: CalcHubSkin): CardPalette {
  if (skin === 'minimal_black') {
    return {
      bgStart: '#000000',
      bgEnd: '#000000',
      panelBg: 'rgba(255, 255, 255, 0.06)',
      border: 'rgba(255, 255, 255, 0.16)',
      inkPrimary: '#FFFFFF',
      inkSecondary: '#D4D4D8',
      inkMuted: '#9E9EA8',
      accent: '#FFFFFF',
      ratioSecondary: '#71717A',
      glow: false
    };
  }
  if (skin === 'ledger') {
    return {
      bgStart: '#F6F2E9',
      bgEnd: '#EFEAE0',
      panelBg: '#FFFDF8',
      border: '#DDD5C5',
      inkPrimary: '#171614',
      inkSecondary: '#57534E',
      inkMuted: '#635E54',
      accent: '#0F5C44',
      ratioSecondary: '#B54826',
      glow: false
    };
  }
  return {
    bgStart: '#06080E',
    bgEnd: '#12182E',
    panelBg: 'rgba(255, 255, 255, 0.06)',
    border: 'rgba(255, 255, 255, 0.14)',
    inkPrimary: '#F5F7FF',
    inkSecondary: '#B6C0D9',
    inkMuted: '#8C97B4',
    accent: '#34D399',
    ratioSecondary: '#6366F1',
    glow: true
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  const words = text.split(/\s+/);
  let line = '';
  let row = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      if (row === maxLines - 1) {
        ctx.fillText(`${line}...`, x, y + row * lineHeight);
        return;
      }
      ctx.fillText(line, x, y + row * lineHeight);
      line = words[i];
      row += 1;
    } else {
      line = testLine;
    }
  }
  if (line && row < maxLines) {
    ctx.fillText(line, x, y + row * lineHeight);
  }
}

/**
 * Renders and downloads an offline 1080x600 financial outcome summary card PNG via HTML5 Canvas.
 * Runs 100% locally in the browser with zero network calls.
 */
export function downloadVerdictCard(options: VerdictCardOptions): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const p = resolveCardPalette(options.skin);

  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 600);
  bgGrad.addColorStop(0, p.bgStart);
  bgGrad.addColorStop(1, p.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 600);

  if (p.glow) {
    const orb1 = ctx.createRadialGradient(160, 110, 10, 160, 110, 290);
    orb1.addColorStop(0, 'rgba(45, 212, 191, 0.20)');
    orb1.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, 620, 420);
  }

  roundRect(ctx, 28, 28, 1024, 544, 26);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Eyebrow + Category badge
  ctx.fillStyle = p.accent;
  ctx.font = '700 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CALCHUB · OFFLINE FINANCIAL SUMMARY', 64, 78);

  const catLabel = options.category.toUpperCase();
  roundRect(ctx, 856, 52, 160, 36, 18);
  ctx.fillStyle = p.panelBg;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = p.inkSecondary;
  ctx.font = '700 13px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  const catM = ctx.measureText(catLabel);
  ctx.fillText(catLabel, 936 - catM.width / 2, 75);

  // Title & Editorial Verdict
  ctx.fillStyle = p.inkPrimary;
  ctx.font = '800 34px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${options.calculatorName} Calculator`, 64, 128);

  ctx.fillStyle = p.inkSecondary;
  ctx.font = '500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  drawWrappedLines(ctx, options.verdictHeadline, 64, 164, 948, 28, 2);

  // Primary KPI block
  ctx.fillStyle = p.inkMuted;
  ctx.font = '700 14px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(options.evaluated.primaryLabel.toUpperCase(), 64, 240);

  ctx.fillStyle = p.accent;
  ctx.font = '800 50px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(options.evaluated.primaryFormatted, 64, 294);

  // Up to 3 KPI boxes
  const kpis = options.evaluated.kpis.slice(0, 3);
  const boxWidth = 304;
  kpis.forEach((k, idx) => {
    const x = 64 + idx * 324;
    const y = 328;
    roundRect(ctx, x, y, boxWidth, 102, 16);
    ctx.fillStyle = p.panelBg;
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = p.inkMuted;
    ctx.font = '700 13px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(k.label.toUpperCase().slice(0, 26), x + 20, y + 34);

    ctx.fillStyle = k.gain ? p.accent : p.inkPrimary;
    ctx.font = '800 26px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(k.value.slice(0, 20), x + 20, y + 76);
  });

  // Breakdown ratio bar
  const d = options.evaluated.donut;
  const total = Math.max(1e-6, Math.max(0, d.primaryValue) + Math.max(0, d.secondaryValue));
  const primaryFrac = Math.min(1, Math.max(0, d.primaryValue / total));
  const barX = 64;
  const barY = 468;
  const barW = 952;
  const barH = 14;

  roundRect(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = p.ratioSecondary;
  ctx.fill();

  if (primaryFrac > 0.01) {
    roundRect(ctx, barX, barY, Math.max(14, barW * primaryFrac), barH, 7);
    ctx.fillStyle = p.accent;
    ctx.fill();
  }

  ctx.fillStyle = p.inkSecondary;
  ctx.font = '600 14px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${d.primaryLabel} vs. ${d.secondaryLabel} (${d.centerLabel})`, 64, 504);

  // Footer
  ctx.fillStyle = p.inkMuted;
  ctx.font = '500 14px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CalcHub · 100% Client-Side Offline PWA · Educational Estimate Only', 64, 542);

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `calchub-${options.slug}-verdict.png`;
  a.click();
  return true;
}
