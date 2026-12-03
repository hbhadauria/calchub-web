import learnData from '../../shared/learn.json';
import type { EvaluatedCalculator } from '../data/calculatorSpecs';
import type { GuessGrade, LearnProgress } from '../storage/localStore';

export type LearnCategory = 'investment' | 'loan' | 'tax' | 'retirement' | 'trading' | 'other';
export type LearnMetricKey = 'primary' | 'donutSecondary' | 'donutPrimary';
export type PlaybookStepKind = 'mission' | 'guess' | 'myth' | 'insight';

export interface LearnRank {
  id: string;
  title: string;
  minXp: number;
  tagline: string;
}

export interface LearnMedalRule {
  kind: 'insights' | 'mythsCorrect' | 'guesses' | 'missions' | 'playbooks';
  threshold: number;
}

export interface LearnMedal {
  id: string;
  title: string;
  description: string;
  rule: LearnMedalRule;
}

export interface LearnPlaybookStep {
  kind: PlaybookStepKind;
  refId: string;
  label: string;
}

export interface LearnPlaybook {
  id: string;
  title: string;
  subtitle: string;
  accentCategory: LearnCategory;
  estimatedMins: number;
  steps: LearnPlaybookStep[];
  cheatSheet: string[];
}

export interface LearnGuessSlider {
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  snapPills: { label: string; value: number }[];
}

export interface LearnGuess {
  id: string;
  category: LearnCategory;
  calcSlug: string;
  title: string;
  prompt: string;
  metric: LearnMetricKey;
  unit: 'currency' | 'percent';
  slider: LearnGuessSlider;
  inputs: Record<string, number>;
  actualValue: number;
  tolerancePct: number;
  revealHeadline: string;
  explanation: string;
  xp: number;
}

export interface LearnMythChoice {
  id: string;
  label: string;
  sublabel: string;
}

export interface LearnMyth {
  id: string;
  category: LearnCategory;
  calcSlug: string;
  format: 'myth_fact' | 'versus';
  hook: string;
  choices: LearnMythChoice[];
  correctChoiceId: string;
  verdictTitle: string;
  explanation: string;
  proofInputs: Record<string, number>;
  xp: number;
}

export interface LearnMissionTarget {
  metric: LearnMetricKey;
  op: 'gte' | 'lte';
  value: number;
}

export interface LearnMissionHint {
  label: string;
  applyInputs: Record<string, number>;
}

export interface LearnMission {
  id: string;
  category: LearnCategory;
  calcSlug: string;
  title: string;
  story: string;
  goalLabel: string;
  startInputs: Record<string, number>;
  focusFields: string[];
  target: LearnMissionTarget;
  hint: LearnMissionHint;
  takeaway: string;
  xp: number;
}

export interface LearnInsight {
  id: string;
  calcSlug: string;
  category: LearnCategory;
  prompt: string;
  actionLabel: string;
  applyInputs: Record<string, number>;
  takeaway: string;
  xp: number;
}

export interface LearnCatalog {
  schemaVersion: number;
  ranks: LearnRank[];
  medals: LearnMedal[];
  playbooks: LearnPlaybook[];
  guesses: LearnGuess[];
  myths: LearnMyth[];
  missions: LearnMission[];
  insights: LearnInsight[];
}

export interface CategoryMastery {
  category: LearnCategory;
  label: string;
  completed: number;
  total: number;
  pct: number;
}

export interface UnlockedMedalStatus {
  medal: LearnMedal;
  unlocked: boolean;
  current: number;
  threshold: number;
}

export interface LearnSummary {
  totalXp: number;
  maxXp: number;
  rank: LearnRank;
  nextRank: LearnRank | null;
  rankProgressPct: number;
  insightsDone: number;
  insightsTotal: number;
  missionsDone: number;
  missionsTotal: number;
  guessesDone: number;
  guessesTotal: number;
  mythsDone: number;
  mythsTotal: number;
  mythsCorrect: number;
  playbooksDone: number;
  playbooksTotal: number;
  overallPct: number;
  medals: UnlockedMedalStatus[];
}

export interface DailySpotlight {
  kind: 'myth' | 'guess';
  id: string;
  category: LearnCategory;
  label: string;
  prompt: string;
  tab: 'myths' | 'guesses';
}

export const CATEGORY_LABELS: Record<LearnCategory, string> = {
  investment: 'Investment',
  loan: 'Loan',
  tax: 'Tax',
  retirement: 'Retirement',
  trading: 'Trading',
  other: 'Other'
};

export const LEARN_CATEGORIES: LearnCategory[] = [
  'investment',
  'loan',
  'tax',
  'retirement',
  'trading',
  'other'
];

