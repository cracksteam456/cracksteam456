// Validate every generated SVG, README reference and (optionally) rasterize them.
// Run: node profile/check.mjs            (XML + README checks)
//      node profile/check.mjs --render   (also rasterize every card with sharp)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cardsDir = join(here, 'cards');
const doRender = process.argv.includes('--render');
const problems = [];
const notes = [];

const files = readdirSync(cardsDir).filter((f) => f.endsWith('.svg')).sort();
if (files.length === 0) problems.push('profile/cards has no SVG files; run node profile/render.mjs first.');
if (files.length % 2 !== 0) problems.push(`Expected light/dark pairs, found ${files.length} SVG files.`);

for (const file of files) {
  const svg = readFileSync(join(cardsDir, file), 'utf8');
  const parserErrors = [];
  let doc;
  try {
    const parser = new DOMParser({
      onError: (level, message) => parserErrors.push(`${level}: ${message}`),
    });
    doc = parser.parseFromString(svg, 'image/svg+xml');
  } catch (err) {
    problems.push(`${file}: parser threw: ${err.message}`);
    continue;
  }
  if (parserErrors.length) problems.push(`${file}: XML errors: ${parserErrors.slice(0, 3).join(' | ')}`);
  const rootEl = doc.documentElement;
  if (!rootEl || rootEl.tagName !== 'svg') { problems.push(`${file}: root element is not <svg>`); continue; }
  for (const attr of ['width', 'height', 'viewBox', 'role', 'aria-label']) {
    if (!rootEl.getAttribute(attr)) problems.push(`${file}: missing ${attr}`);
  }
  if (!doc.getElementsByTagName('title').length) problems.push(`${file}: missing <title>`);
  if (!doc.getElementsByTagName('style').length) problems.push(`${file}: missing <style>`);
  if (svg.includes('__JBMONO__')) problems.push(`${file}: unreplaced font placeholder`);
  if (!svg.includes('data:font/woff2;base64,')) problems.push(`${file}: font is not embedded as woff2`);
  if (!svg.includes('@keyframes')) problems.push(`${file}: no CSS keyframes`);
  if (!svg.includes('prefers-reduced-motion')) problems.push(`${file}: no reduced-motion fallback`);
  if (/<script[\s>]/i.test(svg) || /<foreignObject[\s>]/i.test(svg)) problems.push(`${file}: script/foreignObject found`);
  if (/https?:\/\//i.test(svg.replaceAll('http://www.w3.org/2000/svg', ''))) problems.push(`${file}: external URL found`);
  const text = svg.replace(/<style>[\s\S]*?<\/style>/g, '');
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)[a-zA-Z]+;/.test(text)) problems.push(`${file}: unknown XML entity`);
  if (doRender) {
    try {
      const png = await sharp(Buffer.from(svg)).png().toBuffer();
      if (png.length < 1000) problems.push(`${file}: rasterized PNG suspiciously small`);
    } catch (err) {
      problems.push(`${file}: sharp could not rasterize: ${err.message}`);
    }
  }
}

// README references.
const readme = readFileSync(join(root, 'README.md'), 'utf8');
const refs = new Set();
for (const m of readme.matchAll(/(?:srcset|src)="([^"]+\.svg)"/g)) refs.add(m[1]);
for (const ref of refs) {
  if (!existsSync(join(root, ref))) problems.push(`README references missing file: ${ref}`);
}
const pictureCount = (readme.match(/<picture>/g) || []).length;
if (pictureCount !== files.length / 2) problems.push(`README has ${pictureCount} <picture> blocks but there are ${files.length / 2} cards.`);
const imgCount = (readme.match(/<img /g) || []).length;
if (imgCount !== pictureCount) problems.push(`README has ${imgCount} <img> tags for ${pictureCount} <picture> blocks.`);
if (/<img (?![^>]*\balt=)/.test(readme)) problems.push('README has an <img> without alt text');
if (!readme.includes('prefers-color-scheme: dark')) problems.push('README has no prefers-color-scheme source');
for (const [label, pattern] of [['full-width', /width="100%"/g], ['pairs', /width="49%"/g], ['links', /width="23%"/g]]) {
  const count = (readme.match(pattern) || []).length;
  if (count === 0) notes.push(`README ${label}: no images found (check layout)`);
  else notes.push(`README ${label}: ${count} image(s)`);
}
if (!existsSync(join(root, 'preview', 'index.html'))) problems.push('preview/index.html is missing');
const preview = readFileSync(join(root, 'preview', 'index.html'), 'utf8');
if ((preview.match(/<img /g) || []).length < pictureCount * 2) problems.push('preview page does not show both themes');
for (const m of preview.matchAll(/src="([^"]+\.svg)"/g)) {
  const target = join(root, 'preview', m[1]);
  if (!existsSync(target)) problems.push(`preview references missing file: ${m[1]}`);
}

console.log(`Checked ${files.length} SVG cards (${files.length / 2} cards × light/dark).`);
for (const n of notes) console.log(`  · ${n}`);
if (problems.length) {
  console.error(`FAILED with ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('OK: XML well-formed, fonts embedded, animations + reduced-motion present, README and preview references valid.');
