// The nine cards. Every card is a self-contained SVG document: CSS-only motion,
// an embedded JetBrains Mono subset (filled in by render.mjs) and no outside files.
import * as simpleIcons from 'simple-icons';
import {
  xml, bucketCss, bucketIndex, PERIOD, fmt, shortDate, dateRange, wrapText, truncate,
  fitFontSize, iconFill, luminance, sampleBadge, titleLabel, cardShell, hash7,
} from './core.mjs';
import { computeStreaks, buildLanguageSegments, colorForLanguage } from './data.mjs';

/* ------------------------------------------------------------------ icons */

const normKey = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9+#]/g, '');
const ICON_ALIASES = {
  node: 'nodedotjs', nodejs: 'nodedotjs', next: 'nextdotjs', nextjs: 'nextdotjs',
  vscode: 'visualstudiocode', tailwind: 'tailwindcss', postgres: 'postgresql', mongo: 'mongodb',
  aws: 'amazonwebservices', gcp: 'googlecloud', 'c++': 'cplusplus', 'c#': 'csharp',
  'react native': 'react', reactnative: 'react', 'three.js': 'threedotjs', threejs: 'threedotjs',
  'vue.js': 'vuedotjs', 'nuxt.js': 'nuxtdotjs', 'express.js': 'express', 'socket.io': 'socketdotio',
  'github actions': 'githubactions', 'google cloud': 'googlecloud', 'azure': 'microsoftazure',
  'microsoft azure': 'microsoftazure', 'rest api': 'openapiinitiative', 'openai': 'openai',
};
let iconMapCache = null;
function iconMap() {
  if (iconMapCache) return iconMapCache;
  const map = new Map();
  for (const icon of Object.values(simpleIcons)) {
    if (icon && typeof icon === 'object' && typeof icon.path === 'string' && icon.title) {
      map.set(normKey(icon.title), icon);
      map.set(normKey(icon.slug), icon);
    }
  }
  iconMapCache = map;
  return map;
}
function findIcon(name) {
  const raw = normKey(name);
  if (!raw) return null;
  return iconMap().get(raw) || iconMap().get(normKey(ICON_ALIASES[raw] || '')) || null;
}

function brandGlyph(icon, x, y, size, theme) {
  const fill = iconFill(icon.hex, theme);
  const scale = size / 24;
  return `<path d="${icon.path}" fill="${fill}" transform="translate(${x} ${y}) scale(${scale.toFixed(4)})"/>`;
}

function fallbackGlyph(label, x, y, size, theme) {
  const letter = (String(label).trim()[0] || '?').toUpperCase();
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${(size * 0.22).toFixed(1)}" fill="${theme.panel}" stroke="${theme.accent}" stroke-width="1.5"/><text x="${x + size / 2}" y="${y + size * 0.69}" text-anchor="middle" class="mono" font-size="${(size * 0.52).toFixed(1)}" fill="${theme.accent}">${xml(letter)}</text>`;
}

