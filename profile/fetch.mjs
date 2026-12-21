// Fetch public GitHub data through the GraphQL API and save profile/data/github.json.
// Usage: GITHUB_TOKEN=ghp_... node profile/fetch.mjs
// With no token (or with --dry-run) it prints a message and exits 0 without touching data.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const config = JSON.parse(readFileSync(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN || '';
const dryRun = process.argv.includes('--dry-run');

if (dryRun) {
  console.log('[fetch] --dry-run: skipped GitHub API request.');
  process.exit(0);
}
if (!token) {
  console.log('[fetch] GITHUB_TOKEN is not set. Skipping GitHub fetch; render will use sample data (or the existing profile/data/github.json).');
  process.exit(0);
}

const login = (process.env.GITHUB_LOGIN || config.username || '').trim();
if (!login || login === 'your-username') {
  console.error('[fetch] Set "username" in profile/config.json (or GITHUB_LOGIN) to your real GitHub login before fetching.');
  process.exit(1);
}

const query = `query ProfileData($login: String!) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    repositories(first: 100, privacy: PUBLIC, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        nameWithOwner
        stargazerCount
        primaryLanguage { name color }
        languages(first: 20, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
    }
  }
}`;

async function main() {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'animated-profile-cards/1.0',
    },
    body: JSON.stringify({ query, variables: { login } }),
  });

  const text = await res.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`GitHub answered HTTP ${res.status} with a non-JSON body (${text.slice(0, 160)}).`);
  }
  if (!res.ok) {
    const msg = payload?.message || payload?.errors?.map((e) => e.message).join('; ') || text.slice(0, 200);
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${msg}`);
  }
  if (Array.isArray(payload.errors) && payload.errors.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((e) => e.message).join('; ')}`);
  }
  const user = payload?.data?.user;
  if (!user) throw new Error(`GitHub user "${login}" was not found (or the token cannot read this public profile).`);

  const repos = user.repositories?.nodes || [];
  const languageSizes = new Map();
  let stars = 0;
  for (const repo of repos) {
    stars += Number(repo?.stargazerCount) || 0;
    for (const edge of repo?.languages?.edges || []) {
      const name = edge?.node?.name;
      const size = Number(edge?.size) || 0;
      if (!name || size <= 0) continue;
      const prev = languageSizes.get(name) || { name, size: 0, color: edge.node.color || '' };
      prev.size += size;
      if (!prev.color && edge.node.color) prev.color = edge.node.color;
      languageSizes.set(name, prev);
    }
  }
  const languages = [...languageSizes.values()].sort((a, b) => b.size - a.size).slice(0, 30);
  const contributions = user.contributionsCollection || {};
  const calendar = contributions.contributionCalendar || { totalContributions: 0, weeks: [] };
  if (!Array.isArray(calendar.weeks) || calendar.weeks.length === 0) {
    throw new Error('GitHub returned an empty contribution calendar. Check the token scopes (read:user) and try again.');
  }

  const data = {
    source: 'github',
    sample: false,
    fetchedAt: new Date().toISOString(),
    login: user.login,
    name: user.name || user.login,
    followers: Number(user.followers?.totalCount) || 0,
    stats: {
      commits: Number(contributions.totalCommitContributions) || 0,
      pullRequests: Number(contributions.totalPullRequestContributions) || 0,
      issues: Number(contributions.totalIssueContributions) || 0,
      stars,
      repos: Number(user.repositories?.totalCount) || repos.length,
    },
    languages,
    calendar: {
      totalContributions: Number(calendar.totalContributions) || 0,
      weeks: calendar.weeks.map((week) => ({
        contributionDays: (week.contributionDays || []).map((day) => ({
          date: day.date,
          contributionCount: Number(day.contributionCount) || 0,
        })),
      })),
    },
  };

  mkdirSync(join(here, 'data'), { recursive: true });
  const out = join(here, 'data', 'github.json');
  writeFileSync(out, JSON.stringify(data, null, 2));
  console.log(`[fetch] ${user.login}: ${data.stats.commits} commits, ${data.stats.pullRequests} PRs, ${data.stats.issues} issues, ${data.stats.stars} stars, ${data.stats.repos} repos, ${data.followers} followers`);
  console.log(`[fetch] ${data.calendar.totalContributions} contributions, ${languages.length} languages -> ${out}`);
}

main().catch((err) => {
  console.error(`[fetch] ${err.message}`);
  process.exit(1);
});
