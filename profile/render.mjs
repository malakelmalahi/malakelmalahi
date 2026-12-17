import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from './lib/cards.mjs';
import { buildPortraitMatrix } from './lib/portrait.mjs';
import { buildSampleData } from './lib/sampleData.mjs';
import { escapeXml, THEMES } from './lib/theme.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT_DIR, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT_DIR, 'profile', 'cards');
const README_PATH = path.join(ROOT_DIR, 'README.md');

function pictureTag(cardBase, alt, widthAttr) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${cardBase}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="./profile/cards/${cardBase}-light.svg" />`,
    `  <img src="./profile/cards/${cardBase}-dark.svg" alt="${escapeXml(alt)}" width="${widthAttr}" />`,
    `</picture>`
  ].join('\n');
}

function linkedPictureTag(url, cardBase, alt, widthAttr) {
  return [
    `<a href="${escapeXml(url)}">`,
    pictureTag(cardBase, alt, widthAttr),
    `</a>`
  ].join('\n');
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2);
    const items = pair
      .map((proj, offset) => {
        const idx = i + offset + 1;
        return linkedPictureTag(proj.url, `project-${idx}`, `${proj.name}: ${proj.description}`, '49%');
      })
      .join('\n');
    projectRows.push(`<p align="center">\n${items}\n</p>`);
  }

  const linkRow = links
    .map((link, idx) =>
      linkedPictureTag(link.url, `link-${idx + 1}`, `${link.label} (${link.handle})`, '23%')
    )
    .join('\n');

  return [
    `<p align="center">`,
    pictureTag('header', `${config.name} — ${config.role}`, '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('about', `About ${config.name} as a git log`, '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('stack', `${config.name} tech stack`, '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('stats', `${config.username} GitHub stats`, '49%'),
    pictureTag('languages', `${config.username} top languages`, '49%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('streak', `${config.username} GitHub contribution streak`, '100%'),
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('projects-heading', `Pinned repositories`, '100%'),
    `</p>`,
    ``,
    ...projectRows,
    ``,
    `<p align="center">`,
    linkRow,
    `</p>`,
    ``,
    `<p align="center">`,
    pictureTag('footer', `git push origin main — Everything up-to-date`, '100%'),
    `</p>`,
    ``
  ].join('\n');
}

async function loadData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return buildSampleData(username);
  }
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const data = await loadData(config.username);
  const avatarPath = path.resolve(ROOT_DIR, config.avatar || 'profile/avatar.jpg');
  const portrait = await buildPortraitMatrix(avatarPath);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const mode of ['light', 'dark']) {
    const theme = THEMES[mode];
    jobs.push(['header', renderHeaderCard(config, portrait, theme)]);
    jobs.push(['about', renderAboutCard(config, theme)]);
    jobs.push(['stack', renderStackCard(config, theme)]);
    jobs.push(['stats', renderStatsCard(data, theme)]);
    jobs.push(['languages', renderLanguagesCard(data, theme)]);
    jobs.push(['streak', renderStreakCard(data, theme)]);
    jobs.push(['projects-heading', renderProjectsHeadingCard(config, theme)]);

    (config.projects || []).slice(0, 4).forEach((proj, idx) => {
      jobs.push([`project-${idx + 1}`, renderProjectCard(proj, idx, theme)]);
    });

    (config.links || []).slice(0, 4).forEach((link, idx) => {
      jobs.push([`link-${idx + 1}`, renderLinkCard(link, idx, theme)]);
    });

    jobs.push(['footer', renderFooterCard(config, theme)]);
  }

  const rendered = await Promise.all(
    jobs.map(async ([base, promise]) => {
      const svg = await promise;
      return { base, svg };
    })
  );

  // Determine mode suffix by order (first half light, second half dark)
  const half = rendered.length / 2;
  await Promise.all(
    rendered.map((item, idx) => {
      const mode = idx < half ? 'light' : 'dark';
      const outPath = path.join(CARDS_DIR, `${item.base}-${mode}.svg`);
      return fs.writeFile(outPath, item.svg, 'utf8');
    })
  );

  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  console.log(
    `Rendered ${rendered.length} SVGs (${data.isSample ? 'sample data' : 'live GitHub data'}) -> profile/cards/ & README.md`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
