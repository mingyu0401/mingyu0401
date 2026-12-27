'use strict';

const fs = require('node:fs');
const path = require('node:path');

const outDir = process.argv[2] || 'dist';
fs.mkdirSync(outDir, { recursive: true });

const font = fs.readFileSync(path.join(__dirname, '..', 'assets', 'banner-font-700.woff')).toString('base64');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>明雨 Mingyu</title>
<style>
  @font-face { font-family: Banner; font-weight: 700; src: url(data:font/woff;base64,${font}) format("woff"); }
  * { box-sizing: border-box; }
  body {
    width: 880px;
    height: 192px;
    margin: 0;
    display: grid;
    grid-template-columns: 1fr 326px;
    align-items: center;
    gap: 36px;
    padding: 0 36px;
    overflow: hidden;
    position: relative;
    isolation: isolate;
    border: 1px solid #48416b;
    border-radius: 18px;
    background: linear-gradient(110deg, #101421 8%, #1c1a37 59%, #122328);
    color: #f7f3ff;
    font: 700 14px system-ui, sans-serif;
  }
  body::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background:
      radial-gradient(ellipse at 74% 90%, #604aa9aa, transparent 56%),
      radial-gradient(ellipse at 99% 0%, #32897488, transparent 46%);
    animation: glow 8s ease-in-out infinite;
  }
  @keyframes glow { 0%, 100% { opacity: .54; } 50% { opacity: .95; } }
  .identity, .projects { min-width: 0; }
  .handle { color: #a8f5df; font: 700 13px ui-monospace, Consolas, monospace; letter-spacing: .09em; }
  h1 { margin: 8px 0 5px; font: 700 54px/1.08 Banner, system-ui, sans-serif; }
  .tagline { margin: 0; color: #d3cde9; font-size: 15px; font-weight: 500; }
  .projects {
    display: grid;
    gap: 8px;
    padding-left: 26px;
    border-left: 1px solid #b2a5ef50;
  }
  .project {
    display: grid;
    grid-template-columns: 34px 1fr;
    align-items: center;
    gap: 12px;
    padding: 8px 12px;
    border: 1px solid #977ff08c;
    border-radius: 11px;
    background: #17162bc9;
    color: #e1d4ff;
  }
  .project.live { border-color: #6addc48c; background: #14262bc9; color: #a8f5df; }
  .project strong { display: block; color: #f7f3ff; font-size: 15px; line-height: 1.1; }
  .project small { display: block; margin-top: 3px; font: 500 11px ui-monospace, Consolas, monospace; }
  .icon { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; background: #a88bff28; }
  .live .icon { background: #6deac52b; }
  .grid { display: grid; grid-template-columns: repeat(2, 5px); gap: 3px; }
  .grid i { height: 5px; border-radius: 1px; background: currentColor; }
  .play { width: 0; height: 0; margin-left: 2px; border: 6px solid transparent; border-left: 9px solid currentColor; border-right: 0; }
</style>
</head>
<body>
  <div class="identity">
    <div class="handle">@mingyu0401</div>
    <h1>明雨 Mingyu</h1>
    <p class="tagline">Android Developer · Keep building, keep playing.</p>
  </div>
  <div class="projects">
    <div class="project">
      <span class="icon"><span class="grid"><i></i><i></i><i></i><i></i></span></span>
      <span><strong>EMOO</strong><small>Android · Photo tools</small></span>
    </div>
    <div class="project live">
      <span class="icon"><span class="play"></span></span>
      <span><strong>LiveXP</strong><small>Xposed · Live Photos</small></span>
    </div>
  </div>
</body>
</html>`;

const output = path.join(outDir, 'banner.html');
fs.writeFileSync(output, html);
console.log('Banner HTML written to:', output);
