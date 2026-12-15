import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(rootDir, 'dist');
const BASE_PREFIX = '/calchub-web';

const calculators = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'shared/calculators.json'), 'utf8')
);

const REQUIRED_ARTIFACTS = [
  'index.html',
  '404.html',
  'learn/index.html',
  'tools/index.html',
  'about/index.html',
  'privacy/index.html',
  'android/index.html',
  'sw.js',
  'manifest.webmanifest',
  'app-icon.png',
  'icon-192.png',
  'apple-touch-icon.png',
  ...calculators.map((c) => `${c.slug}/index.html`)
];

const BINARY_EXTS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.woff',
  '.woff2'
]);

const DIST_TEXT_EXTS = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.xml',
  '.json',
  '.webmanifest',
  '.txt'
]);

const FORBIDDEN_FILE_RE = /(?:^|\/)\.env(?:\.|$)|\.(?:pem|key|p12|keystore|jks)$/i;

const PERSONAL_PATH_RE = new RegExp(
  `${['/', 'Users/'].join('')}|${['[A-Z]:', '\\\\', 'Users', '\\\\'].join('')}`
);

const SECRET_PATTERNS = [
  {
    name: 'private key material',
    re: new RegExp(['BEGIN ', '(?:RSA |EC |OPENSSH |DSA )?', 'PRIVATE KEY'].join(''))
  },
  {
    name: 'AWS access key',
    re: new RegExp(['AK', 'IA[0-9A-Z]{16}'].join(''))
  },
  {
    name: 'GitHub token',
    re: new RegExp(
      `${['gh', 'p_[A-Za-z0-9]{20,}'].join('')}|${['github_', 'pat_[A-Za-z0-9_]{20,}'].join('')}`
    )
  },
  {
    name: 'Google API key',
    re: new RegExp(['AI', 'za[0-9A-Za-z_-]{35}'].join(''))
  },
  {
    name: 'API/Slack token',
    re: new RegExp(
      `${['\\bsk', '-[A-Za-z0-9]{20,}'].join('')}|${['\\bxo', 'x[baprs]-[A-Za-z0-9-]{10,}'].join('')}`
    )
  }
];

const errors = [];

function isFile(filePath) {
  try {
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function getRepoFiles() {
  const raw = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: rootDir, encoding: 'buffer' }
  );
  return raw
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .filter((rel) => isFile(path.join(rootDir, rel)));
}

if (!fs.existsSync(distDir)) {
  console.error('verify: dist/ directory not found. Run `npm run build` first.');
  process.exit(1);
}

// 1. Required build artifacts & routes
for (const rel of REQUIRED_ARTIFACTS) {
  if (!isFile(path.join(distDir, rel))) {
    errors.push(`dist/${rel}: missing required build artifact`);
  }
}

// 2. Internal links/assets & external target="_blank" security in dist/**/*.html
const distFiles = walkFiles(distDir);
const htmlFiles = distFiles.filter((f) => f.endsWith('.html'));
const attrRe = /\b(?:href|src)\s*=\s*(?:"(\/[^"]*)"|'(\/[^']*)')/gi;
const anchorRe = /<a\b([^>]*)>/gi;

let internalLinksChecked = 0;
let externalBlankLinksChecked = 0;

for (const htmlFile of htmlFiles) {
  const relHtml = path.relative(rootDir, htmlFile);
  const content = fs.readFileSync(htmlFile, 'utf8');

  attrRe.lastIndex = 0;
  let match;
  while ((match = attrRe.exec(content)) !== null) {
    const rawTarget = match[1] ?? match[2] ?? '';
    if (!rawTarget || rawTarget.startsWith('//')) continue;

    internalLinksChecked += 1;
    const cleanTarget = rawTarget.split('#')[0].split('?')[0];
    let decoded;
    try {
      decoded = decodeURIComponent(cleanTarget);
    } catch {
      errors.push(`${relHtml}: malformed URL encoding in '${rawTarget}'`);
      continue;
    }

    const relFromBase =
      decoded === BASE_PREFIX || decoded.startsWith(`${BASE_PREFIX}/`)
        ? decoded.slice(BASE_PREFIX.length)
        : decoded;
    const stripped = relFromBase.replace(/^\/+/, '').replace(/\/+$/, '');

    if (!stripped) {
      if (!isFile(path.join(distDir, 'index.html'))) {
        errors.push(`${relHtml}: broken root link '${rawTarget}'`);
      }
      continue;
    }

    const candidateFile = path.resolve(distDir, stripped);
    if (!candidateFile.startsWith(distDir + path.sep)) {
      errors.push(`${relHtml}: escaping internal target '${rawTarget}'`);
      continue;
    }
    const candidateIndex = path.join(candidateFile, 'index.html');
    if (!isFile(candidateFile) && !isFile(candidateIndex)) {
      errors.push(`${relHtml}: broken internal target '${rawTarget}'`);
    }
  }

  anchorRe.lastIndex = 0;
  while ((match = anchorRe.exec(content)) !== null) {
    const attrs = match[1] ?? '';
    if (!/\btarget\s*=\s*(?:"_blank"|'_blank'|_blank\b)/i.test(attrs)) continue;
    externalBlankLinksChecked += 1;
    const relMatch = attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const relVal = (relMatch?.[1] ?? relMatch?.[2] ?? relMatch?.[3] ?? '').toLowerCase();
    const tokens = relVal.split(/\s+/).filter(Boolean);
    if (!tokens.includes('noopener')) {
      errors.push(`${relHtml}: external target="_blank" link missing rel="noopener"`);
    }
  }
}