export const LEARN_CATALOG = learnData as unknown as LearnCatalog;

export function extractMetricValue(
  evaluated: EvaluatedCalculator,
  metric: LearnMetricKey
): number {
  if (metric === 'donutSecondary') {
    return Number.isFinite(evaluated.donut.secondaryValue) ? evaluated.donut.secondaryValue : 0;
  }
  if (metric === 'donutPrimary') {
    return Number.isFinite(evaluated.donut.primaryValue) ? evaluated.donut.primaryValue : 0;
  }
  return Number.isFinite(evaluated.primaryNumeric) ? evaluated.primaryNumeric : 0;
}

export function evaluateMission(
  mission: LearnMission,
  evaluated: EvaluatedCalculator
): { solved: boolean; currentValue: number; progressPct: number } {
  const currentValue = extractMetricValue(evaluated, mission.target.metric);
  const targetVal = mission.target.value;

  if (mission.target.op === 'gte') {
    const solved = currentValue >= targetVal;
    const progressPct =
      targetVal > 0 ? Math.max(0, Math.min(100, Math.round((currentValue / targetVal) * 100))) : 100;
    return { solved, currentValue, progressPct };
  }

  const solved = currentValue <= targetVal;
  if (solved) {
    return { solved: true, currentValue, progressPct: 100 };
  }
  const ratio = currentValue > 0 ? targetVal / currentValue : 0;
  const progressPct = Math.max(4, Math.min(99, Math.round(ratio * 100)));
  return { solved: false, currentValue, progressPct };
}

export function gradeGuess(
  guess: LearnGuess,
  userGuess: number
): {
  actualValue: number;
  errorPct: number;
  accuracyPct: number;
  grade: GuessGrade;
  label: string;
} {
  const actualValue = guess.actualValue;
  const safeGuess = Number.isFinite(userGuess) ? userGuess : guess.slider.defaultValue;
  const denom = Math.max(1, Math.abs(actualValue));
  const errorPct = Math.abs(safeGuess - actualValue) / denom * 100;
  const accuracyPct = Math.max(0, Math.min(100, Math.round(100 - errorPct)));

  if (errorPct <= 5) {
    return { actualValue, errorPct, accuracyPct, grade: 'bullseye', label: 'Bullseye Intuition!' };
  }
  if (errorPct <= Math.max(5, guess.tolerancePct)) {
    return { actualValue, errorPct, accuracyPct, grade: 'close', label: 'Sharp Intuition!' };
  }
  return { actualValue, errorPct, accuracyPct, grade: 'surprise', label: 'Compounding Surprise!' };
}

export function isPlaybookStepComplete(step: LearnPlaybookStep, progress: LearnProgress): boolean {
  if (step.kind === 'insight') {
    return progress.completedInsights.includes(step.refId);
  }
  if (step.kind === 'mission') {
    return progress.completedMissions.includes(step.refId);
  }
  if (step.kind === 'guess') {
    return Boolean(progress.completedGuesses[step.refId]);
  }
  return Boolean(progress.answeredMyths[step.refId]);
}

export function getPlaybookProgress(
  playbook: LearnPlaybook,
  progress: LearnProgress
): { completed: number; total: number; done: boolean } {
  const total = playbook.steps.length;
  let completed = 0;
  for (const step of playbook.steps) {
    if (isPlaybookStepComplete(step, progress)) {
      completed += 1;
    }
  }
  return { completed, total, done: total > 0 && completed >= total };
}

export function computeCategoryMastery(
  catalog: LearnCatalog,
  progress: LearnProgress
): CategoryMastery[] {
  const insightsSet = new Set(progress.completedInsights);
  const missionsSet = new Set(progress.completedMissions);

  return LEARN_CATEGORIES.map((category) => {
    const catInsights = catalog.insights.filter((i) => i.category === category);
    const catMissions = catalog.missions.filter((m) => m.category === category);
    const catGuesses = catalog.guesses.filter((g) => g.category === category);
    const catMyths = catalog.myths.filter((m) => m.category === category);

    const total = catInsights.length + catMissions.length + catGuesses.length + catMyths.length;
    let completed = 0;

    for (const item of catInsights) {
      if (insightsSet.has(item.calcSlug)) completed += 1;
    }
    for (const item of catMissions) {
      if (missionsSet.has(item.id)) completed += 1;
    }
    for (const item of catGuesses) {
      if (progress.completedGuesses[item.id]) completed += 1;
    }
    for (const item of catMyths) {
      if (progress.answeredMyths[item.id]) completed += 1;
    }

    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      category,
      label: CATEGORY_LABELS[category],
      completed,
      total,
      pct
    };
  });
}