function fitLines(text, maxChars, maxLines) {
  const lines = wrapText(text, maxChars);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = truncate(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(' ')}`, maxChars);
  return kept;
}

const GLYPHS = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function rngFrom(text) {
  let a = 2166136261;
  for (let i = 0; i < text.length; i++) {
    a ^= text.charCodeAt(i);
    a = Math.imul(a, 16777619);
  }
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------------------------------------------------------- 1 header */

export function headerCard(cfg, data, theme, photoGrid) {
  const w = 1280;
  const h = 420;
  const css = [];
  const body = [];

  // Photo mosaic, 40x40 rounded squares.
  const cell = 9;
  const sq = 8;
  const px = 40;
  const py = 30;
  css.push(bucketCss('hp', { buckets: 24, buildEnd: 44, popLen: 4, hidden: 'opacity:0;transform:scale(.2)' }));
  body.push(`<g aria-hidden="true">`);
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const level = photoGrid[y][x];
      const rx = px + x * cell;
      const ry = py + y * cell;
      if (level < 0) {
        body.push(`<rect x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="2" fill="${theme.empty}"/>`);
      } else {
        const bucket = bucketIndex(x + y, 78, 24);
        body.push(`<rect class="hp${bucket}" x="${rx}" y="${ry}" width="${sq}" height="${sq}" rx="2" fill="${theme.ramp[level]}"/>`);
      }
    }
  }
  body.push(`</g>`);

  // Pixel name on a contribution-style grid.
  const rawName = String(cfg.name || 'YOURNAME').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 .\-]/g, '').trim().slice(0, 8) || 'YOU';
  const cols = rawName.length * 6 - 1;
  const rows = 7;
  const nx = 470;
  const ny = 74;
  const avail = w - nx - 44;
  const pitch = Math.max(8, Math.min(15, Math.floor(avail / cols)));
  const nsize = pitch - 3;
  const gridW = cols * pitch - 3;
  const gridH = rows * pitch - 3;
  const glyphCells = new Map();
  [...rawName].forEach((ch, ci) => {
    const g = GLYPHS[ch] || GLYPHS[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (g[r][c] === '1') glyphCells.set(`${ci * 6 + c},${r}`, ch);
      }
    }
  });
  const rand = rngFrom(`name:${rawName}`);
  const nameCss = [
    bucketCss('hb', { buckets: 16, buildEnd: 28, popLen: 3.5, hidden: 'opacity:0;transform:scale(.2)' }),
    bucketCss('hn', { buckets: 20, buildStart: 10, buildEnd: 48, popLen: 4, hidden: 'opacity:0;transform:scale(.15)' }),
  ].join('\n');
  body.push(`<g aria-hidden="true">`);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = nx + c * pitch;
      const y = ny + r * pitch;
      if (glyphCells.has(`${c},${r}`)) continue;
      const level = rand() < 0.6 ? 1 + Math.floor(rand() * 3) : 0;
      const bucket = bucketIndex(c, cols - 1, 16);
      body.push(`<rect class="hb${bucket}" x="${x}" y="${y}" width="${nsize}" height="${nsize}" rx="2" fill="${theme.squares[level]}"/>`);
    }
  }
  for (const key of glyphCells.keys()) {
    const [c, r] = key.split(',').map(Number);
    const bucket = bucketIndex(c, cols - 1, 20);
    body.push(`<rect class="hn${bucket}" x="${nx + c * pitch}" y="${ny + r * pitch}" width="${nsize}" height="${nsize}" rx="2" fill="${theme.accentBright}"/>`);
  }
  body.push(`</g>`);

  // Soft light sweep across the name.
  const sweepW = 180;
  css.push(`@keyframes sweep{0%,37%{transform:translateX(0);opacity:0}42%{opacity:.5}59%{transform:translateX(${gridW + 260}px);opacity:.5}64%,100%{transform:translateX(${gridW + 260}px);opacity:0}}.sweep{opacity:0;animation:sweep ${PERIOD}s infinite;pointer-events:none}`);
  const defs = `<linearGradient id="sweepGrad" x1="0" x2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`;
  body.push(`<rect class="sweep" x="${nx - sweepW}" y="${ny - 8}" width="${sweepW}" height="${gridH + 16}" fill="url(#sweepGrad)"/>`);

  // Role and location.
  const role = truncate(cfg.role || 'Your role here — edit profile/config.json', 56);
  const location = truncate(cfg.location || 'City, Country', 54);
  const roleSize = fitFontSize(role, w - nx - 44, 26, 16);
  body.push(`<text x="${nx}" y="222" class="mono" font-size="11" letter-spacing="2.4" fill="${theme.secondary}">HELLO, I AM</text>`);
  body.push(`<text x="${nx}" y="262" class="mono" font-size="${roleSize}" fill="${theme.text}">${xml(role)}</text>`);
  body.push(`<rect x="${nx}" y="288" width="8" height="8" rx="2" fill="${theme.accent}"/>`);
  body.push(`<text x="${nx + 18}" y="298" class="mono" font-size="15" letter-spacing="0.5" fill="${theme.secondary}">${xml(location)}</text>`);

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Header: a 40 by 40 square mosaic portrait beside the pixel name ${rawName}`,
    css: [...css, nameCss].join('\n'),
    defs,
    body: body.join('\n'),
  });
}

/* ----------------------------------------------------------------- 2 about */

