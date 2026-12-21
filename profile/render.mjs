// Renders every card in light and dark, writes profile/cards/*.svg, README.md
// and a local preview page. Run: node profile/render.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { DOMParser } from '@xmldom/xmldom';
import { THEMES, xml } from './lib/core.mjs';
import { loadData } from './lib/data.mjs';
import { readPhotoGrid } from './lib/avatar.mjs';
import {
  headerCard, aboutCard, stackCard, statsCard, languagesCard, streakCard,
  projectsHeadingCard, projectCard, linkList, linkCard, footerCard,
} from './lib/cards.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const configPath = join(here, 'config.json');
const cardsDir = join(here, 'cards');
const previewDir = join(root, 'preview');
const fontBuffer = readFileSync(join(here, 'assets', 'JetBrainsMono-Regular.ttf'));

const config = JSON.parse(readFileSync(configPath, 'utf8'));
const data = loadData(root, config);
const photoGrid = await readPhotoGrid(root, config);

if (data.sample) console.log('[render] No real GitHub data found — using sample data (cards are badged "Sample data").');

// ---------------------------------------------------------------- build cards

const linkItems = linkList(config);
const alts = {
  header: `Header: a 40 by 40 square mosaic portrait beside the pixel name ${config.name}`,
  about: `About: a git log graph with commits describing ${config.name}`,
  stack: `Stack: ${(config.stack || []).join(', ')}`,
  stats: 'Stats: commits, pull requests, issues, stars and repositories as block towers',
  languages: 'Languages: a 10 by 10 grid where each square is one percent of my code',
  streak: 'Streak: my year of contributions with the longest streak lit up',
  'projects-heading': 'Projects: selected work',
  footer: 'Footer: git push origin main, a filling square progress bar, Everything up-to-date',
};

const cardDefs = []; // { name, alt, perTheme: { light, dark } }
const addCard = (name, alt, builders) => {
  const perTheme = {};
  for (const mode of ['light', 'dark']) perTheme[mode] = builders(mode);
  cardDefs.push({ name, alt, perTheme });
};

addCard('header', alts.header, (mode) => headerCard(config, data, THEMES[mode], photoGrid));
addCard('about', alts.about, (mode) => aboutCard(config, data, THEMES[mode]));
addCard('stack', alts.stack, (mode) => stackCard(config, data, THEMES[mode]));
addCard('stats', alts.stats, (mode) => statsCard(config, data, THEMES[mode]));
addCard('languages', alts.languages, (mode) => languagesCard(config, data, THEMES[mode]));
addCard('streak', alts.streak, (mode) => streakCard(config, data, THEMES[mode]));
addCard('projects-heading', alts['projects-heading'], (mode) => projectsHeadingCard(config, data, THEMES[mode]));
const projects = (Array.isArray(config.projects) ? config.projects : []).slice(0, 4);
projects.forEach((project, index) => {
  addCard(`project-${index + 1}`, `${project.name} — ${project.description}`, (mode) => projectCard(project, index, THEMES[mode]));
});
linkItems.forEach((link) => {
  addCard(`links-${link.key}`, `${link.label} — ${link.url}`, (mode) => linkCard(link, THEMES[mode]));
});
addCard('footer', alts.footer, (mode) => footerCard(config, data, THEMES[mode]));

// --------------------------------------------------------------- embed fonts

const subsetCache = new Map();

function collectTextChars(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const chars = new Set();
  const nodes = doc.getElementsByTagName('text');
  for (let i = 0; i < nodes.length; i++) {
    for (const ch of nodes[i].textContent || '') if (ch !== '\n' && ch !== '\r') chars.add(ch);
  }
  if (chars.size === 0) chars.add(' ');
  return [...chars].sort();
}

async function embedFont(svg) {
  if (!svg.includes('__JBMONO__')) return svg;
  const chars = collectTextChars(svg);
  const key = chars.join('');
  let b64 = subsetCache.get(key);
  if (!b64) {
    const subset = await subsetFont(fontBuffer, key, { targetFormat: 'woff2' });
    b64 = subset.toString('base64');
    subsetCache.set(key, b64);
  }
  return svg.replaceAll('__JBMONO__', b64);
}

// ------------------------------------------------------------------- write

