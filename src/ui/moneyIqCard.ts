import type { CategoryMastery, LearnSummary } from '../logic/learnEngine';

const CATEGORY_HEX: Record<string, string> = {
  investment: '#2DD4BF',
  loan: '#F59E0B',
  tax: '#38BDF8',
  retirement: '#FB7185',
  trading: '#A3E635',
  other: '#60A5FA'
};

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

/**
 * Generates and downloads an offline Money IQ Card PNG using HTML5 Canvas.
 * Runs 100% locally in the browser without external libraries or network calls.
 */
export function downloadMoneyIqCard(
  summary: LearnSummary,
  mastery: CategoryMastery[]
): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  // Obsidian aurora background
  const bgGrad = ctx.createLinearGradient(0, 0, 1080, 600);
  bgGrad.addColorStop(0, '#06080E');
  bgGrad.addColorStop(0.55, '#0D1322');
  bgGrad.addColorStop(1, '#12182E');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1080, 600);

  // Subtle glow orbs
  const orb1 = ctx.createRadialGradient(160, 110, 10, 160, 110, 280);
  orb1.addColorStop(0, 'rgba(45, 212, 191, 0.24)');
  orb1.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, 600, 420);

  const orb2 = ctx.createRadialGradient(920, 480, 10, 920, 480, 300);
  orb2.addColorStop(0, 'rgba(139, 92, 246, 0.24)');
  orb2.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(520, 180, 560, 420);

  // Outer glass border
  roundRect(ctx, 28, 28, 1024, 544, 28);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#34D399';
  ctx.font = '700 16px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('CALCHUB LEARN LAB · 100% OFFLINE CARD', 64, 82);

  ctx.fillStyle = '#F5F7FF';
  ctx.font = '800 44px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(summary.rank.title, 64, 138);

  ctx.fillStyle = '#B6C0D9';
  ctx.font = '500 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(summary.rank.tagline, 64, 174);

  // XP Pill on top right
  roundRect(ctx, 820, 64, 196, 62, 18);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#34D399';
  ctx.font = '800 26px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`${summary.totalXp} XP`, 846, 104);

  // 4 Stat boxes
  const stats = [
    { label: 'Insights', value: `${summary.insightsDone}/${summary.insightsTotal}` },
    { label: 'Missions', value: `${summary.missionsDone}/${summary.missionsTotal}` },
    { label: 'Myths', value: `${summary.mythsDone}/${summary.mythsTotal}` },
    { label: 'Guesses', value: `${summary.guessesDone}/${summary.guessesTotal}` }
  ];
  stats.forEach((st, idx) => {
    const x = 64 + idx * 242;
    const y = 212;
    roundRect(ctx, x, y, 224, 92, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#8C97B4';
    ctx.font = '700 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(st.label.toUpperCase(), x + 20, y + 34);

    ctx.fillStyle = '#F5F7FF';
    ctx.font = '800 30px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(st.value, x + 20, y + 72);
  });

  // 6 Category Mastery Rings
  mastery.forEach((cat, idx) => {
    const cx = 136 + idx * 160;
    const cy = 408;
    const radius = 44;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 9;
    ctx.stroke();

    if (cat.pct > 0) {
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + (Math.PI * 2 * cat.pct) / 100;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.strokeStyle = CATEGORY_HEX[cat.category] ?? '#34D399';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.fillStyle = '#F5F7FF';
    ctx.font = '800 20px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    const pctText = `${cat.pct}%`;
    const m = ctx.measureText(pctText);
    ctx.fillText(pctText, cx - m.width / 2, cy + 7);

    ctx.fillStyle = '#B6C0D9';
    ctx.font = '600 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
    const lblM = ctx.measureText(cat.label);
    ctx.fillText(cat.label, cx - lblM.width / 2, cy + 72);
  });

  // Footer
  ctx.fillStyle = '#8C97B4';
  ctx.font = '500 15px Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(
    `Playbooks: ${summary.playbooksDone}/${summary.playbooksTotal} · Overall Mastery: ${summary.overallPct}% · Educational Math Only`,
    64,
    538
  );

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = 'calchub-money-iq.png';
  a.click();
  return true;
}