// 2b. Semantic pre-rendered HTML, canonical, OG/Twitter meta & JSON-LD checks (all routes except 404.html)
const seenTitles = new Map();
const seenDescriptions = new Map();
let seoRoutesChecked = 0;

function extractMetaContent(html, attrName, attrValue) {
  const re1 = new RegExp(
    `<meta\\b[^>]*\\b${attrName}\\s*=\\s*["']${attrValue}["'][^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*>`,
    'i'
  );
  const m1 = html.match(re1);
  if (m1) return m1[1].trim();
  const re2 = new RegExp(
    `<meta\\b[^>]*\\bcontent\\s*=\\s*["']([^"']*)["'][^>]*\\b${attrName}\\s*=\\s*["']${attrValue}["'][^>]*>`,
    'i'
  );
  return html.match(re2)?.[1]?.trim() ?? '';
}

for (const htmlFile of htmlFiles) {
  const relToDist = path.relative(distDir, htmlFile).split(path.sep).join('/');
  if (relToDist === '404.html') continue;

  seoRoutesChecked += 1;
  const relHtml = path.relative(rootDir, htmlFile);
  const content = fs.readFileSync(htmlFile, 'utf8');

  const appMatch = content.match(/<div\b[^>]*\bid\s*=\s*["']app["'][^>]*>([\s\S]*?)<\/div>\s*(?:<script|<\/body>)/i);
  const appInner = appMatch?.[1] ?? '';
  if (!/<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(appInner)) {
    errors.push(`${relHtml}: pre-rendered #app is missing an <h1> heading`);
  }
  const visibleText = appInner
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (visibleText.length < 150) {
    errors.push(`${relHtml}: pre-rendered #app text too short (${visibleText.length} chars < 150)`);
  }

  const title = content.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? '';
  if (!title) {
    errors.push(`${relHtml}: missing <title>`);
  } else if (seenTitles.has(title)) {
    errors.push(`${relHtml}: duplicate <title> "${title}" (already used in ${seenTitles.get(title)})`);
  } else {
    seenTitles.set(title, relHtml);
  }

  const description = extractMetaContent(content, 'name', 'description');
  if (!description) {
    errors.push(`${relHtml}: missing meta description`);
  } else if (seenDescriptions.has(description)) {
    errors.push(`${relHtml}: duplicate meta description (already used in ${seenDescriptions.get(description)})`);
  } else {
    seenDescriptions.set(description, relHtml);
  }

  for (const [attr, val] of [
    ['property', 'og:title'],
    ['property', 'og:description'],
    ['property', 'og:url'],
    ['name', 'twitter:title'],
    ['name', 'twitter:description']
  ]) {
    if (!extractMetaContent(content, attr, val)) {
      errors.push(`${relHtml}: missing ${val} meta tag`);
    }
  }

  const canonical =
    content.match(/<link\b[^>]*\brel\s*=\s*["']canonical["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/i)?.[1]?.trim() ??
    '';
  if (!canonical.startsWith('https://hbhadauria.github.io/calchub-web/')) {
    errors.push(`${relHtml}: invalid or missing canonical URL (${canonical || 'none'})`);
  }
  if (relToDist === 'privacy/index.html' && canonical !== 'https://hbhadauria.github.io/calchub-web/about/') {
    errors.push(`${relHtml}: privacy canonical should point to /about/ (${canonical})`);
  }

  const jsonLdMatch = content.match(
    /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!jsonLdMatch) {
    errors.push(`${relHtml}: missing JSON-LD structured data`);
  } else {
    try {
      JSON.parse(jsonLdMatch[1]);
    } catch (err) {
      errors.push(`${relHtml}: invalid JSON-LD (${err instanceof Error ? err.message : String(err)})`);
    }
  }
}

// 3. Built dist/ text scan for machine-local personal paths
for (const filePath of distFiles) {
  const ext = path.extname(filePath).toLowerCase();
  if (!DIST_TEXT_EXTS.has(ext)) continue;
  const content = fs.readFileSync(filePath, 'utf8');
  if (PERSONAL_PATH_RE.test(content)) {
    errors.push(`${path.relative(rootDir, filePath)}: leaked machine-local personal path`);
  }
}

// 4. Repository hygiene & security across tracked/non-ignored files
const repoFiles = getRepoFiles();
for (const rel of repoFiles) {
  if (FORBIDDEN_FILE_RE.test(rel)) {
    errors.push(`${rel}: forbidden secret or environment file in repository`);
    continue;
  }

  const ext = path.extname(rel).toLowerCase();
  if (BINARY_EXTS.has(ext) || rel === 'package-lock.json' || rel === 'scripts/verify-site.mjs') {
    continue;
  }

  const content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    if (PERSONAL_PATH_RE.test(line)) {
      errors.push(`${rel}:${lineNo}: machine-local personal path`);
    }
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.re.test(line)) {
        errors.push(`${rel}:${lineNo}: possible ${pattern.name}`);
      }
    }
  });
}

if (errors.length > 0) {
  console.error(`verify: ${errors.length} issue(s) found:`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `verify: ok (${REQUIRED_ARTIFACTS.length} required artifacts, ${htmlFiles.length} HTML files, ${seoRoutesChecked} SEO routes, ${internalLinksChecked} internal links, ${externalBlankLinksChecked} target=_blank links, ${repoFiles.length} repo files)`
);