mkdirSync(cardsDir, { recursive: true });
mkdirSync(previewDir, { recursive: true });
mkdirSync(join(here, 'data'), { recursive: true });
for (const file of readdirSync(cardsDir)) {
  if (file.endsWith('.svg')) unlinkSync(join(cardsDir, file));
}

let bytes = 0;
for (const card of cardDefs) {
  for (const mode of ['light', 'dark']) {
    const svg = await embedFont(card.perTheme[mode]);
    if (svg.includes('__JBMONO__')) throw new Error(`Font placeholder left in ${card.name}-${mode}`);
    bytes += Buffer.byteLength(svg);
    writeFileSync(join(cardsDir, `${card.name}-${mode}.svg`), svg);
  }
}
console.log(`[render] wrote ${cardDefs.length * 2} SVG cards (${(bytes / 1024).toFixed(0)} KB) to profile/cards/`);

// ------------------------------------------------------------------ README

const cardFile = (name, mode) => `profile/cards/${name}-${mode}.svg`;

function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function picture(name, alt, width, base = 'profile/cards') {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}/${name}-dark.svg"><img src="${base}/${name}-light.svg" width="${width}" alt="${escAttr(alt)}"></picture>`;
}

function pictureFixed(name, mode, alt, width, base = 'profile/cards') {
  return `<img src="${base}/${name}-${mode}.svg" width="${width}" alt="${escAttr(alt)}">`;
}

function anchor(url, inner) {
  return `<a href="${escAttr(url)}">${inner}</a>`;
}

const linked = new Set(['projects-heading']);
const linkUrls = new Map(linkItems.map((l) => [`links-${l.key}`, l.url]));
const projectUrls = new Map(projects.map((p, i) => [`project-${i + 1}`, p.url || '#']));

function readmePicture(name) {
  const alt = alts[name] || cardDefs.find((c) => c.name === name)?.alt || name;
  if (linkUrls.has(name)) return anchor(linkUrls.get(name), picture(name, alt, '23%'));
  if (projectUrls.has(name)) return anchor(projectUrls.get(name), picture(name, alt, '49%'));
  return picture(name, alt, '100%');
}

const readme = [];
readme.push('<!-- Generated by `node profile/render.mjs`. Edit `profile/config.json`, not this file. -->');
readme.push('');
readme.push(picture('header', alts.header, '100%'));
readme.push('');
readme.push(picture('about', alts.about, '100%'));
readme.push('');
readme.push(picture('stack', alts.stack, '100%'));
readme.push('');
readme.push('<p align="center">');
readme.push(`${picture('stats', alts.stats, '49%')} ${picture('languages', alts.languages, '49%')}`);
readme.push('</p>');
readme.push('');
readme.push(picture('streak', alts.streak, '100%'));
readme.push('');
readme.push(picture('projects-heading', alts['projects-heading'], '100%'));
readme.push('');
for (let i = 0; i < projects.length; i += 2) {
  const pair = [];
  for (let j = i; j < Math.min(i + 2, projects.length); j++) pair.push(readmePicture(`project-${j + 1}`));
  readme.push('<p align="center">');
  readme.push(pair.join(' '));
  readme.push('</p>');
  readme.push('');
}
if (linkItems.length) {
  readme.push('<p align="center">');
  readme.push(linkItems.map((l) => readmePicture(`links-${l.key}`)).join(' '));
  readme.push('</p>');
  readme.push('');
}
readme.push(picture('footer', alts.footer, '100%'));
readme.push('');
writeFileSync(join(root, 'README.md'), readme.join('\n'));
console.log(`[render] wrote README.md (${projects.length} projects, ${linkItems.length} link cards)`);

// ----------------------------------------------------------------- preview

