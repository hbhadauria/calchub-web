import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');

const baseHtml = readFileSync(resolve(distDir, 'index.html'), 'utf8');
const calculators = JSON.parse(
  readFileSync(resolve(rootDir, 'shared', 'calculators.json'), 'utf8')
);

const extraRoutes = [
  { slug: 'learn', title: 'Learn & Financial Lab — CalcHub Web' },
  { slug: 'about', title: 'About & Privacy — CalcHub Web' },
  { slug: 'privacy', title: 'About & Privacy — CalcHub Web' },
  { slug: 'android', title: 'Download CalcHub Android App — CalcHub Web' }
];

for (const calc of calculators) {
  const routeDir = resolve(distDir, calc.slug);
  mkdirSync(routeDir, { recursive: true });
  const customTitle = `${calc.name} Calculator — CalcHub Web`;
  const routeHtml = baseHtml.replace(/<title>.*?<\/title>/, `<title>${customTitle}</title>`);
  writeFileSync(resolve(routeDir, 'index.html'), routeHtml, 'utf8');
}

for (const extra of extraRoutes) {
  const routeDir = resolve(distDir, extra.slug);
  mkdirSync(routeDir, { recursive: true });
  const routeHtml = baseHtml.replace(/<title>.*?<\/title>/, `<title>${extra.title}</title>`);
  writeFileSync(resolve(routeDir, 'index.html'), routeHtml, 'utf8');
}

// SPA fallback for any unknown paths on GitHub Pages
writeFileSync(resolve(distDir, '404.html'), baseHtml, 'utf8');

console.log(
  `Generated static GitHub Pages routes for ${calculators.length} calculators + ${extraRoutes.length} pages + 404.html`
);