export function aboutCard(cfg, data, theme) {
  const w = 1280;
  const items = (Array.isArray(cfg.about) ? cfg.about : []).slice(0, 6).map((item) => {
    if (typeof item === 'string') return { message: item, date: '' };
    return { message: String(item?.message ?? item?.text ?? ''), date: String(item?.date ?? '') };
  }).filter((x) => x.message);
  if (items.length === 0) items.push({ message: 'edit profile/config.json to add your commits', date: '' });
  const rows = items.length;
  const rowH = 56;
  const firstY = 118;
  const h = firstY + (rows - 1) * rowH + 54;
  const mainX = 62;
  const branchX = 94;
  const lanes = rows >= 4 ? [mainX, branchX, branchX, mainX, ...Array(Math.max(0, rows - 4)).fill(mainX)] : Array(rows).fill(mainX);

  const css = [bucketCss('ab', { buckets: Math.max(1, rows), buildEnd: 46, popLen: 5, hidden: 'opacity:0' })];
  const body = [];
  body.push(titleLabel(theme, 'about', 40, 48));
  body.push(`<text x="${w - 40}" y="46" text-anchor="end" class="mono" font-size="12" fill="${theme.muted}">$ git log --graph --oneline --decorate</text>`);
  body.push(`<line x1="40" y1="72" x2="${w - 40}" y2="72" stroke="${theme.border}" stroke-width="1.5"/>`);

  // Commit graph: a main lane and, for four or more rows, a short-lived branch.
  body.push(`<g aria-hidden="true">`);
  for (let i = 0; i < rows; i++) {
    const y = firstY + i * rowH;
    const lane = lanes[i];
    if (i < rows - 1) {
      const nextY = firstY + (i + 1) * rowH;
      const nextX = lanes[i + 1];
      const path = lane === nextX
        ? `M${lane} ${y} L${nextX} ${nextY}`
        : `M${lane} ${y} C${lane} ${y + 26} ${nextX} ${nextY - 26} ${nextX} ${nextY}`;
      body.push(`<path class="ab${Math.min(rows - 1, i + 1)}" d="${path}" fill="none" stroke="${theme.accent}" stroke-opacity="0.5" stroke-width="2" stroke-linecap="round"/>`);
    }
  }
  for (let i = 0; i < rows; i++) {
    const y = firstY + i * rowH;
    const lane = lanes[i];
    body.push(`<g class="ab${bucketIndex(i, rows, Math.max(1, rows))}"><circle cx="${lane}" cy="${y}" r="6" fill="${theme.accent}"/>${i === 0 ? `<circle cx="${lane}" cy="${y}" r="11" fill="none" stroke="${theme.accent}" stroke-opacity="0.35" stroke-width="1.5"/>` : ''}</g>`);
  }
  body.push(`</g>`);

  const msgX = 214;
  const dateX = w - 40;
  const maxMsgChars = Math.max(24, Math.floor((dateX - 120 - msgX) / (20 * 0.6)));
  for (let i = 0; i < rows; i++) {
    const y = firstY + i * rowH;
    const item = items[i];
    const hash = hash7(`${item.message}|${item.date}`);
    const cls = `ab${bucketIndex(i, rows, Math.max(1, rows))}`;
    const msg = truncate(item.message, maxMsgChars);
    const head = i === 0 ? ` <tspan fill="${theme.accent}">(HEAD -&gt; main)</tspan>` : '';
    body.push(`<g class="${cls}">`);
    body.push(`<text x="128" y="${y + 5}" class="mono" font-size="16" fill="${theme.accent}">${hash}</text>`);
    body.push(`<text x="${msgX}" y="${y + 7}" class="mono" font-size="20" fill="${theme.text}">${xml(msg)}${head}</text>`);
    if (item.date) body.push(`<text x="${dateX}" y="${y + 5}" text-anchor="end" class="mono" font-size="13" letter-spacing="0.4" fill="${theme.muted}">${xml(item.date)}</text>`);
    body.push(`</g>`);
  }

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `About: a git log graph with ${rows} commits describing me`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ----------------------------------------------------------------- 3 stack */

export function stackCard(cfg, data, theme) {
  const w = 1280;
  const names = (Array.isArray(cfg.stack) ? cfg.stack : []).slice(0, 16).map((x) => String(x).trim()).filter(Boolean);
  if (names.length === 0) names.push('JavaScript', 'TypeScript', 'Node.js', 'Git');
  const rows = Math.ceil(names.length / 8);
  const tile = 132;
  const gap = 18;
  const rowGap = 18;
  const x0 = Math.round((w - (8 * tile + 7 * gap)) / 2);
  const y0 = 100;
  const h = y0 + rows * tile + (rows - 1) * rowGap + 40;
  const css = [bucketCss('sk', { buckets: 24, buildEnd: 46, popLen: 4, hidden: 'opacity:0;transform:translateY(14px) scale(.88)' })];
  const body = [];
  body.push(titleLabel(theme, 'stack', 40, 48));
  body.push(`<text x="${w - 40}" y="46" text-anchor="end" class="mono" font-size="12" fill="${theme.muted}">${xml(String(names.length).padStart(2, '0'))} tools · always shipping</text>`);

  names.forEach((name, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = x0 + col * (tile + gap);
    const y = y0 + row * (tile + rowGap);
    const bucket = bucketIndex(i, names.length, 24);
    const icon = findIcon(name);
    const fs = fitFontSize(name, tile - 18, 15, 9);
    body.push(`<g class="sk${bucket}">`);
    body.push(`<rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="18" fill="${theme.panel}" stroke="${theme.border}" stroke-width="1.5"/>`);
    if (icon) {
      body.push(brandGlyph(icon, x + (tile - 44) / 2, y + 22, 44, theme));
    } else {
      body.push(fallbackGlyph(name, x + (tile - 44) / 2, y + 22, 44, theme));
    }
    body.push(`<text x="${x + tile / 2}" y="${y + 106}" text-anchor="middle" class="mono" font-size="${fs}" fill="${theme.text}">${xml(name)}</text>`);
    body.push(`</g>`);
  });

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Stack: ${names.join(', ')}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ----------------------------------------------------------------- 4 stats */

export function statsCard(cfg, data, theme) {
  const w = 630;
  const h = 372;
  const stats = [
    { label: 'COMMITS', value: Number(data.stats?.commits) || 0 },
    { label: 'PRS', value: Number(data.stats?.pullRequests) || 0 },
    { label: 'ISSUES', value: Number(data.stats?.issues) || 0 },
    { label: 'STARS', value: Number(data.stats?.stars) || 0 },
    { label: 'REPOS', value: Number(data.stats?.repos) || 0 },
  ];
  const maxV = Math.max(1, ...stats.map((s) => s.value));
  const maxBlocks = 9;
  const baseline = 292;
  const colW = 82;
  const colGap = 26;
  const left = (w - (stats.length * colW + (stats.length - 1) * colGap)) / 2;
  const blockH = 13;
  const blockGap = 5;

  const css = [
    bucketCss('sb', { buckets: 20, buildEnd: 52, popLen: 4, hidden: 'opacity:0;transform:translateY(-22px) scale(.82)' }),
    bucketCss('st', { buckets: 16, buildEnd: 46, popLen: 4, hidden: 'opacity:0' }),
  ];
  const body = [];
  body.push(titleLabel(theme, 'stats', 36, 48));
  body.push(`<text x="36" y="70" class="mono" font-size="12" fill="${theme.muted}">${fmt(data.followers)} followers</text>`);
  if (data.sample) body.push(sampleBadge(theme, w));
  body.push(`<line x1="36" y1="${baseline + 3}" x2="${w - 36}" y2="${baseline + 3}" stroke="${theme.border}" stroke-width="1.5"/>`);

  let seq = 0;
  const totalBlocks = stats.reduce((sum, s) => {
    const blocks = Math.max(1, Math.round((Math.log10(s.value + 1) / Math.log10(maxV + 1)) * maxBlocks));
    return sum + blocks;
  }, 0);

  stats.forEach((s, i) => {
    const blocks = Math.max(1, Math.round((Math.log10(s.value + 1) / Math.log10(maxV + 1)) * maxBlocks));
    const cx = left + colW / 2 + i * (colW + colGap);
    for (let b = 0; b < blocks; b++) {
      const y = baseline - (b + 1) * blockH - b * blockGap;
      const fill = theme.squares[Math.min(4, 1 + (b % 4))];
      const bucket = bucketIndex(seq, totalBlocks, 20);
      body.push(`<rect class="sb${bucket}" x="${cx - colW / 2}" y="${y}" width="${colW}" height="${blockH}" rx="3.5" fill="${fill}"/>`);
      seq += 1;
    }
    const topY = baseline - blocks * blockH - (blocks - 1) * blockGap;
    const labelCls = `st${bucketIndex(i, stats.length, 16)}`;
    const valueSize = fitFontSize(fmt(s.value), colW + 20, 25, 16);
    body.push(`<g class="${labelCls}">`);
    body.push(`<text x="${cx}" y="${topY - 14}" text-anchor="middle" class="mono" font-size="${valueSize}" fill="${theme.text}">${fmt(s.value)}</text>`);
    body.push(`<text x="${cx}" y="328" text-anchor="middle" class="mono" font-size="11" letter-spacing="1.6" fill="${theme.secondary}">${s.label}</text>`);
    body.push(`</g>`);
  });

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Stats: ${stats.map((s) => `${s.label.toLowerCase()} ${fmt(s.value)}`).join(', ')}${data.sample ? ' (sample data)' : ''}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ------------------------------------------------------------- 5 languages */

export function languagesCard(cfg, data, theme) {
  const w = 630;
  const h = 392;
  const segments = buildLanguageSegments(data.languages);
  const totalPct = segments.reduce((s, x) => s + x.pct, 0);
  const filled = [];
  segments.forEach((seg, i) => {
    const color = theme.lang[i % theme.lang.length];
    for (let k = 0; k < seg.pct && filled.length < 100; k++) filled.push(color);
  });
  while (filled.length < 100) filled.push(theme.lang[theme.lang.length - 1]);

  const css = [
    bucketCss('lg', { buckets: 22, buildEnd: 52, popLen: 3.4, hidden: 'opacity:0;transform:scale(.2)' }),
    bucketCss('lt', { buckets: 8, buildStart: 24, buildEnd: 56, popLen: 4, hidden: 'opacity:0' }),
  ];
  const body = [];
  body.push(titleLabel(theme, 'languages', 36, 48));
  if (data.sample) body.push(sampleBadge(theme, w));

  const gx = 38;
  const gy = 94;
  const pitch = 27;
  const size = 21;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    body.push(`<rect x="${gx + c * pitch}" y="${gy + r * pitch}" width="${size}" height="${size}" rx="5" fill="${theme.empty}"/>`);
  }
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const bucket = bucketIndex(i, 100, 22);
    body.push(`<rect class="lg${bucket}" x="${gx + c * pitch}" y="${gy + r * pitch}" width="${size}" height="${size}" rx="5" fill="${filled[i]}"/>`);
  }

  const lx = 334;
  body.push(`<text x="${lx}" y="102" class="mono" font-size="11" letter-spacing="1.4" fill="${theme.muted}">100 SQUARES = 100%</text>`);
  const legend = segments.length ? segments : [{ name: 'No language data', pct: 0 }];
  legend.forEach((seg, i) => {
    const y = 138 + i * 38;
    const color = theme.lang[i % theme.lang.length];
    const cls = `lt${bucketIndex(i, legend.length, 8)}`;
    body.push(`<g class="${cls}">`);
    body.push(`<rect x="${lx}" y="${y - 12}" width="13" height="13" rx="3.5" fill="${color}"/>`);
    body.push(`<text x="${lx + 24}" y="${y}" class="mono" font-size="15" fill="${theme.text}">${xml(truncate(seg.name, 16))}</text>`);
    body.push(`<text x="${w - 36}" y="${y}" text-anchor="end" class="mono" font-size="14" fill="${theme.secondary}">${seg.pct}%</text>`);
    body.push(`</g>`);
  });
  if (totalPct !== 100 && totalPct > 0) body.push(`<text x="${lx}" y="${h - 20}" class="mono" font-size="10" fill="${theme.muted}">rounded to 100 squares</text>`);

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Languages: ${segments.map((s) => `${s.name} ${s.pct}%`).join(', ')}${data.sample ? ' (sample data)' : ''}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ---------------------------------------------------------------- 6 streak */

export function streakCard(cfg, data, theme) {
  const w = 1280;
  const h = 392;
  const weeks = data.calendar?.weeks || [];
  const stats = computeStreaks(data.calendar);
  const cell = 12;
  const gap = 3;
  const pitch = 15;
  const x0 = 44;
  const y0 = 124;

  const css = [
    bucketCss('ys', { buckets: 24, buildEnd: 28, popLen: 4, hidden: 'opacity:0;transform:scale(.15)' }),
    bucketCss('yt', { buckets: Math.min(30, Math.max(1, stats.longest.length)), buildStart: 30, buildEnd: 76, popLen: 4, hidden: 'opacity:0;transform:scale(.15)' }),
  ];
  const body = [];
  body.push(titleLabel(theme, 'streak', 40, 48));
  if (data.sample) body.push(sampleBadge(theme, w));

  const pos = new Map();
  weeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day, di) => {
      if (day?.date) pos.set(day.date, { wi, di });
    });
  });

  // Month labels above the year grid.
  let lastMonth = '';
  weeks.forEach((week, wi) => {
    const first = week.contributionDays?.[0]?.date;
    if (!first) return;
    const d = new Date(`${first}T00:00:00Z`);
    const m = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    if (m !== lastMonth && wi < weeks.length - 1) {
      body.push(`<text x="${x0 + wi * pitch}" y="${y0 - 12}" class="mono" font-size="11" fill="${theme.muted}">${m}</text>`);
      lastMonth = m;
    }
  });

  // Full-year graph.
  weeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day, di) => {
      const count = Number(day?.contributionCount) || 0;
      let level = 0;
      if (count >= 11) level = 4;
      else if (count >= 6) level = 3;
      else if (count >= 3) level = 2;
      else if (count >= 1) level = 1;
      const bucket = bucketIndex(wi, Math.max(1, weeks.length - 1), 24);
      body.push(`<rect class="ys${bucket}" x="${x0 + wi * pitch}" y="${y0 + di * pitch}" width="${cell}" height="${cell}" rx="3" fill="${theme.squares[level]}"/>`);
    });
  });

  // Light up the longest streak, one day at a time.
  if (stats.longest.length > 0) {
    const streakDays = stats.days.filter((d) => d.date >= stats.longest.start && d.date <= stats.longest.end);
    const buckets = Math.min(30, Math.max(1, streakDays.length));
    streakDays.forEach((d, j) => {
      const p = pos.get(d.date);
      if (!p) return;
      const bucket = bucketIndex(j, streakDays.length, buckets);
      const x = x0 + p.wi * pitch;
      const y = y0 + p.di * pitch;
      body.push(`<g class="yt${bucket}"><rect x="${x - 2}" y="${y - 2}" width="${cell + 4}" height="${cell + 4}" rx="5" fill="${theme.accentBright}" fill-opacity="0.22"/><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.accentBright}"/></g>`);
    });
  }

  // Less / more key.
  body.push(`<text x="${x0}" y="352" class="mono" font-size="11" letter-spacing="1.4" fill="${theme.muted}">LESS</text>`);
  for (let i = 0; i < 4; i++) {
    body.push(`<rect x="${x0 + 46 + i * 19}" y="340" width="12" height="12" rx="3" fill="${theme.squares[i + 1]}"/>`);
  }
  body.push(`<text x="${x0 + 46 + 4 * 19 + 6}" y="352" class="mono" font-size="11" letter-spacing="1.4" fill="${theme.muted}">MORE</text>`);

  // Right column: total, current streak, longest streak.
  const rx = 902;
  body.push(`<line x1="872" y1="96" x2="872" y2="352" stroke="${theme.border}" stroke-width="1.5"/>`);
  body.push(`<text x="${rx}" y="108" class="mono" font-size="11" letter-spacing="1.8" fill="${theme.secondary}">TOTAL CONTRIBUTIONS</text>`);
  body.push(`<text x="${rx}" y="158" class="mono" font-size="48" fill="${theme.text}">${fmt(stats.total)}</text>`);

  const drawStreak = (label, s, labelY, numY, dateY) => {
    body.push(`<text x="${rx}" y="${labelY}" class="mono" font-size="11" letter-spacing="1.8" fill="${theme.secondary}">${label}</text>`);
    const num = fmt(s.length);
    body.push(`<text x="${rx}" y="${numY}" class="mono" font-size="40" fill="${theme.accent}">${num}</text>`);
    body.push(`<text x="${rx + num.length * 24 + 8}" y="${numY - 3}" class="mono" font-size="13" fill="${theme.secondary}">days</text>`);
    if (s.length > 0) body.push(`<text x="${rx}" y="${dateY}" class="mono" font-size="12" fill="${theme.muted}">${xml(dateRange(s.start, s.end))}</text>`);
  };
  drawStreak('CURRENT STREAK', stats.current, 200, 244, 266);
  drawStreak('LONGEST STREAK', stats.longest, 292, 336, 358);

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Streak: ${fmt(stats.total)} contributions, current ${stats.current.length} days, longest ${stats.longest.length} days${data.sample ? ' (sample data)' : ''}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* --------------------------------------------------------------- 7 projects */