function previewMarkdown(mode) {
  const src = (name) => `../profile/cards/${name}-${mode}.svg`;
  const img = (name, width) => {
    const alt = alts[name] || cardDefs.find((c) => c.name === name)?.alt || name;
    const tag = `<img src="${src(name)}" width="${width}" alt="${escAttr(alt)}">`;
    if (linkUrls.has(name)) return `<a href="${escAttr(linkUrls.get(name))}">${tag}</a>`;
    if (projectUrls.has(name)) return `<a href="${escAttr(projectUrls.get(name))}">${tag}</a>`;
    return tag;
  };
  const rows = [];
  rows.push(img('header', '100%'));
  rows.push(img('about', '100%'));
  rows.push(img('stack', '100%'));
  rows.push(`<p align="center">${img('stats', '49%')} ${img('languages', '49%')}</p>`);
  rows.push(img('streak', '100%'));
  rows.push(img('projects-heading', '100%'));
  for (let i = 0; i < projects.length; i += 2) {
    const pair = [];
    for (let j = i; j < Math.min(i + 2, projects.length); j++) pair.push(img(`project-${j + 1}`, '49%'));
    rows.push(`<p align="center">${pair.join(' ')}</p>`);
  }
  if (linkItems.length) rows.push(`<p align="center">${linkItems.map((l) => img(`links-${l.key}`, '23%')).join(' ')}</p>`);
  rows.push(img('footer', '100%'));
  return rows.join('\n');
}

const previewHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Animated profile cards — light & dark preview</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%23140A0B'/%3E%3Crect x='3' y='3' width='4' height='4' fill='%23FF5A5E'/%3E%3Crect x='9' y='9' width='4' height='4' fill='%23FF5A5E'/%3E%3C/svg%3E">
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0b0c0f; color: #e8e3df; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { padding: 28px 32px 8px; max-width: 1920px; margin: 0 auto; }
  h1 { margin: 0 0 6px; font-size: 22px; font-weight: 650; letter-spacing: -0.01em; }
  .sub { color: #9b938d; font-size: 13.5px; line-height: 1.55; max-width: 900px; }
  .sub code { background: #1b1d21; border: 1px solid #2a2c31; border-radius: 5px; padding: 1px 5px; color: #f3c7c4; }
  .panes { display: flex; flex-wrap: wrap; gap: 24px; padding: 20px 32px 48px; max-width: 1920px; margin: 0 auto; align-items: flex-start; }
  .pane { flex: 1 1 880px; min-width: 0; max-width: 920px; }
  .pane-label { display: flex; align-items: center; gap: 8px; font-size: 12px; letter-spacing: 1.2px; text-transform: uppercase; color: #9b938d; margin: 0 0 10px 4px; }
  .dot { width: 9px; height: 9px; border-radius: 50%; }
  .light .dot { background: #FBF3EC; border: 1px solid #EAD3CC; }
  .dark .dot { background: #140A0B; border: 1px solid #2E1A1C; }
  .github { border-radius: 14px; padding: 28px; border: 1px solid #2a2c31; }
  .light .github { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
  .dark .github { background: #0d1117; color: #e6edf3; border-color: #30363d; }
  .markdown { max-width: 848px; margin: 0 auto; line-height: 1.5; }
  .markdown p { margin: 10px 0; text-align: center; }
  .markdown img { max-width: 100%; height: auto; vertical-align: middle; border: 0; }
  .markdown a { text-decoration: none; }
  footer.note { padding: 0 32px 40px; max-width: 1920px; margin: 0 auto; color: #837b76; font-size: 12.5px; }
  @media (max-width: 900px) { .github { padding: 14px; } .panes { padding: 12px; gap: 16px; } }
</style>
</head>
<body>
<header>
  <h1>Animated GitHub profile — light &amp; dark preview</h1>
  <div class="sub">Rendered at GitHub README width. The cards loop build → hold → clear; hold most of the ~12 s cycle. Sample numbers carry a small <code>Sample data</code> badge until real data comes from <code>profile/fetch.mjs</code>. Edit <code>profile/config.json</code> and run <code>npm run render</code> to regenerate.</div>
</header>
<main class="panes">
  <section class="pane light">
    <div class="pane-label"><span class="dot"></span> Light</div>
    <div class="github"><div class="markdown">
${previewMarkdown('light')}
    </div></div>
  </section>
  <section class="pane dark">
    <div class="pane-label"><span class="dot"></span> Dark</div>
    <div class="github"><div class="markdown">
${previewMarkdown('dark')}
    </div></div>
  </section>
</main>
<footer class="note">Preview generated by profile/render.mjs · ${cardDefs.length * 2} SVGs · ${data.sample ? 'sample data' : 'GitHub data from ' + (data.fetchedAt || 'fetch')}</footer>
</body>
</html>
`;
writeFileSync(join(previewDir, 'index.html'), previewHtml);
console.log('[render] wrote preview/index.html');
