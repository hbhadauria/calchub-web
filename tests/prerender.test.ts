import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import calculators from '../shared/calculators.json';
import learnCatalog from '../shared/learn.json';
import {
  buildRouteMetadata,
  escapeHtml,
  renderRouteHtml,
  safeJsonLd
} from '../scripts/prerender-lib.mjs';

describe('Static HTML pre-rendering & SEO metadata', () => {
  it('renders semantic HTML, canonical URL, and JSON-LD for home and all 42 calculators', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    const homeHtml = renderRouteHtml(indexHtml, { kind: 'home' }, calculators, learnCatalog);
    const homeMeta = buildRouteMetadata({ kind: 'home' }, calculators, learnCatalog);
    titles.add(homeMeta.title);
    descriptions.add(homeMeta.description);

    expect(homeHtml).toContain('<h1>CalcHub — 42 Offline-First Financial Calculators</h1>');
    expect(homeHtml).toContain('<link rel="canonical" href="https://hbhadauria.github.io/calchub-web/" />');
    expect(homeHtml).not.toMatch(/\bguarantees?\b|\bguaranteed\b/i);

    for (const calc of calculators) {
      const route = { kind: 'calc' as const, calc };
      const meta = buildRouteMetadata(route, calculators, learnCatalog);
      const html = renderRouteHtml(indexHtml, route, calculators, learnCatalog);

      expect(titles.has(meta.title), `Duplicate title for ${calc.slug}`).toBe(false);
      expect(descriptions.has(meta.description), `Duplicate description for ${calc.slug}`).toBe(false);
      titles.add(meta.title);
      descriptions.add(meta.description);

      expect(html).toContain(`<h1>${escapeHtml(calc.name)} Calculator</h1>`);
      expect(html).toContain(`<link rel="canonical" href="https://hbhadauria.github.io/calchub-web/${calc.slug}/" />`);
      expect(html).toContain(`/calchub-web/`);
      expect(html).not.toMatch(/\bguarantees?\b|\bguaranteed\b/i);

      const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(ldMatch).toBeTruthy();
      const parsed = JSON.parse(ldMatch![1]) as { '@graph': Array<{ '@type': string }> };
      expect(parsed['@graph'].map((node) => node['@type'])).toEqual(['WebApplication', 'FAQPage']);
    }

    expect(titles.size).toBe(43);
    expect(descriptions.size).toBe(43);
  });

  it('renders extra routes with unique titles and canonicalizes /privacy to /about/', () => {
    for (const slug of ['learn', 'tools', 'about', 'privacy', 'android']) {
      const html = renderRouteHtml(indexHtml, { kind: 'extra', slug }, calculators, learnCatalog);
      expect(html).toContain('<h1');
      expect(html).not.toMatch(/\bguarantees?\b|\bguaranteed\b/i);
      const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(ldMatch).toBeTruthy();
      expect(() => JSON.parse(ldMatch![1])).not.toThrow();
    }

    const privacyHtml = renderRouteHtml(indexHtml, { kind: 'extra', slug: 'privacy' }, calculators, learnCatalog);
    expect(privacyHtml).toContain('<link rel="canonical" href="https://hbhadauria.github.io/calchub-web/about/" />');
  });

  it('escapes HTML and </script> breakouts safely in JSON-LD and attributes', () => {
    const serialized = safeJsonLd({ text: '</script><script>alert(1)</script>&' });
    expect(serialized).not.toContain('</script>');
    expect(JSON.parse(serialized)).toEqual({ text: '</script><script>alert(1)</script>&' });
  });

  it('replaces existing JSON-LD script blocks cleanly without duplicating them', () => {
    const preRenderedHome = renderRouteHtml(indexHtml, { kind: 'home' }, calculators, learnCatalog);
    const sipCalc = calculators.find((c) => c.slug === 'sip');
    expect(sipCalc).toBeDefined();
    const reRendered = renderRouteHtml(preRenderedHome, { kind: 'calc', calc: sipCalc! }, calculators, learnCatalog);
    const matches = reRendered.match(/<script\b[^>]*type="application\/ld\+json"/gi) ?? [];
    expect(matches).toHaveLength(1);
    expect(reRendered).toContain('SIP Calculator');
  });
});
