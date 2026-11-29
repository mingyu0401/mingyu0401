#!/usr/bin/env node
'use strict';

/**
 * Builds the rounded profile badges (assets/badge-*.svg).
 *
 * Values are refreshed from the GitHub API when a token is available
 * (GITHUB_TOKEN / GH_TOKEN); otherwise the last committed values in
 * assets/badges.json are re-rendered unchanged.
 */

const fs = require('fs');
const path = require('path');

const OWNER = 'mingyu0401';
const ASSETS = path.join(__dirname, '..', 'assets');
const STATE_FILE = path.join(ASSETS, 'badges.json');

const H = 28; // pill height
const PAD = 9; // inner padding on each side of a segment
const FS = 9.5; // font size
const TRACK = 0.8; // letter-spacing
const ICON_GAP = 14; // space reserved for an inline icon
const LABEL_BG = '#555555';
const TEXT = '#ffffff';
const FONT = "Verdana,'DejaVu Sans',Geneva,sans-serif";

// Verdana Bold advance widths in em (measured from verdanab.ttf).
const ADV = {
  A: 0.776, B: 0.762, C: 0.724, D: 0.83, E: 0.683, F: 0.65, G: 0.811,
  H: 0.837, I: 0.546, J: 0.555, K: 0.771, L: 0.637, M: 0.948, N: 0.847,
  O: 0.85, P: 0.733, Q: 0.85, R: 0.782, S: 0.71, T: 0.682, U: 0.812,
  V: 0.764, W: 1.128, X: 0.764, Y: 0.737, Z: 0.692,
  0: 0.711, 1: 0.711, 2: 0.711, 3: 0.711, 4: 0.711,
  5: 0.711, 6: 0.711, 7: 0.711, 8: 0.711, 9: 0.711,
  '.': 0.361, '%': 1.272, '-': 0.48, '/': 0.689, ' ': 0.342,
};
const FALLBACK_ADV = 0.75;

const FALLBACK_STATE = {
  release: 'v1.71',
  totalStars: 17,
  followers: 1,
  language: 'Kotlin',
  languageShare: '94.1%',
  website: 'www.mingyu0401.com',
};

const BADGES = [
  { file: 'badge-website.svg', label: 'Website', color: '#6E82FF', text: (s) => s.website, icon: true },
  { file: 'badge-stars.svg', label: 'Total Stars', color: '#F9A86C', text: (s) => String(s.totalStars) },
  { file: 'badge-release.svg', label: 'LiveXP Release', color: '#FF7FA5', text: (s) => s.release },
  { file: 'badge-followers.svg', label: 'Followers', color: '#6E82FF', text: (s) => String(s.followers) },
  { file: 'badge-language.svg', label: (s) => s.language, color: '#3DDC84', text: (s) => s.languageShare },
];

function textWidth(s) {
  let w = 0;
  for (const ch of s) w += (ADV[ch] === undefined ? FALLBACK_ADV : ADV[ch]) * FS;
  return w + TRACK * Math.max(0, s.length - 1);
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function globe(cx) {
  const cy = H / 2;
  return (
    '<g stroke="' + TEXT + '" stroke-width="1.15" fill="none">' +
    '<circle cx="' + cx + '" cy="' + cy + '" r="5"/>' +
    '<ellipse cx="' + cx + '" cy="' + cy + '" rx="2.8" ry="5"/>' +
    '<path d="M' + (cx - 5) + ' ' + cy + 'h10"/>' +
    '</g>'
  );
}

function render(label, value, color, withIcon) {
  const L = label.toUpperCase();
  const V = value.toUpperCase();
  const labelW = Math.ceil(textWidth(L)) + PAD * 2;
  const iconW = withIcon ? ICON_GAP : 0;
  const valueW = Math.ceil(textWidth(V)) + PAD * 2 + iconW;
  const W = labelW + valueW;

  const baseY = (H / 2 + FS * 0.36).toFixed(1);
  const labelX = (labelW / 2).toFixed(1);
  const valueX = (labelW + iconW + (valueW - iconW) / 2).toFixed(1);

  const parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(L + ': ' + V) + '">',
    '  <title>' + esc(L + ': ' + V) + '</title>',
    '  <defs><clipPath id="pill"><rect width="' + W + '" height="' + H + '" rx="' + H / 2 + '"/></clipPath></defs>',
    '  <g clip-path="url(#pill)">',
    '    <rect width="' + W + '" height="' + H + '" fill="' + LABEL_BG + '"/>',
    '    <rect x="' + labelW + '" width="' + (W - labelW) + '" height="' + H + '" fill="' + color + '"/>',
    '  </g>',
  ];
  if (withIcon) parts.push('  ' + globe(labelW + PAD + 4.6));
  parts.push(
    '  <g font-family="' + FONT + '" font-size="' + FS + '" font-weight="700" letter-spacing="' + TRACK + '" fill="' + TEXT + '" text-anchor="middle">',
    '    <text x="' + labelX + '" y="' + baseY + '">' + esc(L) + '</text>',
    '    <text x="' + valueX + '" y="' + baseY + '">' + esc(V) + '</text>',
    '  </g>',
    '</svg>',
    ''
  );
  return parts.join('\n');
}

async function api(pathname) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers = { 'User-Agent': 'profile-badges', Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch('https://api.github.com' + pathname, { headers });
  if (!res.ok) throw new Error(pathname + ' -> HTTP ' + res.status);
  return res.json();
}

async function refresh(state) {
  const next = Object.assign({}, state);

  try {
    const rel = await api('/repos/' + OWNER + '/LiveXP/releases/latest');
    if (rel && rel.tag_name) next.release = rel.tag_name;
  } catch (e) {
    console.warn('! release:', e.message);
  }

  try {
    const user = await api('/users/' + OWNER);
    if (typeof user.followers === 'number') next.followers = user.followers;
  } catch (e) {
    console.warn('! followers:', e.message);
  }

  try {
    let repos = [];
    for (let page = 1; ; page++) {
      const batch = await api('/users/' + OWNER + '/repos?per_page=100&page=' + page);
      repos = repos.concat(batch);
      if (batch.length < 100) break;
    }
    next.totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  } catch (e) {
    console.warn('! stars:', e.message);
  }

  try {
    const langs = await api('/repos/' + OWNER + '/EMOO/languages');
    const entries = Object.entries(langs);
    const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    if (total > 0) {
      entries.sort((a, b) => b[1] - a[1]);
      next.language = entries[0][0];
      next.languageShare = ((entries[0][1] / total) * 100).toFixed(1) + '%';
    }
  } catch (e) {
    console.warn('! language:', e.message);
  }

  return next;
}

(async () => {
  fs.mkdirSync(ASSETS, { recursive: true });

  let state = FALLBACK_STATE;
  if (fs.existsSync(STATE_FILE)) {
    try {
      state = Object.assign({}, FALLBACK_STATE, JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')));
    } catch (e) {
      console.warn('! badges.json unreadable, falling back:', e.message);
    }
  }

  state = await refresh(state);
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n');

  for (const badge of BADGES) {
    const label = typeof badge.label === 'function' ? badge.label(state) : badge.label;
    const svg = render(label, badge.text(state), badge.color, !!badge.icon);
    fs.writeFileSync(path.join(ASSETS, badge.file), svg);
    console.log('badge:', badge.file, label + ': ' + badge.text(state));
  }
})();
