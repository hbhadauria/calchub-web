export interface PrerenderCalculatorMeta {
  id: string;
  slug: string;
  name: string;
  category: string;
  isPopular: boolean;
  subtitle: string;
  sampleValue: string;
  formula: string;
  status: string;
}

export interface PrerenderLearnCatalog {
  playbooks?: unknown[];
  guesses?: unknown[];
  myths?: unknown[];
  missions?: unknown[];
  insights?: Array<{
    calcSlug: string;
    prompt: string;
    takeaway: string;
  }>;
}

export type PrerenderRoute =
  | { kind: 'home' }
  | { kind: 'calc'; calc: PrerenderCalculatorMeta }
  | { kind: 'extra'; slug: string };

export interface RouteMetadata {
  title: string;
  description: string;
  canonicalUrl: string;
  ogUrl: string;
  jsonLd: Record<string, unknown>;
}

export function escapeHtml(text: unknown): string;
export function safeJsonLd(data: unknown): string;
export function buildHomeBodyHtml(calculators: PrerenderCalculatorMeta[]): string;
export function buildCalculatorBodyHtml(
  calc: PrerenderCalculatorMeta,
  calculators: PrerenderCalculatorMeta[],
  learnCatalog: PrerenderLearnCatalog
): string;
export function buildExtraRouteBodyHtml(
  slug: string,
  calculators: PrerenderCalculatorMeta[],
  learnCatalog: PrerenderLearnCatalog
): string;
export function buildRouteMetadata(
  route: PrerenderRoute,
  calculators: PrerenderCalculatorMeta[],
  learnCatalog: PrerenderLearnCatalog
): RouteMetadata;
export function renderRouteHtml(
  baseHtml: string,
  route: PrerenderRoute,
  calculators: PrerenderCalculatorMeta[],
  learnCatalog: PrerenderLearnCatalog
): string;
