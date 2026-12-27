'use strict';

const fs = require('node:fs');
const path = require('node:path');

const owner = process.argv[2] || 'mingyu0401';
const now = new Date();
const year = now.getUTCFullYear();
const since = year + '-01-01';
const lastYear = new Date(now);
lastYear.setUTCFullYear(year - 1);
const assets = path.join(__dirname, '..', 'assets');
const colors = ['#9b87ff', '#63e6c1', '#ff9dc5', '#ffb576', '#76baff', '#d8df78'];

function escapeXml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function github(resource, query = {}) {
  const url = new URL('https://api.github.com' + resource);
  url.search = new URLSearchParams(query);
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(resource + ': HTTP ' + response.status);
  const data = await response.json();
  if (data.incomplete_results) throw new Error(resource + ': incomplete results');
  return data;
}

async function publicRepos() {
  const repositories = [];
  for (let page = 1; ; page++) {
    const batch = await github('/users/' + owner + '/repos', { type: 'owner', per_page: 100, page });
    repositories.push(...batch);
    if (batch.length < 100) return repositories;
  }
}

async function searchCommits() {
  const resource = '/search/commits';
  const q = 'author:' + owner + ' author-date:>=' + since;
  const first = await github(resource, { q, per_page: 100 });
  const limit = Math.min(1000, first.total_count);
  const commits = [...first.items];
  for (let page = 2; commits.length < limit && page <= 10; page++) {
    const result = await github(resource, { q, per_page: 100, page });
    commits.push(...result.items);
  }
  const repositories = new Set(commits.map((commit) => commit.repository.full_name));
  const count = repositories.size.toLocaleString('en-US');
  return {
    count: first.total_count,
    repositories: commits.length < first.total_count ? count + '+' : count,
  };
}

async function topLanguages(repositories) {
  const totals = new Map();
  const original = repositories.filter((repo) => !repo.fork && repo.language);
  for (let index = 0; index < original.length; index += 5) {
    const results = await Promise.all(original.slice(index, index + 5).map((repo) =>
      github('/repos/' + repo.full_name + '/languages')
    ));
    for (const result of results) {
      for (const [language, bytes] of Object.entries(result)) {
        totals.set(language, (totals.get(language) || 0) + bytes);
      }
    }
  }
  const ranked = [...totals].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const bytesShown = ranked.reduce((sum, [, bytes]) => sum + bytes, 0);
  return ranked.map(([language, bytes]) => ({ language, share: bytes / bytesShown }));
}

function card(title, description, accent, content, annotation = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="204" viewBox="0 0 360 204" role="img">
  <title>${escapeXml(title)}</title>
  <desc>${escapeXml(description)}</desc>
  <rect x=".5" y=".5" width="359" height="203" rx="15" fill="#101522" stroke="#434863"/>
  <g font-family="Verdana, sans-serif">
    <circle cx="25" cy="25" r="3" fill="${accent}"/>
    <text x="37" y="30" font-size="15" font-weight="700" fill="#f3f0ff">${escapeXml(title)}</text>${annotation ? '\n    ' + annotation : ''}
    <path d="M22 44h316" stroke="#434863"/>
    ${content}
  </g>
</svg>
`;
}

function estimateRank({ commits, pulls, issues, reviewed, stars, followers }) {
  // Weighting and grade cutoffs follow the GitHub Readme Stats rank model.
  // REST search measures PRs reviewed rather than individual review events.
  const activity = 2 * 2 ** (-commits / 250) + 3 * 2 ** (-pulls / 50)
    + 2 ** (-issues / 25) + 2 ** (-reviewed / 2);
  const popularity = 4 / (1 + stars / 50) + 1 / (1 + followers / 10);
  const percentile = 100 * (activity + popularity) / 12;
  const thresholds = [1, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, Infinity];
  const grades = ['S', 'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'];
  return grades[thresholds.findIndex((threshold) => percentile <= threshold)];
}

function statsCard(repositories, commits, pulls, issues, reviewed, user) {
  const format = (value) => value.toLocaleString('en-US');
  const stars = repositories.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const rank = estimateRank({
    commits: commits.count, pulls: pulls.total_count, issues: issues.total_count,
    reviewed: reviewed.total_count, stars, followers: user.followers,
  });
  const rows = [
    ['Stars earned', format(stars)],
    ['Commits (' + year + ')', format(commits.count)],
    ['Pull requests', format(pulls.total_count)],
    ['Issues opened', format(issues.total_count)],
    ['Repos with commits (' + year + ')', commits.repositories],
  ];
  const content = rows.map(([label, value], index) => {
    const y = 70 + index * 26;
    return `<text x="23" y="${y}" fill="#cdc9e4" font-size="12">${label}</text>
    <text x="337" y="${y}" text-anchor="end" fill="#f3f0ff" font-size="13" font-weight="700">${value}</text>`;
  }).join('\n    ');
  const description = [...rows, ['Estimated rank', rank]].map(([label, value]) => label + ': ' + value).join(', ');
  const annotation = `<text x="337" y="29" text-anchor="end" fill="#d9cdff" font-size="11">Estimated rank · ${rank}</text>`;
  return card('GitHub overview', description, colors[0], content, annotation);
}

function languageCard(languages) {
  let x = 22;
  const segments = languages.map(({ share }, index) => {
    const width = share * 316;
    const segment = `<rect x="${x.toFixed(2)}" y="59" width="${width.toFixed(2)}" height="10" fill="${colors[index]}"/>`;
    x += width;
    return segment;
  }).join('\n      ');
  const legend = languages.map(({ language, share }, index) => {
    const column = index % 2;
    const y = 94 + Math.floor(index / 2) * 28;
    const percent = (share * 100).toFixed(1) + '%';
    return `<circle cx="${25 + column * 163}" cy="${y - 4}" r="3.5" fill="${colors[index]}"/>
    <text x="${36 + column * 163}" y="${y}" fill="#e5e1f7" font-size="11.5">${escapeXml(language)}</text>
    <text x="${171 + column * 163}" y="${y}" text-anchor="end" fill="#cdc9e4" font-size="11">${percent}</text>`;
  }).join('\n    ');
  const content = `<defs><clipPath id="language-bar"><rect x="22" y="59" width="316" height="10" rx="5"/></clipPath></defs>
    <g clip-path="url(#language-bar)">
      ${segments}
    </g>
    ${legend}
    <text x="22" y="182" fill="#a9a5c0" font-size="10">Public, non-fork repositories · share of top six</text>`;
  const description = languages.map(({ language, share }) => language + ': ' + (share * 100).toFixed(1) + '%').join(', ');
  return card('Top languages', description, colors[1], content);
}

async function main() {
  const [repos, commits, pulls, issues, reviewed, user] = await Promise.all([
    publicRepos(),
    searchCommits(),
    github('/search/issues', { q: 'author:' + owner + ' type:pr', per_page: 1 }),
    github('/search/issues', { q: 'author:' + owner + ' type:issue', per_page: 1 }),
    github('/search/issues', { q: 'reviewed-by:' + owner + ' updated:>=' + lastYear.toISOString().slice(0, 10) + ' type:pr', per_page: 1 }),
    github('/users/' + owner),
  ]);
  const languages = await topLanguages(repos);
  fs.writeFileSync(path.join(assets, 'profile-stats.svg'), statsCard(repos, commits, pulls, issues, reviewed, user));
  fs.writeFileSync(path.join(assets, 'profile-languages.svg'), languageCard(languages));
  console.log('Refreshed both public GitHub statistics cards.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