export function projectsHeadingCard(cfg, data, theme) {
  const w = 1280;
  const h = 140;
  const count = Array.isArray(cfg.projects) ? cfg.projects.length : 0;
  const css = [
    bucketCss('ph', { buckets: 1, buildEnd: 8, popLen: 6, hidden: 'opacity:0;transform:translateY(10px)' }),
    bucketCss('po', { buckets: 8, buildEnd: 46, popLen: 4, hidden: 'opacity:0;transform:translateY(-10px) rotate(-8deg)' }),
  ];
  const body = [];
  body.push(titleLabel(theme, 'projects', 40, 48));
  body.push(`<g class="ph0"><text x="40" y="104" class="mono" font-size="40" fill="${theme.text}">selected work</text></g>`);
  body.push(`<text x="${w - 40}" y="46" text-anchor="end" class="mono" font-size="12" fill="${theme.muted}">${xml(String(count).padStart(2, '0'))} repositories</text>`);
  const shades = [theme.squares[1], theme.squares[2], theme.squares[3], theme.squares[4], theme.squares[3], theme.squares[2], theme.squares[1], theme.squares[2]];
  for (let i = 0; i < 8; i++) {
    const x = w - 40 - (8 - i) * 26 + 6;
    body.push(`<rect class="po${i}" x="${x}" y="78" width="20" height="20" rx="4" fill="${shades[i]}"/>`);
  }
  return cardShell({ width: w, height: h, theme, title: 'Projects heading: selected work', css: css.join('\n'), body: body.join('\n') });
}