export function computeLearnSummary(
  catalog: LearnCatalog,
  progress: LearnProgress
): LearnSummary {
  const insightsSet = new Set(progress.completedInsights);
  const missionsSet = new Set(progress.completedMissions);

  let totalXp = 0;
  let maxXp = 0;
  let insightsDone = 0;
  for (const ins of catalog.insights) {
    maxXp += ins.xp;
    if (insightsSet.has(ins.calcSlug)) {
      totalXp += ins.xp;
      insightsDone += 1;
    }
  }

  let missionsDone = 0;
  for (const m of catalog.missions) {
    maxXp += m.xp;
    if (missionsSet.has(m.id)) {
      totalXp += m.xp;
      missionsDone += 1;
    }
  }

  let guessesDone = 0;
  for (const g of catalog.guesses) {
    maxXp += g.xp;
    if (progress.completedGuesses[g.id]) {
      totalXp += g.xp;
      guessesDone += 1;
    }
  }

  let mythsDone = 0;
  let mythsCorrect = 0;
  for (const m of catalog.myths) {
    maxXp += m.xp;
    const ans = progress.answeredMyths[m.id];
    if (ans) {
      totalXp += m.xp;
      mythsDone += 1;
      if (ans.correct) mythsCorrect += 1;
    }
  }

  let playbooksDone = 0;
  for (const pb of catalog.playbooks) {
    if (getPlaybookProgress(pb, progress).done) {
      playbooksDone += 1;
    }
  }

  const sortedRanks = [...catalog.ranks].sort((a, b) => a.minXp - b.minXp);
  let rank = sortedRanks[0];
  let nextRank: LearnRank | null = null;
  for (let i = 0; i < sortedRanks.length; i += 1) {
    if (totalXp >= sortedRanks[i].minXp) {
      rank = sortedRanks[i];
      nextRank = sortedRanks[i + 1] ?? null;
    }
  }

  let rankProgressPct = 100;
  if (nextRank) {
    const span = Math.max(1, nextRank.minXp - rank.minXp);
    rankProgressPct = Math.max(
      0,
      Math.min(100, Math.round(((totalXp - rank.minXp) / span) * 100))
    );
  }

  const metricCounts: Record<LearnMedalRule['kind'], number> = {
    insights: insightsDone,
    mythsCorrect,
    guesses: guessesDone,
    missions: missionsDone,
    playbooks: playbooksDone
  };

  const medals: UnlockedMedalStatus[] = catalog.medals.map((medal) => {
    const current = metricCounts[medal.rule.kind];
    return {
      medal,
      unlocked: current >= medal.rule.threshold,
      current,
      threshold: medal.rule.threshold
    };
  });

  const totalItems =
    catalog.insights.length +
    catalog.missions.length +
    catalog.guesses.length +
    catalog.myths.length;
  const doneItems = insightsDone + missionsDone + guessesDone + mythsDone;
  const overallPct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

  return {
    totalXp,
    maxXp,
    rank,
    nextRank,
    rankProgressPct,
    insightsDone,
    insightsTotal: catalog.insights.length,
    missionsDone,
    missionsTotal: catalog.missions.length,
    guessesDone,
    guessesTotal: catalog.guesses.length,
    mythsDone,
    mythsTotal: catalog.myths.length,
    mythsCorrect,
    playbooksDone,
    playbooksTotal: catalog.playbooks.length,
    overallPct,
    medals
  };
}

export function findInsightForSlug(
  catalog: LearnCatalog,
  slug: string
): LearnInsight | undefined {
  return catalog.insights.find((item) => item.calcSlug === slug);
}

export function pickDailySpotlight(
  catalog: LearnCatalog,
  progress: LearnProgress
): DailySpotlight {
  const nextMyth = catalog.myths.find((m) => !progress.answeredMyths[m.id]);
  if (nextMyth) {
    return {
      kind: 'myth',
      id: nextMyth.id,
      category: nextMyth.category,
      label: 'Quick Myth Check',
      prompt: nextMyth.hook,
      tab: 'myths'
    };
  }
  const nextGuess = catalog.guesses.find((g) => !progress.completedGuesses[g.id]);
  if (nextGuess) {
    return {
      kind: 'guess',
      id: nextGuess.id,
      category: nextGuess.category,
      label: 'Guess First',
      prompt: nextGuess.prompt,
      tab: 'guesses'
    };
  }
  const fallback = catalog.myths[0];
  return {
    kind: 'myth',
    id: fallback.id,
    category: fallback.category,
    label: 'Myth Replay',
    prompt: fallback.hook,
    tab: 'myths'
  };
}
