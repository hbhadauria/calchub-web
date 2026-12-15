import { fmtCompact } from '../data/calculatorSpecs';
import {
  compareSipVsPrepay,
  computeInrConversions,
  computeWealthRules
} from '../logic/toolsLab';
import type { SavedScenario } from '../storage/localStore';
import { renderCalculatorOrb } from '../ui/icons';

export type ToolsTab = 'utilities' | 'compare' | 'vault' | 'formulas';
export type FormulaCategoryFilter =
  | 'all'
  | 'investment'
  | 'loan'
  | 'tax'
  | 'retirement'
  | 'trading'
  | 'other';

export interface ToolsCalcMeta {
  slug: string;
  name: string;
  category: Exclude<FormulaCategoryFilter, 'all'>;
  subtitle: string;
  sampleValue: string;
  formula: string;
}

export interface ToolsPageState {
  baseUrl: string;
  activeTab: ToolsTab;
  amountInr: number;
  expectedReturn: number;
  inflationRate: number;
  monthlySurplus: number;
  horizonYears: number;
  sipReturnRate: number;
  loanInterestRate: number;
  scenarios: SavedScenario[];
  formulaQuery: string;
  formulaCategory: FormulaCategoryFilter;
  calculators: ToolsCalcMeta[];
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

function escapeHtml(text: string): string {
  return String(text).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

const FORMULA_CATEGORIES: { id: FormulaCategoryFilter; label: string }[] = [
  { id: 'all', label: 'All 42' },
  { id: 'investment', label: 'Investment' },
  { id: 'loan', label: 'Loan' },
  { id: 'tax', label: 'Tax' },
  { id: 'retirement', label: 'Retirement' },
  { id: 'trading', label: 'Trading' },
  { id: 'other', label: 'Other' }
];

export function renderUtilitiesResultsHtml(
  amountInr: number,
  expectedReturn: number,
  inflationRate: number
): string {
  const conv = computeInrConversions(amountInr);
  const rules = computeWealthRules(expectedReturn, inflationRate);
  const signedReal = `${rules.realReturnPct >= 0 ? '+' : ''}${rules.realReturnPct.toFixed(2)}% / yr`;

  return `
    <div class="tools-grid">
      <div class="panel tools-card">
        <div class="tools-card-head">
          <h2>INR Units &amp; Indian Words</h2>
          <span class="cat-badge cat-other">${escapeHtml(fmtCompact(amountInr))}</span>
        </div>
        <div class="tools-words-banner">${escapeHtml(conv.words)}</div>
        <div class="tools-stat-list">
          <div class="tools-stat-row"><span>Lakhs</span><strong class="tnum">${conv.lakhs.toFixed(2)} L</strong></div>
          <div class="tools-stat-row"><span>Crores</span><strong class="tnum">${conv.crores.toFixed(3)} Cr</strong></div>
          <div class="tools-stat-row"><span>Millions</span><strong class="tnum">${conv.millions.toFixed(2)} M</strong></div>
          <div class="tools-stat-row"><span>USD Approx (@ ₹84)</span><strong class="tnum">$${Math.round(conv.usdApprox).toLocaleString('en-US')}</strong></div>
        </div>
      </div>

      <div class="panel tools-card">
        <div class="tools-card-head">
          <h2>Rule of 72 / 114 / 144 &amp; Real Return</h2>
          <span class="cat-badge cat-investment tnum">${expectedReturn.toFixed(1)}% p.a.</span>
        </div>
        <div class="tools-stat-grid">
          <div class="kpi-box">
            <div class="kpi-label">2x Money (72)</div>
            <div class="kpi-val tnum">${rules.years2x.toFixed(1)} yrs</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">3x Money (114)</div>
            <div class="kpi-val tnum">${rules.years3x.toFixed(1)} yrs</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">4x Money (144)</div>
            <div class="kpi-val tnum">${rules.years4x.toFixed(1)} yrs</div>
          </div>
        </div>
        <div class="tools-stat-list" style="margin-top:12px;">
          <div class="tools-stat-row">
            <span>Inflation-Adjusted Real Return</span>
            <strong class="tnum ${rules.realReturnPct >= 0 ? 'kpi-gain' : ''}">${signedReal}</strong>
          </div>
        </div>
        <p class="tools-note">
          At ${inflationRate.toFixed(1)}% inflation, ${escapeHtml(fmtCompact(amountInr))} compounds at a ${rules.realReturnPct.toFixed(2)}% real annual rate.
        </p>
      </div>
    </div>
  `;
}

function renderUtilitiesTab(state: ToolsPageState): string {
  return `
    <div class="tools-inputs-bar panel">
      <div class="tools-field">
        <label for="tools-amount-input">Amount (₹)</label>
        <input id="tools-amount-input" class="number-input tnum" type="text" inputmode="decimal" value="${state.amountInr}" />
      </div>
      <div class="tools-field">
        <label for="tools-return-input">Expected Return (% p.a.)</label>
        <input id="tools-return-input" class="number-input tnum" type="number" min="4" max="24" step="0.5" value="${state.expectedReturn}" />
      </div>
      <div class="tools-field">
        <label for="tools-inflation-input">Expected Inflation (% p.a.)</label>
        <input id="tools-inflation-input" class="number-input tnum" type="number" min="2" max="12" step="0.5" value="${state.inflationRate}" />
      </div>
    </div>
    <div id="tools-utilities-results">
      ${renderUtilitiesResultsHtml(state.amountInr, state.expectedReturn, state.inflationRate)}
    </div>
  `;
}

export function renderCompareResultsHtml(state: ToolsPageState): string {
  const res = compareSipVsPrepay(
    state.monthlySurplus,
    state.horizonYears,
    state.sipReturnRate,
    state.loanInterestRate
  );
  const diffFormatted = fmtCompact(Math.abs(res.delta));
  const verdict = res.sipWins
    ? `Investing in SIP leads by ${diffFormatted}`
    : `Prepaying loan leads by ${diffFormatted}`;

  return `
    <div class="panel tools-compare-verdict">
      <div class="tools-card-head">
        <span class="cat-badge ${res.sipWins ? 'cat-investment' : 'cat-loan'}">
          ${res.sipWins ? 'SIP Leads' : 'Prepay Leads'}
        </span>
        <span class="tnum" style="font-size:12px;color:var(--ink-muted);">
          Principal contributed: ${escapeHtml(fmtCompact(res.investedTotal))}
        </span>
      </div>
      <div class="kpi-primary tnum" style="margin-top:8px;">${escapeHtml(verdict)}</div>
      <div class="tools-grid" style="margin-top:14px;">
        <div class="kpi-box">
          <div class="kpi-label">Invest via SIP (${state.sipReturnRate.toFixed(1)}%)</div>
          <div class="kpi-val tnum kpi-gain">${escapeHtml(fmtCompact(res.sipFinal))}</div>
          <div class="tools-note">Est. gain: ${escapeHtml(fmtCompact(res.sipGain))}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Prepay Home Loan (${state.loanInterestRate.toFixed(1)}%)</div>
          <div class="kpi-val tnum">${escapeHtml(fmtCompact(res.loanTotalAvoided))}</div>
          <div class="tools-note">Interest avoided: ${escapeHtml(fmtCompact(res.loanInterestSaved))}</div>
        </div>
      </div>
      <div class="tools-action-row">
        <button type="button" class="btn btn-primary" data-tools-launch-sip="true">Simulate SIP →</button>
        <button type="button" class="btn btn-ghost" data-tools-launch-loan="true">Home Loan EMI →</button>
      </div>
    </div>
  `;
}

function renderCompareTab(state: ToolsPageState): string {
  return `
    <div class="tools-inputs-bar panel">
      <div class="tools-field">
        <label for="tools-compare-surplus">Monthly Surplus (₹)</label>
        <input id="tools-compare-surplus" class="number-input tnum" type="text" inputmode="decimal" value="${state.monthlySurplus}" />
      </div>
      <div class="tools-field">
        <label for="tools-compare-years">Horizon (Years)</label>
        <input id="tools-compare-years" class="number-input tnum" type="number" min="1" max="30" step="1" value="${state.horizonYears}" />
      </div>
      <div class="tools-field">
        <label for="tools-compare-sip-rate">SIP Return (% p.a.)</label>
        <input id="tools-compare-sip-rate" class="number-input tnum" type="number" min="6" max="20" step="0.5" value="${state.sipReturnRate}" />
      </div>
      <div class="tools-field">
        <label for="tools-compare-loan-rate">Loan Rate (% p.a.)</label>
        <input id="tools-compare-loan-rate" class="number-input tnum" type="number" min="5" max="16" step="0.25" value="${state.loanInterestRate}" />
      </div>
    </div>
    <div id="tools-compare-results">
      ${renderCompareResultsHtml(state)}
    </div>
  `;
}

function renderVaultTab(state: ToolsPageState): string {
  return `
    <div class="tools-vault-header">
      <div>
        <h2>Saved Scenarios (${state.scenarios.length})</h2>
        <p class="tools-note" style="margin:2px 0 0;">Stored locally in your browser. Restore any run with its exact saved inputs.</p>
      </div>
      <button type="button" class="btn btn-ghost" id="tools-vault-reset">↺ Restore Defaults</button>
    </div>
    ${
      state.scenarios.length === 0
        ? `
      <div class="panel tools-empty">
        <h3>Your scenario vault is empty</h3>
        <p>Use the Save button inside any calculator to snapshot a run offline.</p>
        <button type="button" class="btn btn-primary" id="tools-vault-empty-restore">Restore 4 Starter Scenarios</button>
      </div>
    `
        : `
      <div class="vault-list">
        ${state.scenarios
          .map(
            (item) => `
          <div class="panel vault-card">
            <div class="vault-card-main">
              ${renderCalculatorOrb(item.slug, 'investment', 36)}
              <div class="vault-card-copy">
                <strong>${escapeHtml(item.title)}</strong>
                <span>${escapeHtml(item.summary)}</span>
              </div>
            </div>
            <div class="vault-card-actions">
              <span class="vault-result-pill tnum">${escapeHtml(item.resultFormatted)}</span>
              <button type="button" class="btn btn-primary" data-vault-open="${escapeHtml(item.id)}">Restore</button>
              <button type="button" class="btn btn-ghost" data-vault-delete="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.title)}">✕</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `
    }
  `;
}

export function renderFormulasGridHtml(state: ToolsPageState): string {
  const q = state.formulaQuery.trim().toLowerCase();
  const filtered = state.calculators.filter((c) => {
    const matchCat = state.formulaCategory === 'all' || c.category === state.formulaCategory;
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.formula.toLowerCase().includes(q) ||
      c.subtitle.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  if (filtered.length === 0) {
    return `<div class="panel tools-empty"><h3>No matching formulas</h3><p>Try searching FV, EMI, XIRR, 44ADA, or CAGR.</p></div>`;
  }

  return `
    <div class="formula-dir-grid">
      ${filtered
        .map(
          (c) => `
        <a href="${state.baseUrl}${escapeHtml(c.slug)}" class="panel formula-dir-card" data-formula-slug="${escapeHtml(c.slug)}">
          <div class="formula-dir-head">
            <div class="formula-dir-title">
              ${renderCalculatorOrb(c.slug, c.category, 30)}
              <div>
                <strong>${escapeHtml(c.name)}</strong>
                <span>${escapeHtml(c.subtitle)}</span>
              </div>
            </div>
            <span class="cat-badge cat-${c.category}">${c.category}</span>
          </div>
          <code class="formula-code">${escapeHtml(c.formula)}</code>
          <div class="formula-dir-foot">
            <span class="tnum">Benchmark: ${escapeHtml(c.sampleValue)}</span>
            <span>Try →</span>
          </div>
        </a>
      `
        )
        .join('')}
    </div>
  `;
}

function renderFormulasTab(state: ToolsPageState): string {
  return `
    <div class="panel tools-formula-controls">
      <input
        id="tools-formula-search"
        class="topbar-search-input"
        style="width:100%;max-width:460px;"
        type="search"
        placeholder="Search 42 formulas (FV, EMI, XIRR, 44ADA...)"
        aria-label="Search financial formulas"
      />
      <div class="chip-row" style="margin-top:10px;">
        ${FORMULA_CATEGORIES.map(
          (cat) => `
          <button
            type="button"
            class="chip ${state.formulaCategory === cat.id ? 'active' : ''}"
            data-formula-cat="${cat.id}"
          >${escapeHtml(cat.label)}</button>
        `
        ).join('')}
      </div>
    </div>
    <div id="tools-formulas-results">
      ${renderFormulasGridHtml(state)}
    </div>
  `;
}

export function renderToolsPage(state: ToolsPageState): string {
  const tabs: { id: ToolsTab; label: string }[] = [
    { id: 'utilities', label: 'Utilities' },
    { id: 'compare', label: 'SIP vs. Prepay' },
    { id: 'vault', label: `Vault (${state.scenarios.length})` },
    { id: 'formulas', label: 'Formulas (42)' }
  ];

  let body = '';
  if (state.activeTab === 'compare') {
    body = renderCompareTab(state);
  } else if (state.activeTab === 'vault') {
    body = renderVaultTab(state);
  } else if (state.activeTab === 'formulas') {
    body = renderFormulasTab(state);
  } else {
    body = renderUtilitiesTab(state);
  }

  return `
    <section class="tools-shell">
      <div class="panel about-hero">
        <span class="cat-badge cat-other">Offline Tools Lab</span>
        <h1 style="margin:8px 0 4px;">Tools Lab &amp; Scenario Vault</h1>
        <p style="margin:0;color:var(--ink-secondary);max-width:68ch;">
          INR unit conversions, Rule of 72/114/144 benchmarks, SIP vs. Home Loan prepayment face-off, local saved scenarios, and all 42 financial formulas.
        </p>
        <div class="tools-tabs" role="tablist" aria-label="Tools Lab sections">
          ${tabs
            .map(
              (t) => `
            <button
              type="button"
              role="tab"
              aria-selected="${state.activeTab === t.id}"
              class="chip ${state.activeTab === t.id ? 'active' : ''}"
              data-tools-tab="${t.id}"
            >${escapeHtml(t.label)}</button>
          `
            )
            .join('')}
        </div>
      </div>

      ${body}
    </section>
  `;
}
