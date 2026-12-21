// Shared visual language, theme tokens and small SVG helpers.
import { createHash } from 'node:crypto';

export const PERIOD = 12;

export function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const int = parseInt(n, 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

export function rgbToHex({ r, g, b }) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

export function mixColor(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}

export function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const f = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function makeRamp(stops, count = 7) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const scaled = t * (stops.length - 1);
    const lo = Math.floor(scaled);
    const hi = Math.min(stops.length - 1, lo + 1);
    out.push(mixColor(stops[lo], stops[hi], scaled - lo));
  }
  return out;
}

export const THEMES = {
  light: {
    mode: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    muted: '#806763',
    panel: '#F6E9E2',
    panelStrong: '#F1E2DD',
    empty: '#F1E2DD',
    accent: '#E1141A',
    accentBright: '#E1141A',
    accentDeep: '#9A0B10',
    onAccent: '#FBF3EC',
    badgeBg: '#F1E2DD',
    badgeText: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    ramp: makeRamp(['#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'], 7),
    lang: ['#9A0B10', '#E1141A', '#F08A80', '#7A5E5A', '#C9ADA6', '#A98F8B'],
    shadow: 'rgba(30,11,12,0.06)',
    dark: false,
  },
  dark: {
    mode: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    muted: '#9A7F7B',
    panel: '#1D0F10',
    panelStrong: '#24100F',
    empty: '#24100F',
    accent: '#FF5A5E',
    accentBright: '#FF5A5E',
    accentDeep: '#E1141A',
    onAccent: '#140A0B',
    badgeBg: '#24100F',
    badgeText: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    ramp: makeRamp(['#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'], 7),
    lang: ['#FF5A5E', '#E1141A', '#F08A80', '#A98F8B', '#9A1218', '#5A0D12'],
    shadow: 'rgba(0,0,0,0.25)',
    dark: true,
  },
};

export function xml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function hash7(text) {
  return createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

export function fmt(n) {
  return new Intl.NumberFormat('en-US').format(Number(n) || 0);
}

export function shortDate(iso, withYear = false) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(iso);
  const opts = { month: 'short', day: 'numeric', timeZone: 'UTC' };
  if (withYear) opts.year = 'numeric';
  return d.toLocaleDateString('en-US', opts).replace(',', '');
}

export function dateRange(startIso, endIso) {
  if (!startIso || !endIso) return '';
  const sameYear = String(startIso).slice(0, 4) === String(endIso).slice(0, 4);
  return `${shortDate(startIso, !sameYear)} – ${shortDate(endIso)}`;
}

export function wrapText(text, maxChars) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    if (word.length > maxChars) {
      if (line) { lines.push(line); line = ''; }
      for (let i = 0; i < word.length; i += maxChars) lines.push(word.slice(i, i + maxChars));
      continue;
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

export function truncate(text, maxChars) {
  const s = String(text);
  if (s.length <= maxChars) return s;
  return `${s.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

export function fitFontSize(text, maxWidth, max = 16, min = 9, ratio = 0.6) {
  const size = Math.floor(maxWidth / Math.max(1, String(text).length * ratio));
  return Math.max(min, Math.min(max, size));
}

/** Pick an icon fill that stays readable against the card background. */
export function iconFill(brandHex, theme) {
  const hex = `#${String(brandHex || '').replace('#', '')}`;
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return theme.accent;
  const l = luminance(hex);
  if (theme.dark) return l > 0.22 ? hex : theme.text;
  return l < 0.58 ? hex : theme.text;
}

export function bucketIndex(i, total, buckets) {
  if (total <= 1) return 0;
  return Math.max(0, Math.min(buckets - 1, Math.round((i * (buckets - 1)) / (total - 1))));
}

/**
 * Generate a set of keyframes. Every bucket starts hidden, becomes visible during
 * [buildStart, buildEnd], stays still until holdEnd, then clears synchronously.
 * Base styles stay visible so prefers-reduced-motion renders the finished card.
 */
export function bucketCss(prefix, options = {}) {
  const {
    buckets = 18,
    period = PERIOD,
    buildStart = 0,
    buildEnd = 42,
    popLen = 4,
    holdEnd = 88,
    clearEnd = 94,
    hidden = 'opacity:0;transform:scale(.15)',
  } = options;
  const out = [];
  const span = Math.max(0, buildEnd - popLen - buildStart);
  for (let j = 0; j < buckets; j++) {
    const start = buckets === 1 ? buildStart : buildStart + span * (j / (buckets - 1));
    const end = Math.min(buildEnd, start + popLen);
    const name = `${prefix}${j}`;
    out.push(
      `@keyframes ${name}{0%,${start.toFixed(2)}%{${hidden}}${end.toFixed(2)}%,${holdEnd}%{opacity:1;transform:none}${clearEnd}%,100%{${hidden}}}`,
    );
    out.push(`.${name}{animation:${name} ${period}s infinite both;transform-box:fill-box;transform-origin:center}`);
  }
  return out.join('\n');
}

export function sampleBadge(theme, cardWidth, text = 'SAMPLE DATA') {
  const w = text.length * 8.2 + 26;
  const x = cardWidth - 32 - w;
  return `<g><rect x="${x}" y="28" width="${w}" height="26" rx="13" fill="${theme.badgeBg}" stroke="${theme.border}"/><text x="${x + w / 2}" y="45" text-anchor="middle" class="mono" font-size="11" letter-spacing="1.4" fill="${theme.badgeText}">${xml(text)}</text></g>`;
}

export function titleLabel(theme, text, x = 40, y = 48) {
  return `<g><rect x="${x}" y="${y - 11}" width="8" height="8" rx="2" fill="${theme.accent}"/><text x="${x + 18}" y="${y - 2}" class="mono" font-size="13" letter-spacing="2.2" fill="${theme.secondary}">${xml(text.toUpperCase())}</text></g>`;
}

export function cardShell({ width, height, theme, title, css, body, defs = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${xml(title)}">
<title>${xml(title)}</title>
<defs>${defs}</defs>
<style>
@font-face{font-family:'JB';src:url(data:font/woff2;base64,__JBMONO__) format('woff2');font-weight:400;font-style:normal}
.mono{font-family:'JB','JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
${css}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
</style>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="24" fill="${theme.bg}" stroke="${theme.border}"/>
${body}
</svg>`;
}
