import { fmtCompact, fmtCurrency, fmtPct } from '../data/calculatorSpecs';
import {
  CATEGORY_LABELS,
  computeCategoryMastery,
  computeLearnSummary,
  getPlaybookProgress,
  gradeGuess,
  isPlaybookStepComplete,
  LEARN_CATALOG,
  type CategoryMastery,
  type LearnCategory,
  type LearnGuess,
  type LearnMission,
  type LearnMyth,
  type LearnPlaybook
} from '../logic/learnEngine';
import type { LearnProgress } from '../storage/localStore';
import { renderCalculatorOrb } from '../ui/icons';

export type LearnTab = 'playbooks' | 'guesses' | 'myths' | 'missions';
export type MissionFilter = 'all' | 'todo' | 'solved';

export interface LearnPageViewState {
  baseUrl: string;
  progress: LearnProgress;
  activeTab: LearnTab;
  guessIndex: number;
  guessDraftValues: Record<string, number>;
  mythIndex: number;
  missionFilter: MissionFilter;
  missionCategory: 'all' | LearnCategory;
  calcNamesBySlug: Record<string, string>;
}

function esc(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function fmtUnitValue(value: number, unit: 'currency' | 'percent'): string {
  if (unit === 'percent') return fmtPct(value);
  return Math.abs(value) >= 100000 ? fmtCompact(value) : fmtCurrency(value);
}

export function renderMiniRingSvg(
  pct: number,
  category: LearnCategory,
  size = 64,
  stroke = 6
): string {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circ - (clamped / 100) * circ;
  const center = size / 2;

  return `
    <svg class="mastery-ring-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle
        class="mastery-ring-track"
        cx="${center}"
        cy="${center}"
        r="${r}"
        stroke-width="${stroke}"
        fill="none"
      />
      <circle
        class="mastery-ring-fill ring-${category}"
        cx="${center}"
        cy="${center}"
        r="${r}"
        stroke-width="${stroke}"
        fill="none"
        stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 ${center} ${center})"
      />
      <text x="${center}" y="${center + 4}" text-anchor="middle" class="mastery-ring-pct tnum">
        ${clamped}%
      </text>
    </svg>
  `;
}

function renderMasteryRings(mastery: CategoryMastery[]): string {
  return `
    <div class="mastery-rings-grid" aria-label="Category mastery rings">
      ${mastery
        .map(
          (m) => `
            <div class="mastery-ring-card">
              ${renderMiniRingSvg(m.pct, m.category)}
              <div class="mastery-ring-meta">
                <strong>${esc(m.label)}</strong>
                <span class="tnum">${m.completed}/${m.total}</span>
              </div>
            </div>
          `
        )
        .join('')}
    </div>
  `;
}

function renderPlaybooksTab(
  playbooks: LearnPlaybook[],
  progress: LearnProgress
): string {
  return `
    <div class="learn-playbooks-grid">
      ${playbooks
        .map((pb) => {
          const stats = getPlaybookProgress(pb, progress);
          const pct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
          return `
            <article class="panel playbook-card spotlight-card" data-cat="${pb.accentCategory}">
              <div class="playbook-head">
                <span class="cat-badge cat-${pb.accentCategory}">${esc(CATEGORY_LABELS[pb.accentCategory])}</span>
                <span class="playbook-time tnum">${pb.estimatedMins} min · ${stats.completed}/${stats.total}</span>
              </div>
              <h3>${esc(pb.title)}</h3>
              <p class="playbook-sub">${esc(pb.subtitle)}</p>

              <div class="learn-progress-bar" aria-label="${esc(pb.title)} progress">
                <div class="learn-progress-fill" style="width:${pct}%"></div>
              </div>

              <div class="playbook-steps-list">
                ${pb.steps
                  .map((step, idx) => {
                    const done = isPlaybookStepComplete(step, progress);
                    return `
                      <button
                        type="button"
                        class="playbook-step-btn ${done ? 'done' : ''}"
                        data-playbook-step-kind="${step.kind}"
                        data-playbook-step-ref="${esc(step.refId)}"
                      >
                        <span class="step-check tnum" aria-hidden="true">${done ? '✓' : idx + 1}</span>
                        <span class="step-text">${esc(step.label)}</span>
                        <span class="step-kind-tag">${esc(step.kind)}</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>

              ${
                stats.done
                  ? `
                    <details class="playbook-cheatsheet" open>
                      <summary>✓ Quest Complete — Unlocked Cheat-Sheet</summary>
                      <ul>
                        ${pb.cheatSheet.map((tip) => `<li>${esc(tip)}</li>`).join('')}
                      </ul>
                    </details>
                  `
                  : `
                    <div class="playbook-locked-hint">
                      Complete all ${stats.total} steps to unlock this playbook's cheat-sheet.
                    </div>
                  `
              }
            </article>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderGuessTab(
  guesses: LearnGuess[],
  state: LearnPageViewState
): string {
  const safeIndex = ((state.guessIndex % guesses.length) + guesses.length) % guesses.length;
  const guess = guesses[safeIndex];
  const saved = state.progress.completedGuesses[guess.id];
  const draft = state.guessDraftValues[guess.id] ?? saved?.guess ?? guess.slider.defaultValue;
  const calcName = state.calcNamesBySlug[guess.calcSlug] ?? guess.calcSlug;
  const revealed = saved ? gradeGuess(guess, saved.guess) : null;

  const min = guess.slider.min;
  const max = guess.slider.max;
  const span = Math.max(1, max - min);
  const guessPos = Math.max(0, Math.min(100, ((draft - min) / span) * 100));
  const actualPos = Math.max(0, Math.min(100, ((guess.actualValue - min) / span) * 100));

  return `
    <div class="learn-deck-shell">
      <div class="learn-deck-nav">
        <div class="learn-deck-dots" aria-label="Guess challenge progress">
          ${guesses
            .map((g, i) => {
              const isDone = Boolean(state.progress.completedGuesses[g.id]);
              return `
                <button
                  type="button"
                  class="deck-dot ${i === safeIndex ? 'active' : ''} ${isDone ? 'done' : ''}"
                  data-guess-jump="${i}"
                  aria-label="Challenge ${i + 1}: ${esc(g.title)}"
                ></button>
              `;
            })
            .join('')}
        </div>
        <span class="tnum learn-deck-counter">${safeIndex + 1} / ${guesses.length}</span>
      </div>

      <article class="panel guess-card spotlight-card" data-cat="${guess.category}">
        <div class="guess-card-top">
          <div style="display:flex;align-items:center;gap:10px;">
            ${renderCalculatorOrb(guess.calcSlug, guess.category, 34)}
            <div>
              <span class="cat-badge cat-${guess.category}">${esc(CATEGORY_LABELS[guess.category])}</span>
              <h2 class="guess-title">${esc(guess.title)}</h2>
            </div>
          </div>
          <span class="learn-xp-pill tnum">+${guess.xp} XP</span>
        </div>

        <div class="guess-card-body">
          <div class="guess-card-main">
            <p class="guess-prompt">${esc(guess.prompt)}</p>

            <div class="guess-slider-wrap">
              <input
                id="guess-range-input"
                class="range-slider"
                type="range"
                min="${guess.slider.min}"
                max="${guess.slider.max}"
                step="${guess.slider.step}"
                value="${draft}"
                data-guess-slider="${guess.id}"
                aria-label="Adjust your guess for ${esc(guess.title)}"
              />
              <div class="range-bounds">
                <span>${esc(fmtUnitValue(guess.slider.min, guess.unit))}</span>
                <span>${esc(fmtUnitValue(guess.slider.max, guess.unit))}</span>
              </div>
            </div>

            <div class="chip-row guess-snap-row" aria-label="Quick intuition presets">
              ${guess.slider.snapPills
                .map(
                  (p) => `
                    <button
                      type="button"
                      class="chip ${draft === p.value ? 'active' : ''}"
                      data-guess-snap="${guess.id}"
                      data-guess-snap-val="${p.value}"
                    >${esc(p.label)}</button>
                  `
                )
                .join('')}
            </div>

            ${
              !revealed
                ? `
                  <div class="guess-actions-row">
                    <button type="button" class="btn btn-get-app" id="lock-guess-btn" data-lock-guess="${guess.id}">
                      Lock My Guess &amp; Reveal
                    </button>
                    <button type="button" class="btn btn-ghost" data-guess-next="true">
                      Skip →
                    </button>
                  </div>
                `
                : ''
            }
          </div>

          <div class="guess-card-side">
            <div class="guess-readout-box">
              <span class="guess-readout-label">Your Intuition Guess</span>
              <strong class="guess-readout-val tnum" id="guess-live-value">
                ${esc(fmtUnitValue(draft, guess.unit))}
              </strong>
            </div>

            ${
              revealed
                ? `
                  <div class="guess-reveal-card grade-${revealed.grade}">
                    <div class="guess-reveal-head">
                      <span class="guess-grade-badge">${esc(revealed.label)}</span>
                      <span class="tnum guess-accuracy">${revealed.accuracyPct}% Intuition Match</span>
                    </div>
                    <strong class="guess-reveal-headline">${esc(guess.revealHeadline)}</strong>
                    <p class="guess-reveal-copy">${esc(guess.explanation)}</p>

                    <div class="guess-compare-bars" aria-label="Your guess compared with actual math">
                      <div class="guess-bar-row">
                        <span>Your Guess</span>
                        <div class="guess-bar-track">
                          <div class="guess-bar-fill is-guess" style="width:${guessPos.toFixed(1)}%"></div>
                        </div>
                        <strong class="tnum">${esc(fmtUnitValue(saved.guess, guess.unit))}</strong>
                      </div>
                      <div class="guess-bar-row">
                        <span>Actual Math</span>
                        <div class="guess-bar-track">
                          <div class="guess-bar-fill is-actual" style="width:${actualPos.toFixed(1)}%"></div>
                        </div>
                        <strong class="tnum kpi-gain">${esc(fmtUnitValue(guess.actualValue, guess.unit))}</strong>
                      </div>
                    </div>

                    <div class="guess-reveal-actions">
                      <button
                        type="button"
                        class="btn btn-primary"
                        data-open-calc-preset="${guess.calcSlug}"
                        data-preset-source="guess"
                        data-preset-id="${guess.id}"
                      >Explore in ${esc(calcName)} ↗</button>
                      <button type="button" class="btn" id="lock-guess-btn" data-lock-guess="${guess.id}">
                        Re-Lock New Guess
                      </button>
                      <button type="button" class="btn btn-get-app" data-guess-next="true">
                        Next Challenge →
                      </button>
                    </div>
                  </div>
                `
                : `
                  <div class="guess-side-preview">
                    <div class="side-preview-head">
                      ${renderCalculatorOrb(guess.calcSlug, guess.category, 28)}
                      <div>
                        <strong>Target Engine: ${esc(calcName)}</strong>
                        <span>Within ±${guess.tolerancePct}% counts as Sharp Intuition</span>
                      </div>
                    </div>
                    <p>Drag the slider or tap a quick preset chip, then lock your guess to see how close your financial intuition gets.</p>
                  </div>
                `
            }
          </div>
        </div>
      </article>
    </div>
  `;
}

function renderMythTab(myths: LearnMyth[], state: LearnPageViewState): string {
  const safeIndex = ((state.mythIndex % myths.length) + myths.length) % myths.length;
  const myth = myths[safeIndex];
  const answered = state.progress.answeredMyths[myth.id];
  const calcName = state.calcNamesBySlug[myth.calcSlug] ?? myth.calcSlug;
  const mythsCorrectCount = Object.values(state.progress.answeredMyths).filter((a) => a.correct).length;
  const mythsAnsweredCount = Object.keys(state.progress.answeredMyths).length;

  return `
    <div class="learn-deck-shell">
      <div class="learn-deck-nav">
        <div class="learn-deck-dots" aria-label="Myth card progress">
          ${myths
            .map((m, i) => {
              const ans = state.progress.answeredMyths[m.id];
              return `
                <button
                  type="button"
                  class="deck-dot ${i === safeIndex ? 'active' : ''} ${ans ? (ans.correct ? 'done' : 'missed') : ''}"
                  data-myth-jump="${i}"
                  aria-label="Card ${i + 1}"
                ></button>
              `;
            })
            .join('')}
        </div>
        <span class="tnum learn-deck-counter">${safeIndex + 1} / ${myths.length}</span>
      </div>

      <article class="panel myth-card spotlight-card" data-cat="${myth.category}">
        <div class="guess-card-top">
          <div style="display:flex;align-items:center;gap:10px;">
            ${renderCalculatorOrb(myth.calcSlug, myth.category, 34)}
            <div>
              <span class="cat-badge cat-${myth.category}">${esc(CATEGORY_LABELS[myth.category])}</span>
              <span class="myth-format-tag">${myth.format === 'myth_fact' ? 'Myth vs. Fact' : 'A vs. B Showdown'}</span>
            </div>
          </div>
          <span class="learn-xp-pill tnum">+${myth.xp} XP</span>
        </div>

        <div class="myth-card-body">
          <div class="myth-card-main">
            <h2 class="myth-hook">${esc(myth.hook)}</h2>

            <div class="myth-choices-grid">
              ${myth.choices
                .map((ch) => {
                  const isSelected = answered?.choiceId === ch.id;
                  const isCorrectChoice = myth.correctChoiceId === ch.id;
                  let stateClass = '';
                  if (answered) {
                    if (isCorrectChoice) stateClass = 'is-correct';
                    else if (isSelected) stateClass = 'is-wrong';
                    else stateClass = 'is-dim';
                  }
                  return `
                    <button
                      type="button"
                      class="myth-choice-btn ${stateClass}"
                      data-myth-answer="${myth.id}"
                      data-myth-choice="${ch.id}"
                      aria-pressed="${isSelected}"
                    >
                      <strong>${esc(ch.label)}</strong>
                      <span>${esc(ch.sublabel)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="myth-card-side">
            ${
              answered
                ? `
                  <div class="myth-verdict ${answered.correct ? 'is-right' : 'is-busted'}">
                    <div class="myth-verdict-badge">
                      ${answered.correct ? '✓ Spot On!' : '⚡ Good Catch — Here is the Math'}
                    </div>
                    <strong>${esc(myth.verdictTitle)}</strong>
                    <p>${esc(myth.explanation)}</p>
                    <div class="guess-reveal-actions">
                      <button
                        type="button"
                        class="btn btn-primary"
                        data-open-calc-preset="${myth.calcSlug}"
                        data-preset-source="myth"
                        data-preset-id="${myth.id}"
                      >Prove it in ${esc(calcName)} →</button>
                      <button type="button" class="btn btn-get-app" data-myth-next="true">
                        Next Card →
                      </button>
                    </div>
                  </div>
                `
                : `
                  <div class="myth-side-preview">
                    <div class="side-preview-head">
                      ${renderCalculatorOrb(myth.calcSlug, myth.category, 28)}
                      <div>
                        <strong>Proof Engine: ${esc(calcName)}</strong>
                        <span class="tnum">Deck Score: ${mythsCorrectCount}/${mythsAnsweredCount} spot on · +${myth.xp} XP</span>
                      </div>
                    </div>
                    <p>Tap either option to reveal the real formula outcome and open the preloaded calculator proof.</p>
                  </div>
                `
            }
          </div>
        </div>
      </article>
    </div>
  `;
}

function renderMissionsTab(
  missions: LearnMission[],
  state: LearnPageViewState
): string {
  const solvedSet = new Set(state.progress.completedMissions);
  const filtered = missions.filter((m) => {
    const isSolved = solvedSet.has(m.id);
    if (state.missionFilter === 'todo' && isSolved) return false;
    if (state.missionFilter === 'solved' && !isSolved) return false;
    if (state.missionCategory !== 'all' && m.category !== state.missionCategory) return false;
    return true;
  });

  const statusChips: { id: MissionFilter; label: string }[] = [
    { id: 'all', label: `All (${missions.length})` },
    { id: 'todo', label: `Todo (${missions.length - solvedSet.size})` },
    { id: 'solved', label: `Solved (${solvedSet.size})` }
  ];

  const catChips: { id: 'all' | LearnCategory; label: string }[] = [
    { id: 'all', label: 'All Topics' },
    { id: 'investment', label: 'Investment' },
    { id: 'loan', label: 'Loan' },
    { id: 'tax', label: 'Tax' },
    { id: 'retirement', label: 'Retirement' },
    { id: 'trading', label: 'Trading' },
    { id: 'other', label: 'Other' }
  ];

  return `
    <div class="learn-mission-filters">
      <div class="chip-row">
        ${statusChips
          .map(
            (c) => `
              <button
                type="button"
                class="chip ${state.missionFilter === c.id ? 'active' : ''}"
                data-mission-status-filter="${c.id}"
              >${esc(c.label)}</button>
            `
          )
          .join('')}
      </div>
      <div class="chip-row">
        ${catChips
          .map(
            (c) => `
              <button
                type="button"
                class="chip ${state.missionCategory === c.id ? 'active' : ''}"
                data-mission-cat-filter="${c.id}"
              >${esc(c.label)}</button>
            `
          )
          .join('')}
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="panel">No missions match your current filter.</div>`
        : `<div class="learn-missions-grid">
            ${filtered
              .map((m) => {
                const isSolved = solvedSet.has(m.id);
                const calcName = state.calcNamesBySlug[m.calcSlug] ?? m.calcSlug;
                return `
                  <article class="panel mission-card spotlight-card ${isSolved ? 'solved' : ''}" data-cat="${m.category}">
                    <div class="mission-card-head">
                      <div style="display:flex;align-items:center;gap:8px;">
                        ${renderCalculatorOrb(m.calcSlug, m.category, 32)}
                        <span class="cat-badge cat-${m.category}">${esc(CATEGORY_LABELS[m.category])}</span>
                      </div>
                      <span class="learn-xp-pill tnum ${isSolved ? 'is-solved' : ''}">
                        ${isSolved ? '✓ Solved' : `+${m.xp} XP`}
                      </span>
                    </div>
                    <h3>${esc(m.title)}</h3>
                    <p class="mission-story">${esc(m.story)}</p>
                    <div class="mission-goal-pill">Goal: ${esc(m.goalLabel)}</div>
                    <div class="mission-card-foot">
                      <span class="mission-calc-name">${esc(calcName)}</span>
                      <button
                        type="button"
                        class="btn ${isSolved ? '' : 'btn-get-app'}"
                        data-launch-mission="${m.id}"
                      >${isSolved ? 'Replay Sandbox →' : 'Launch Sandbox →'}</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`
    }
  `;
}

export function renderLearnPage(state: LearnPageViewState): string {
  const summary = computeLearnSummary(LEARN_CATALOG, state.progress);
  const mastery = computeCategoryMastery(LEARN_CATALOG, state.progress);

  const tabs: { id: LearnTab; label: string; count: string }[] = [
    { id: 'playbooks', label: 'Playbooks', count: `${summary.playbooksDone}/${summary.playbooksTotal}` },
    { id: 'guesses', label: 'Guess First', count: `${summary.guessesDone}/${summary.guessesTotal}` },
    { id: 'myths', label: 'Myth vs. Math', count: `${summary.mythsDone}/${summary.mythsTotal}` },
    { id: 'missions', label: 'Sandbox Missions', count: `${summary.missionsDone}/${summary.missionsTotal}` }
  ];

  let tabBody = '';
  if (state.activeTab === 'guesses') {
    tabBody = renderGuessTab(LEARN_CATALOG.guesses, state);
  } else if (state.activeTab === 'myths') {
    tabBody = renderMythTab(LEARN_CATALOG.myths, state);
  } else if (state.activeTab === 'missions') {
    tabBody = renderMissionsTab(LEARN_CATALOG.missions, state);
  } else {
    tabBody = renderPlaybooksTab(LEARN_CATALOG.playbooks, state.progress);
  }

  return `
    <div class="learn-shell">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="${state.baseUrl}" data-nav="home" data-reset-filter="true">All Calculators</a>
        <span class="crumb-sep">/</span>
        <strong aria-current="page">Learn Lab</strong>
      </nav>

      <section class="hero-banner learn-hero">
        <div class="learn-hero-top">
          <div>
            <span class="hero-eyebrow" style="margin-bottom:10px;">
              <span class="pulse-dot" aria-hidden="true"></span>
              Zero Typing · 100% On-Device Progress · ${summary.overallPct}% Mastery
            </span>
            <div class="learn-rank-row">
              <h1>${esc(summary.rank.title)}</h1>
              <span class="learn-xp-hero tnum">${summary.totalXp} XP</span>
            </div>
            <p>${esc(summary.rank.tagline)}</p>
          </div>
          <div class="learn-hero-actions">
            <button type="button" class="btn btn-get-app" id="download-money-iq-btn">
              ↓ Save Money IQ Card
            </button>
            <button type="button" class="btn btn-ghost" id="reset-learn-progress-btn">
              Reset Progress
            </button>
          </div>
        </div>

        <div class="learn-rank-bar-wrap">
          <div class="learn-rank-bar-head">
            <span>
              ${
                summary.nextRank
                  ? `Next Rank: <strong>${esc(summary.nextRank.title)}</strong> (${summary.nextRank.minXp - summary.totalXp} XP to go)`
                  : '<strong>Top Rank Reached!</strong>'
              }
            </span>
            <span class="tnum">${summary.insightsDone}/${summary.insightsTotal} Calculator Insights Unlocked</span>
          </div>
          <div class="learn-progress-bar">
            <div class="learn-progress-fill" style="width:${summary.rankProgressPct}%"></div>
          </div>
        </div>

        ${renderMasteryRings(mastery)}

        <div class="learn-medals-strip" aria-label="Milestone medals">
          ${summary.medals
            .map(
              (m) => `
                <div class="medal-pill ${m.unlocked ? 'unlocked' : ''}" title="${esc(m.medal.description)}">
                  <span aria-hidden="true">${m.unlocked ? '★' : '☆'}</span>
                  <span>${esc(m.medal.title)}</span>
                  <small class="tnum">${Math.min(m.current, m.threshold)}/${m.threshold}</small>
                </div>
              `
            )
            .join('')}
        </div>
      </section>

      <div class="learn-tabs-bar" role="tablist" aria-label="Learn Lab modes">
        ${tabs
          .map(
            (t) => `
              <button
                type="button"
                role="tab"
                aria-selected="${state.activeTab === t.id}"
                class="learn-tab-btn ${state.activeTab === t.id ? 'active' : ''}"
                data-learn-tab="${t.id}"
              >
                <span>${esc(t.label)}</span>
                <span class="learn-tab-count tnum">${esc(t.count)}</span>
              </button>
            `
          )
          .join('')}
      </div>

      <section class="learn-tab-content">
        ${tabBody}
      </section>
    </div>
  `;
}