export function projectCard(project, index, theme) {
  const w = 630;
  const h = 232;
  const p = project || {};
  const prefix = `pj${index}`;
  const css = [bucketCss(prefix, { buckets: 14, buildEnd: 46, popLen: 4, hidden: 'opacity:0;transform:translateY(12px)' })];
  let seq = 0;
  const cls = () => `${prefix}${bucketIndex(seq++, 9, 14)}`;
  const body = [];
  const name = truncate(String(p.name || `project-${index + 1}`), 30);
  const desc = String(p.description || 'Add a one-sentence description in profile/config.json.');
  const language = String(p.language || 'Code');
  const langColorRaw = p.color || colorForLanguage(language);
  const langColor = theme.dark ? langColorRaw : (luminance(langColorRaw) > 0.68 ? theme.accentDeep : langColorRaw);
  const tags = (Array.isArray(p.tags) ? p.tags : []).slice(0, 3).map((t) => String(t));
  const nameSize = fitFontSize(name, w - 72, 28, 17);
  const descLines = fitLines(desc, 55, 2);

  body.push(`<g class="${cls()}"><text x="36" y="44" class="mono" font-size="11" letter-spacing="1.8" fill="${theme.secondary}">REPO</text></g>`);
  const langW = Math.ceil(language.length * 7.6);
  body.push(`<g class="${cls()}"><circle cx="${w - 36 - langW - 13}" cy="40" r="5" fill="${langColor}"/><text x="${w - 36}" y="44" text-anchor="end" class="mono" font-size="12" fill="${theme.secondary}">${xml(language)}</text></g>`);
  body.push(`<g class="${cls()}"><text x="36" y="86" class="mono" font-size="${nameSize}" fill="${theme.text}">${xml(name)}</text></g>`);
  descLines.forEach((line, lineIndex) => body.push(`<g class="${cls()}"><text x="36" y="${116 + lineIndex * 25}" class="mono" font-size="16" fill="${theme.secondary}">${xml(line)}</text></g>`));
  let tx = 36;
  tags.forEach((tag) => {
    const tw = Math.max(44, tag.length * 7.4 + 22);
    if (tx + tw > w - 36) return;
    body.push(`<g class="${cls()}"><rect x="${tx}" y="180" width="${tw}" height="28" rx="14" fill="${theme.panel}" stroke="${theme.border}" stroke-width="1"/><text x="${tx + tw / 2}" y="198" text-anchor="middle" class="mono" font-size="12" fill="${theme.secondary}">${xml(tag)}</text></g>`);
    tx += tw + 10;
  });

  return cardShell({
    width: w,
    height: h,
    theme,
    title: `Project ${name}: ${desc}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ------------------------------------------------------------------ 8 links */

export const LINK_META = {
  instagram: { label: 'Instagram', icon: 'instagram', brand: '#FF0069' },
  github: { label: 'GitHub', icon: 'github', brand: '#181717' },
  linkedin: { label: 'LinkedIn', custom: 'linkedin', brand: '#0A66C2' },
  email: { label: 'Email', custom: 'email', brand: '#E1141A' },
};

export function linkList(cfg) {
  const links = cfg.links && typeof cfg.links === 'object' ? cfg.links : {};
  return Object.keys(LINK_META).filter((key) => typeof links[key] === 'string' && links[key].trim()).map((key) => ({ key, ...LINK_META[key], url: links[key].trim() }));
}

function linkHandle(key, url) {
  if (key === 'email') return truncate(url.replace(/^mailto:/i, ''), 24);
  try {
    const u = new URL(url);
    const part = u.pathname.split('/').filter(Boolean).pop() || u.hostname.replace(/^www\./, '');
    return `@${truncate(decodeURIComponent(part), 20)}`;
  } catch {
    return truncate(url, 22);
  }
}

function customLinkGlyph(key, x, y, size, theme) {
  if (key === 'linkedin') {
    return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${(size * 0.2).toFixed(1)}" fill="${theme.accent}"/><text x="${x + size * 0.5}" y="${y + size * 0.67}" text-anchor="middle" class="mono" font-size="${(size * 0.56).toFixed(1)}" fill="${theme.onAccent}">in</text>`;
  }
  const s = size / 32;
  return `<g transform="translate(${x} ${y}) scale(${s.toFixed(4)})" fill="none" stroke="${theme.accent}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="27" height="20" rx="4"/><path d="M4 9.5 L16 18.5 L28 9.5"/></g>`;
}

export function linkCard(link, theme) {
  const w = 300;
  const h = 124;
  const prefix = `ln${link.key}`;
  const css = [bucketCss(prefix, { buckets: 8, buildEnd: 44, popLen: 4, hidden: 'opacity:0;transform:translateY(10px)' })];
  let seq = 0;
  const cls = () => `${prefix}${bucketIndex(seq++, 5, 8)}`;
  const body = [];
  const icon = link.icon ? findIcon(link.icon) : null;
  body.push(`<g class="${cls()}">${icon ? brandGlyph(icon, 26, 42, 36, theme) : customLinkGlyph(link.custom || link.key, 26, 42, 36, theme)}</g>`);
  body.push(`<g class="${cls()}"><text x="78" y="60" class="mono" font-size="19" fill="${theme.text}">${xml(link.label)}</text></g>`);
  body.push(`<g class="${cls()}"><text x="78" y="84" class="mono" font-size="12" fill="${theme.secondary}">${xml(linkHandle(link.key, link.url))}</text></g>`);
  return cardShell({
    width: w,
    height: h,
    theme,
    title: `${link.label} link: ${linkHandle(link.key, link.url)}`,
    css: css.join('\n'),
    body: body.join('\n'),
  });
}

/* ----------------------------------------------------------------- 9 footer */

export function footerCard(cfg, data, theme) {
  const w = 1280;
  const h = 220;
  const n = 40;
  const sq = 16;
  const gap = 4;
  const totalW = n * (sq + gap) - gap;
  const x0 = (w - totalW) / 2;
  const y0 = 96;
  const css = [
    bucketCss('ft', { buckets: 1, buildEnd: 6, popLen: 4, hidden: 'opacity:0' }),
    bucketCss('fb', { buckets: 22, buildStart: 2, buildEnd: 46, popLen: 3, hidden: 'opacity:0;transform:scale(.2)' }),
    bucketCss('fe', { buckets: 1, buildStart: 50, buildEnd: 55, popLen: 4, hidden: 'opacity:0;transform:translateY(8px)' }),
  ];
  const body = [];
  body.push(`<g class="ft0"><text x="${w / 2}" y="62" text-anchor="middle" class="mono" font-size="22" fill="${theme.text}"><tspan fill="${theme.accent}">$</tspan> git push origin main</text></g>`);
  for (let i = 0; i < n; i++) {
    body.push(`<rect x="${x0 + i * (sq + gap)}" y="${y0}" width="${sq}" height="${sq}" rx="4" fill="${theme.empty}"/>`);
  }
  for (let i = 0; i < n; i++) {
    const bucket = bucketIndex(i, n, 22);
    body.push(`<rect class="fb${bucket}" x="${x0 + i * (sq + gap)}" y="${y0}" width="${sq}" height="${sq}" rx="4" fill="${theme.squares[1 + (i % 3)]}"/>`);
  }
  body.push(`<g class="fe0"><text x="${w / 2}" y="170" text-anchor="middle" class="mono" font-size="20" fill="${theme.secondary}">Everything up-to-date</text></g>`);
  return cardShell({ width: w, height: h, theme, title: 'Footer: git push origin main, progress squares, Everything up-to-date', css: css.join('\n'), body: body.join('\n') });
}
