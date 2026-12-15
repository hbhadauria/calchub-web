import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderRouteHtml } from './prerender-lib.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');

const baseHtml = readFileSync(resolve(distDir, 'index.html'), 'utf8');
const calculators = JSON.parse(
  readFileSync(resolve(rootDir, 'shared', 'calculators.json'), 'utf8')
);
const learnCatalog = JSON.parse(
  readFileSync(resolve(rootDir, 'shared', 'learn.json'), 'utf8')
);

const extraRoutes = ['learn', 'tools', 'about', 'privacy', 'android'];

// Pre-render root home HTML
const homeHtml = renderRouteHtml(baseHtml, { kind: 'home' }, calculators, learnCatalog);
writeFileSync(resolve(distDir, 'index.html'), homeHtml, 'utf8');

// Pre-render all 42 calculator routes
for (const calc of calculators) {
  const routeDir = resolve(distDir, calc.slug);
  mkdirSync(routeDir, { recursive: true });
  const routeHtml = renderRouteHtml(baseHtml, { kind: 'calc', calc }, calculators, learnCatalog);
  writeFileSync(resolve(routeDir, 'index.html'), routeHtml, 'utf8');
}

// Pre-render extra static routes
for (const slug of extraRoutes) {
  const routeDir = resolve(distDir, slug);
  mkdirSync(routeDir, { recursive: true });
  const routeHtml = renderRouteHtml(baseHtml, { kind: 'extra', slug }, calculators, learnCatalog);
  writeFileSync(resolve(routeDir, 'index.html'), routeHtml, 'utf8');
}

// Clean SPA fallback for unknown paths on GitHub Pages
writeFileSync(resolve(distDir, '404.html'), baseHtml, 'utf8');

console.log(
  `Generated semantic pre-rendered HTML for home + ${calculators.length} calculators + ${extraRoutes.length} pages + 404.html`
);
