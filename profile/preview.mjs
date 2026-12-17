import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'profile', 'config.json');
const PREVIEW_PATH = path.join(ROOT_DIR, 'profile', 'preview.html');

function renderColumnHtml(mode, config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
  const border = mode === 'dark' ? '#30363d' : '#d0d7de';
  const text = mode === 'dark' ? '#e6edf3' : '#1f2328';
  const label = mode === 'dark' ? 'GitHub Dark Mode' : 'GitHub Light Mode';

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects
      .slice(i, i + 2)
      .map(
        (p, offset) =>
          `<a href="${p.url}" target="_blank" rel="noreferrer" style="width:49%;display:inline-block"><img src="./cards/project-${i + offset + 1}-${mode}.svg" alt="${p.name}" style="width:100%;display:block"/></a>`
      )
      .join('');
    projectRows.push(`<div class="row-pair">${pair}</div>`);
  }

  const linkRow = links
    .map(
      (l, idx) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer" style="width:23.5%;display:inline-block"><img src="./cards/link-${idx + 1}-${mode}.svg" alt="${l.label}" style="width:100%;display:block"/></a>`
    )
    .join('');

  return `
    <section class="readme-panel" style="background:${bg};border:1px solid ${border};color:${text}">
      <div class="panel-header" style="border-bottom:1px solid ${border}">${config.username} / README.md — <strong>${label}</strong></div>
      <div class="panel-body">
        <img src="./cards/header-${mode}.svg" alt="Header" class="full" />
        <img src="./cards/about-${mode}.svg" alt="About" class="full" />
        <img src="./cards/stack-${mode}.svg" alt="Stack" class="full" />
        <div class="row-pair">
          <img src="./cards/stats-${mode}.svg" alt="Stats" style="width:49%" />
          <img src="./cards/languages-${mode}.svg" alt="Languages" style="width:49%" />
        </div>
        <img src="./cards/streak-${mode}.svg" alt="Streak" class="full" />
        <img src="./cards/projects-heading-${mode}.svg" alt="Projects" class="full" />
        ${projectRows.join('\n')}
        <div class="row-links">${linkRow}</div>
        <img src="./cards/footer-${mode}.svg" alt="Footer" class="full" />
      </div>
    </section>
  `;
}

async function generateHtml() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${config.username} — GitHub README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #161b22;
      color: #e6edf3;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .btn-group { display: flex; gap: 8px; }
    button {
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      cursor: pointer;
      font-size: 13px;
    }
    button.active { background: #e1141a; border-color: #e1141a; }
    .grid {
      max-width: 1840px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(840px, 1fr));
      gap: 24px;
      align-items: start;
    }
    .grid.single { max-width: 920px; grid-template-columns: 1fr; }
    .readme-panel {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      border-radius: 8px;
      overflow: hidden;
    }
    .panel-header {
      padding: 10px 16px;
      font-size: 13px;
    }
    .panel-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .full { width: 100%; display: block; }
    .row-pair {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 2%;
    }
    .row-links {
      display: flex;
      justify-content: space-between;
      gap: 2%;
    }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>GitHub Profile README Preview</strong> — 896px GitHub README width</div>
    <div class="btn-group">
      <button id="btn-both" class="active" onclick="setView('both')">Both</button>
      <button id="btn-dark" onclick="setView('dark')">Dark only</button>
      <button id="btn-light" onclick="setView('light')">Light only</button>
    </div>
  </div>
  <div id="grid" class="grid">
    <div id="col-dark">${renderColumnHtml('dark', config)}</div>
    <div id="col-light">${renderColumnHtml('light', config)}</div>
  </div>
  <script>
    function setView(mode) {
      const grid = document.getElementById('grid');
      const dark = document.getElementById('col-dark');
      const light = document.getElementById('col-light');
      document.querySelectorAll('button').forEach(b => b.classList.remove('active'));
      document.getElementById('btn-' + mode).classList.add('active');
      if (mode === 'both') {
        grid.classList.remove('single');
        dark.classList.remove('hidden');
        light.classList.remove('hidden');
      } else if (mode === 'dark') {
        grid.classList.add('single');
        dark.classList.remove('hidden');
        light.classList.add('hidden');
      } else {
        grid.classList.add('single');
        light.classList.remove('hidden');
        dark.classList.add('hidden');
      }
    }
  </script>
</body>
</html>`;
  await fs.writeFile(PREVIEW_PATH, html, 'utf8');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png'
};

async function main() {
  await generateHtml();
  if (process.argv.includes('--once')) {
    console.log('Generated profile/preview.html');
    return;
  }

  const port = Number(process.env.PORT || 4173);
  const server = http.createServer(async (req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/favicon.ico') {
      res.writeHead(204).end();
      return;
    }
    const relPath = reqPath === '/' ? 'profile/preview.html' : `profile/${reqPath.replace(/^\/+/, '')}`;
    const absPath = path.resolve(ROOT_DIR, relPath);
    if (!absPath.startsWith(path.join(ROOT_DIR, 'profile'))) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    try {
      const content = await fs.readFile(absPath);
      const ext = path.extname(absPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(content);
    } catch {
      res.writeHead(404).end('Not Found');
    }
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Preview server running at http://127.0.0.1:${port}/`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
