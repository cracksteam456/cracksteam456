// Data loading, sample data and streak/language calculations.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const DAY_MS = 86_400_000;

function isoDay(date) {
  return date.toISOString().slice(0, 10);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(text) {
  const h = createHash('sha1').update(String(text)).digest();
  return h.readUInt32BE(0);
}

const SAMPLE_LANGUAGES = [
  { name: 'TypeScript', size: 412_000 },
  { name: 'JavaScript', size: 286_000 },
  { name: 'Python', size: 183_000 },
  { name: 'CSS', size: 94_000 },
  { name: 'HTML', size: 61_000 },
  { name: 'Rust', size: 54_000 },
  { name: 'Shell', size: 21_000 },
  { name: 'Other', size: 12_000 },
];

/**
 * Deterministic demonstration data. Never presented as real numbers:
 * every card that draws from it carries a "Sample data" badge.
 */
export function makeSampleData(config = {}) {
  const rng = mulberry32(seedFrom(config.username || 'sample-profile'));
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const totalDays = 53 * 7;
  const start = new Date(end.getTime() - (totalDays - 1) * DAY_MS);
  const longestStart = 186;
  const longestLen = 42;
  const currentLen = 18;
  const days = [];

  for (let i = 0; i < totalDays; i++) {
    const date = new Date(start.getTime() + i * DAY_MS);
    const inLongest = i >= longestStart && i < longestStart + longestLen;
    const inCurrent = i >= totalDays - currentLen;
    let count;
    if (inLongest) {
      count = 3 + Math.floor(rng() * 9);
    } else if (inCurrent) {
      count = 2 + Math.floor(rng() * 7);
    } else if (i === longestStart - 1 || i === longestStart + longestLen || i === totalDays - currentLen - 1) {
      count = 0;
    } else if (rng() < 0.47) {
      count = 0;
    } else {
      count = 1 + Math.floor(rng() * 5);
    }
    days.push({ date: isoDay(date), contributionCount: count });
  }

  const weeks = [];
  for (let i = 0; i < days.length; i += 7) weeks.push({ contributionDays: days.slice(i, i + 7) });

  return {
    source: 'sample',
    sample: true,
    fetchedAt: new Date().toISOString(),
    login: config.username || 'your-username',
    name: config.name || 'YOURNAME',
    followers: 87,
    stats: {
      commits: 512,
      pullRequests: 29,
      issues: 14,
      stars: 214,
      repos: 23,
    },
    languages: SAMPLE_LANGUAGES.map((x) => ({ ...x, color: '' })),
    calendar: {
      totalContributions: days.reduce((sum, d) => sum + d.contributionCount, 0),
      weeks,
    },
    sampleLongestHint: { start: isoDay(new Date(start.getTime() + longestStart * DAY_MS)), end: isoDay(new Date(start.getTime() + (longestStart + longestLen - 1) * DAY_MS)) },
  };
}

export function loadData(root, config) {
  const dataFile = join(root, 'profile', 'data', 'github.json');
  if (existsSync(dataFile)) {
    try {
      const raw = JSON.parse(readFileSync(dataFile, 'utf8'));
      if (raw && raw.calendar && Array.isArray(raw.calendar.weeks) && raw.calendar.weeks.length > 0) {
        return { ...raw, sample: raw.sample === true || raw.source === 'sample' };
      }
      console.warn('[data] profile/data/github.json is missing calendar data; falling back to sample data.');
    } catch (err) {
      console.warn(`[data] could not read profile/data/github.json (${err.message}); falling back to sample data.`);
    }
  }
  return makeSampleData(config);
}

function flattenDays(calendar) {
  const out = [];
  for (const week of calendar?.weeks || []) {
    for (const day of week?.contributionDays || []) {
      if (day && day.date) out.push({ date: day.date, count: Number(day.contributionCount) || 0 });
    }
  }
  out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return out;
}

export function computeStreaks(calendar, todayIso = isoDay(new Date())) {
  const all = flattenDays(calendar);
  const days = all.filter((d) => d.date <= todayIso);
  let longest = { length: 0, start: null, end: null };
  let runStart = null;
  let runLen = 0;
  for (const d of days) {
    if (d.count > 0) {
      if (runLen === 0) runStart = d.date;
      runLen += 1;
      if (runLen > longest.length) longest = { length: runLen, start: runStart, end: d.date };
    } else {
      runLen = 0;
      runStart = null;
    }
  }
  let curLen = 0;
  let curStart = null;
  let curEnd = null;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) {
      curLen += 1;
      curStart = days[i].date;
      if (!curEnd) curEnd = days[i].date;
    } else break;
  }
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return {
    days,
    total: Number.isFinite(Number(calendar?.totalContributions)) && Number(calendar?.totalContributions) > 0
      ? Math.max(Number(calendar.totalContributions), total)
      : total,
    current: { length: curLen, start: curStart, end: curEnd },
    longest,
  };
}

/** Split a language list into top 5 + Other and assign 100 integer percentage points. */
export function buildLanguageSegments(languages) {
  const clean = (Array.isArray(languages) ? languages : [])
    .map((x) => ({ name: String(x?.name || '').trim(), size: Number(x?.size) || 0 }))
    .filter((x) => x.name && x.size > 0)
    .sort((a, b) => b.size - a.size);
  if (clean.length === 0) return [];
  const top = clean.slice(0, 5);
  const rest = clean.slice(5);
  const list = top.map((x) => ({ ...x }));
  if (rest.length) list.push({ name: 'Other', size: rest.reduce((s, x) => s + x.size, 0) });
  const total = list.reduce((s, x) => s + x.size, 0);
  if (total <= 0) return [];
  const raw = list.map((x) => ({ ...x, exact: (x.size / total) * 100 }));
  const floors = raw.map((x) => ({ ...x, pct: Math.floor(x.exact), rem: x.exact - Math.floor(x.exact) }));
  let left = 100 - floors.reduce((s, x) => s + x.pct, 0);
  const order = floors.map((x, i) => ({ i, rem: x.rem })).sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i].pct += 1;
    left -= 1;
  }
  // Safety for pathological rounding: trim/pad from the largest bucket.
  if (left > 0) floors[0].pct += left;
  for (const x of floors) x.pct = Math.max(0, x.pct);
  return floors.filter((x) => x.pct > 0).map((x) => ({ name: x.name, pct: x.pct, size: x.size }));
}

export function colorForLanguage(name) {
  const n = String(name || '').toLowerCase();
  if (n === 'typescript') return '#3178C6';
  if (n === 'javascript') return '#F7DF1E';
  if (n === 'python') return '#3776AB';
  if (n === 'css') return '#663399';
  if (n === 'html') return '#E34F26';
  if (n === 'rust') return '#DEA584';
  if (n === 'shell' || n === 'bash') return '#89E051';
  if (n === 'go') return '#00ADD8';
  if (n === 'java') return '#E76F00';
  if (n === 'c++' || n === 'cpp') return '#00599C';
  if (n === 'c#') return '#239120';
  if (n === 'vue') return '#41B883';
  if (n === 'svelte') return '#FF3E00';
  if (n === 'dart') return '#0175C2';
  if (n === 'php') return '#777BB4';
  if (n === 'ruby') return '#CC342D';
  return '#A98F8B';
}
