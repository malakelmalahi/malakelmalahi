import { buildEmbeddedFontCss } from './font.mjs';
import { renderIconSvg } from './icons.mjs';
import { buildNameGrid } from './pixelFont.mjs';
import { escapeXml, formatShortDate, shortHash, waveDelayRules, wrapText } from './theme.mjs';

const CYCLE_SEC = 12;

function commonKeyframes() {
  return `
    @keyframes sqPop {
      0% { opacity: 0; transform: scale(0.25); }
      7% { opacity: 1; transform: scale(1.06); }
      10% { opacity: 1; transform: scale(1); }
      89% { opacity: 1; transform: scale(1); }
      95% { opacity: 0; transform: scale(0.25); }
      100% { opacity: 0; transform: scale(0.25); }
    }
    @keyframes fadeSlide {
      0% { opacity: 0; transform: translateY(6px); }
      8% { opacity: 1; transform: translateY(0); }
      89% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0; transform: translateY(-4px); }
      100% { opacity: 0; transform: translateY(6px); }
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scale(0.88) rotateY(88deg); }
      9% { opacity: 1; transform: scale(1) rotateY(0deg); }
      89% { opacity: 1; transform: scale(1) rotateY(0deg); }
      95% { opacity: 0; transform: scale(0.88) rotateY(-88deg); }
      100% { opacity: 0; transform: scale(0.88) rotateY(88deg); }
    }
    @keyframes blockDrop {
      0% { opacity: 0; transform: translateY(-24px) scale(0.85); }
      8% { opacity: 1; transform: translateY(2px) scale(1); }
      11% { opacity: 1; transform: translateY(0) scale(1); }
      89% { opacity: 1; transform: translateY(0) scale(1); }
      95% { opacity: 0; transform: translateY(10px) scale(0.85); }
      100% { opacity: 0; transform: translateY(-24px) scale(0.85); }
    }
    @media (prefers-reduced-motion: reduce) {
      .anim, .anim-fade, .anim-flip, .anim-drop, .anim-line, .anim-shine, .anim-streak {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
      .anim-dim-away {
        animation: none !important;
        opacity: 0 !important;
      }
    }
  `;
}

async function wrapCardSvg({ width, height, title, textUsed, extraCss = '', body }) {
  const fontCss = await buildEmbeddedFontCss(`${title} ${textUsed}`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', monospace; }
    .anim { transform-box: fill-box; transform-origin: center; animation: sqPop ${CYCLE_SEC}s cubic-bezier(0.22, 1, 0.36, 1) both infinite; }
    .anim-fade { transform-box: fill-box; transform-origin: left center; animation: fadeSlide ${CYCLE_SEC}s ease both infinite; }
    .anim-flip { transform-box: fill-box; transform-origin: center; animation: tileFlip ${CYCLE_SEC}s cubic-bezier(0.22, 1, 0.36, 1) both infinite; }
    .anim-drop { transform-box: fill-box; transform-origin: center; animation: blockDrop ${CYCLE_SEC}s cubic-bezier(0.22, 1, 0.36, 1) both infinite; }
    ${commonKeyframes()}
    ${extraCss}
  </style>
  ${body}
</svg>
`;
}

function cardFrame(width, height, theme) {
  return `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.card}" stroke="${theme.border}" stroke-width="1" />`;
}

function cardHeading(title, subtitle, theme, width, isSample = false) {
  const badge = isSample
    ? `<g transform="translate(${width - 122}, 22)">
         <rect width="90" height="22" rx="6" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1" />
         <text x="45" y="15" text-anchor="middle" font-size="10.5" fill="${theme.muted}">Sample data</text>
       </g>`
    : '';
  return `
    <rect x="32" y="28" width="9" height="9" rx="2" fill="${theme.accentBright}" />
    <text x="50" y="37" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(title)}</text>
    <text x="${50 + title.length * 9.2 + 14}" y="37" font-size="12.5" fill="${theme.muted}">${escapeXml(subtitle)}</text>
    ${badge}
  `;
}

/**
 * 1. Header Card (1280 x 420)
 */
export async function renderHeaderCard(config, portrait, theme) {
  const width = 1280;
  const height = 420;
  const grid = portrait[theme.mode];
  const shades = theme.portraitShades;
  const waveCount = 28;

  // 40x40 portrait on the left
  const pOriginX = 40;
  const pOriginY = 39;
  const pStep = 8.6;
  const pSize = 7.2;

  const portraitRects = [];
  for (let r = 0; r < 40; r += 1) {
    for (let c = 0; c < 40; c += 1) {
      const shadeIdx = grid[r * 40 + c];
      const wave = Math.min(waveCount - 1, Math.floor(((r + c) / 78) * waveCount));
      const x = (pOriginX + c * pStep).toFixed(1);
      const y = (pOriginY + r * pStep).toFixed(1);
      portraitRects.push(
        `<rect class="anim w${wave}" x="${x}" y="${y}" width="${pSize}" height="${pSize}" rx="1.8" fill="${shades[shadeIdx]}" />`
      );
    }
  }

  // Name contribution grid on the right
  const nameGrid = buildNameGrid(config.name);
  const availW = 780;
  const nStep = Math.min(25, Math.floor(availW / nameGrid.colCount));
  const nSize = Math.max(10, Math.round(nStep * 0.82));
  const nOriginX = 432;
  const nOriginY = 66;
  const gridW = nameGrid.colCount * nStep - (nStep - nSize);
  const gridH = nameGrid.rowCount * nStep - (nStep - nSize);

  const nameBgRects = [];
  const nameLetterRects = [];
  for (let r = 0; r < nameGrid.rowCount; r += 1) {
    for (let c = 0; c < nameGrid.colCount; c += 1) {
      const x = (nOriginX + c * nStep).toFixed(1);
      const y = (nOriginY + r * nStep).toFixed(1);
      const isLit = nameGrid.rows[r][c];

      // Deterministic pseudo-random contribution level for the initial scramble
      const hashSeed = (r * 31 + c * 17 + 7) % 11;
      const noiseLevel = hashSeed < 4 ? 0 : hashSeed < 8 ? 1 : 2;
      const cWave = Math.min(waveCount - 1, Math.floor((c / Math.max(1, nameGrid.colCount - 1)) * (waveCount - 1)));

      // Resting base square (always empty grid cell)
      nameBgRects.push(
        `<rect x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="3.5" fill="${theme.squares[0]}" />`
      );

      // Initial random contribution graph overlay that fades out as name spells
      if (noiseLevel > 0 && !isLit) {
        nameBgRects.push(
          `<rect class="anim-dim-away" x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="3.5" fill="${theme.squares[noiseLevel]}" />`
        );
      }

      if (isLit) {
        nameLetterRects.push(
          `<rect class="anim-name w${cWave}" x="${x}" y="${y}" width="${nSize}" height="${nSize}" rx="3.5" fill="${theme.accentBright}" />`
        );
      }
    }
  }

  const roleLines = wrapText(config.role, 54, 2);
  const roleY = nOriginY + gridH + 46;
  const locY = roleY + (roleLines.length > 1 ? 58 : 36);

  const extraCss = `
    ${waveDelayRules(waveCount, 1.15, 'w')}
    .anim-name {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLight ${CYCLE_SEC}s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    .anim-dim-away {
      animation: dimNoise ${CYCLE_SEC}s ease both infinite;
    }
    .anim-shine {
      opacity: 0;
      animation: sweepShine ${CYCLE_SEC}s ease-in-out infinite;
    }
    @keyframes dimNoise {
      0% { opacity: 0; }
      4% { opacity: 0.95; }
      14% { opacity: 0.95; }
      22% { opacity: 0; }
      100% { opacity: 0; }
    }
    @keyframes nameLight {
      0% { opacity: 0.18; transform: scale(0.8); }
      12% { opacity: 0.35; transform: scale(0.9); }
      20% { opacity: 1; transform: scale(1.06); }
      24% { opacity: 1; transform: scale(1); }
      89% { opacity: 1; transform: scale(1); }
      95% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes sweepShine {
      0%, 26% { transform: translateX(-220px); opacity: 0; }
      32% { opacity: 0.55; }
      48% { transform: translateX(${gridW + 180}px); opacity: 0; }
      100% { transform: translateX(${gridW + 180}px); opacity: 0; }
    }
  `;

  const body = `
    <defs>
      <clipPath id="name-clip">
        <rect x="${nOriginX}" y="${nOriginY}" width="${gridW}" height="${gridH}" rx="4" />
      </clipPath>
      <linearGradient id="shine-grad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.45" />
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
    </defs>
    ${cardFrame(width, height, theme)}
    ${portraitRects.join('')}
    ${nameBgRects.join('')}
    ${nameLetterRects.join('')}
    <g clip-path="url(#name-clip)">
      <rect class="anim-shine" x="${nOriginX - 160}" y="${nOriginY}" width="120" height="${gridH}" fill="url(#shine-grad)" />
    </g>
    ${roleLines
      .map(
        (line, idx) =>
          `<text class="anim-fade w4" x="${nOriginX}" y="${roleY + idx * 27}" font-size="19.5" font-weight="400" fill="${theme.text}">${escapeXml(line)}</text>`
      )
      .join('')}
    <g class="anim-fade w8">
      <rect x="${nOriginX}" y="${locY - 12}" width="11" height="11" rx="2.5" fill="${theme.accentBright}" />
      <text x="${nOriginX + 20}" y="${locY - 2}" font-size="15" fill="${theme.muted}">${escapeXml(config.location)}</text>
      <text x="1238" y="${locY - 2}" text-anchor="end" font-size="13.5" fill="${theme.muted}">@${escapeXml(config.username)}</text>
    </g>
  `;

  return wrapCardSvg({
    width,
    height,
    title: `${config.name} GitHub Header`,
    textUsed: `${config.role} ${config.location} @${config.username}`,
    extraCss,
    body
  });
}

/**
 * 2. About Card (1280 x dynamic)
 */
export async function renderAboutCard(config, theme) {
  const width = 1280;
  const commits = config.about || [];
  const rowH = 52;
  const startY = 98;
  const height = startY + commits.length * rowH + 26;
  const lineLen = Math.max(40, (commits.length - 1) * rowH);

  const extraCss = `
    ${waveDelayRules(Math.max(2, commits.length), 0.75, 'w')}
    .anim-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch ${CYCLE_SEC}s ease both infinite;
    }
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; opacity: 0; }
      3% { opacity: 1; }
      14% { stroke-dashoffset: 0; opacity: 1; }
      89% { stroke-dashoffset: 0; opacity: 1; }
      95% { stroke-dashoffset: 0; opacity: 0; }
      100% { stroke-dashoffset: ${lineLen}; opacity: 0; }
    }
  `;

  const rowsSvg = commits
    .map((item, idx) => {
      const y = startY + idx * rowH;
      const hash = shortHash(`${idx}:${item.message}:${item.date}`);
      const isHead = idx === 0;
      const maxMsgChars = isHead ? 70 : 84;
      const msg = wrapText(item.message, maxMsgChars, 1)[0] || item.message;

      return `
        <g class="anim-fade w${idx}">
          <rect x="43" y="${y - 10}" width="11" height="11" rx="2.5" fill="${isHead ? theme.accentBright : theme.squares[2]}" stroke="${theme.card}" stroke-width="2" />
          <text x="74" y="${y}" font-size="13.5" fill="${isHead ? theme.accentBright : theme.muted}">${hash}</text>
          ${isHead ? `<text x="154" y="${y}" font-size="14" font-weight="700" fill="${theme.accentBright}">${escapeXml('(HEAD -> main)')}</text>` : ''}
          <text x="${isHead ? 281 : 154}" y="${y}" font-size="14" fill="${theme.text}">${escapeXml(msg)}</text>
          <text x="1244" y="${y}" text-anchor="end" font-size="13" fill="${theme.muted}">${escapeXml(item.date)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('about', 'git log --graph', theme, width)}
    <line class="anim-line" x1="48.5" y1="${startY - 4}" x2="48.5" y2="${startY + lineLen - 4}" stroke="${theme.accent}" stroke-width="2" stroke-linecap="round" />
    ${rowsSvg}
  `;

  const textUsed = commits.map((c) => `${shortHash(c.message)} ${c.message} ${c.date}`).join(' ') + ' about git log --graph (HEAD -> main)';
  return wrapCardSvg({ width, height, title: 'About', textUsed, extraCss, body });
}

/**
 * 3. Stack Card (1280 x dynamic, 8 tiles per row)
 */
export async function renderStackCard(config, theme) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileW = 138;
  const tileH = 102;
  const gap = 15;
  const originX = Math.round((width - (cols * tileW + (cols - 1) * gap)) / 2);
  const originY = 72;
  const height = originY + rows * tileH + (rows - 1) * gap + 32;

  const extraCss = waveDelayRules(Math.max(2, tools.length), 0.95, 'w');

  const tilesSvg = tools
    .map((tool, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const x = originX + c * (tileW + gap);
      const y = originY + r * (tileH + gap);
      const iconSize = 34;
      const iconX = x + Math.round((tileW - iconSize) / 2);
      const iconY = y + 19;

      return `
        <g class="anim-flip w${idx}">
          <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1" />
          ${renderIconSvg(tool.slug, theme, iconX, iconY, iconSize)}
          <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="12" fill="${theme.text}">${escapeXml(tool.name)}</text>
        </g>
      `;
    })
    .join('');

  const subtitle = `ls ~/stack | wc -l  ${tools.length}`;
  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('stack', subtitle, theme, width)}
    ${tilesSvg}
  `;

  const textUsed = `stack ${subtitle} ` + tools.map((t) => t.name).join(' ');
  return wrapCardSvg({ width, height, title: 'Stack', textUsed, extraCss, body });
}

/**
 * 4. Stats Card (630 x 340, half width)
 */
export async function renderStatsCard(data, theme) {
  const width = 630;
  const height = 340;
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const maxBlocks = 10;
  const maxVal = Math.max(10, ...metrics.map((m) => m.value));
  const maxLog = Math.log10(maxVal + 1);

  const colW = 92;
  const colGap = 20;
  const startX = Math.round((width - (metrics.length * colW + (metrics.length - 1) * colGap)) / 2);
  const baseY = 272;
  const blockW = 54;
  const blockH = 14;
  const blockGap = 4;

  const waveCount = 24;
  const extraCss = waveDelayRules(waveCount, 0.9, 'w');

  const colsSvg = metrics
    .map((metric, mIdx) => {
      const cx = startX + mIdx * (colW + colGap) + colW / 2;
      const bx = cx - blockW / 2;
      const blocksCount =
        metric.value <= 0
          ? 0
          : Math.max(1, Math.min(maxBlocks, Math.round((Math.log10(metric.value + 1) / maxLog) * maxBlocks)));

      const blocks = [];
      // Empty baseline slot when 0 so column stays anchored
      if (blocksCount === 0) {
        blocks.push(
          `<rect class="anim w${mIdx * 2}" x="${bx}" y="${baseY - blockH}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-dasharray="3 2" />`
        );
      } else {
        for (let b = 0; b < blocksCount; b += 1) {
          const by = baseY - (b + 1) * blockH - b * blockGap;
          const levelIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, blocksCount - 1)) * 3.2));
          const wave = Math.min(waveCount - 1, mIdx * 3 + b);
          blocks.push(
            `<rect class="anim-drop w${wave}" x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="3" fill="${theme.squares[levelIdx]}" />`
          );
        }
      }

      const numY =
        blocksCount === 0
          ? baseY - blockH - 12
          : baseY - blocksCount * blockH - (blocksCount - 1) * blockGap - 12;
      const numWave = Math.min(waveCount - 1, mIdx * 3 + Math.max(1, blocksCount));

      return `
        ${blocks.join('')}
        <text class="anim-fade w${numWave}" x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${theme.text}">${metric.value}</text>
        <text x="${cx}" y="${baseY + 26}" text-anchor="middle" font-size="12" fill="${theme.muted}">${metric.label}</text>
      `;
    })
    .join('');

  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('stats', 'log-scale blocks', theme, width, Boolean(data.isSample))}
    ${colsSvg}
  `;

  const textUsed = 'stats log-scale blocks Sample data ' + metrics.map((m) => `${m.label}${m.value}`).join('');
  return wrapCardSvg({ width, height, title: 'GitHub Stats', textUsed, extraCss, body });
}

/**
 * Allocate 100 integer squares across top languages using largest remainder.
 */
function allocate100Squares(languages) {
  const top = languages.slice(0, 5);
  const otherPct = languages.slice(5).reduce((s, l) => s + l.percent, 0);
  const items = otherPct >= 0.5 ? [...top, { name: 'Other', percent: otherPct }] : [...top];
  const totalPct = items.reduce((s, l) => s + l.percent, 0) || 1;

  const raw = items.map((item) => {
    const exact = (item.percent / totalPct) * 100;
    return { name: item.name, floor: Math.floor(exact), rem: exact - Math.floor(exact), exact };
  });

  let remaining = 100 - raw.reduce((s, x) => s + x.floor, 0);
  const sortedByRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < sortedByRem.length && remaining > 0; i += 1) {
    sortedByRem[i].floor += 1;
    remaining -= 1;
  }

  return raw.filter((item) => item.floor > 0);
}

/**
 * 5. Languages Card (630 x 340, half width)
 */
export async function renderLanguagesCard(data, theme) {
  const width = 630;
  const height = 340;
  const allocated = allocate100Squares(data.languages || []);

  const cells = [];
  allocated.forEach((lang, langIdx) => {
    const color = theme.langPalette[langIdx % theme.langPalette.length];
    for (let k = 0; k < lang.floor; k += 1) {
      cells.push({ color, langIdx });
    }
  });
  while (cells.length < 100) {
    cells.push({ color: theme.squares[0], langIdx: 0 });
  }

  const originX = 34;
  const originY = 78;
  const step = 22;
  const sq = 18.5;
  const waveCount = 25;
  const extraCss = waveDelayRules(waveCount, 1.15, 'w');

  const gridRects = cells.slice(0, 100).map((cell, idx) => {
    const r = Math.floor(idx / 10);
    const c = idx % 10;
    const x = (originX + c * step).toFixed(1);
    const y = (originY + r * step).toFixed(1);
    const wave = Math.min(waveCount - 1, Math.floor((idx / 99) * (waveCount - 1)));
    return `<rect class="anim w${wave}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cell.color}" />`;
  });

  const legendX = 286;
  const legendStartY = 96;
  const legendSvg = allocated
    .map((lang, idx) => {
      const y = legendStartY + idx * 36;
      const color = theme.langPalette[idx % theme.langPalette.length];
      const wave = Math.min(waveCount - 1, idx * 3 + 2);
      return `
        <g class="anim-fade w${wave}">
          <rect x="${legendX}" y="${y - 11}" width="13" height="13" rx="3" fill="${color}" />
          <text x="${legendX + 22}" y="${y}" font-size="13.5" fill="${theme.text}">${escapeXml(lang.name)}</text>
          <text x="594" y="${y}" text-anchor="end" font-size="13.5" font-weight="700" fill="${theme.muted}">${lang.floor}%</text>
          <rect x="${legendX}" y="${y + 8}" width="308" height="3" rx="1.5" fill="${theme.squares[0]}" />
          <rect x="${legendX}" y="${y + 8}" width="${Math.max(4, Math.round((lang.floor / 100) * 308))}" height="3" rx="1.5" fill="${color}" />
        </g>
      `;
    })
    .join('');

  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('languages', '100 squares = 100%', theme, width, Boolean(data.isSample))}
    ${gridRects.join('')}
    ${legendSvg}
  `;

  const textUsed = 'languages 100 squares = 100% Sample data ' + allocated.map((l) => `${l.name} ${l.floor}%`).join('');
  return wrapCardSvg({ width, height, title: 'Languages', textUsed, extraCss, body });
}

/**
 * 6. Streak Card (1280 x 348, full width)
 */
export async function renderStreakCard(data, theme) {
  const width = 1280;
  const height = 348;
  const weeks = (data.weeks || []).slice(-53);
  const longestSet = new Set(data.streaks?.longest?.dates || []);
  const longestIndexMap = new Map((data.streaks?.longest?.dates || []).map((d, i) => [d, i]));

  const originX = 34;
  const originY = 74;
  const step = 23.1;
  const sq = 18.5;
  const waveCount = 30;
  const streakLen = Math.max(1, longestSet.size);

  const extraCss = `
    ${waveDelayRules(waveCount, 0.9, 'w')}
    ${waveDelayRules(Math.min(40, streakLen), 0.9, 's')}
    .anim-streak {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLight ${CYCLE_SEC}s cubic-bezier(0.22, 1, 0.36, 1) both infinite;
    }
    @keyframes streakLight {
      0%, 10% { opacity: 0; transform: scale(0.4); }
      16% { opacity: 1; transform: scale(1.22); }
      21% { opacity: 1; transform: scale(1); }
      89% { opacity: 1; transform: scale(1); }
      95% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
  `;

  const calRects = [];
  weeks.forEach((week, wIdx) => {
    const wave = Math.min(waveCount - 1, Math.floor((wIdx / Math.max(1, weeks.length - 1)) * (waveCount - 1)));
    week.forEach((day, dIdx) => {
      const x = (originX + wIdx * step).toFixed(1);
      const y = (originY + dIdx * step).toFixed(1);
      const baseColor = theme.squares[day.level ?? 0];
      calRects.push(`<rect class="anim w${wave}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${baseColor}" />`);

      if (longestSet.has(day.date)) {
        const sIdx = Math.min(39, Math.floor(((longestIndexMap.get(day.date) || 0) / streakLen) * 39));
        calRects.push(
          `<rect class="anim-streak s${sIdx}" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${theme.accentBright}" stroke="${theme.card}" stroke-width="1" />`
        );
      }
    });
  });

  const cur = data.streaks?.current || { count: 0, start: null, end: null };
  const lng = data.streaks?.longest || { count: 0, start: null, end: null };
  const summaryBoxes = [
    {
      label: 'Total Contributions',
      value: `${data.totalContributions ?? 0}`,
      sub: 'past 365 days',
      highlight: false
    },
    {
      label: 'Current Streak',
      value: `${cur.count} ${cur.count === 1 ? 'day' : 'days'}`,
      sub: cur.count > 0 ? `${formatShortDate(cur.start)} – ${formatShortDate(cur.end)}` : 'no active streak',
      highlight: false
    },
    {
      label: 'Longest Streak',
      value: `${lng.count} ${lng.count === 1 ? 'day' : 'days'}`,
      sub: lng.count > 0 ? `${formatShortDate(lng.start)} – ${formatShortDate(lng.end)}` : '—',
      highlight: true
    }
  ];

  const boxW = 392;
  const boxGap = 18;
  const boxY = 252;
  const boxesSvg = summaryBoxes
    .map((box, i) => {
      const bx = 34 + i * (boxW + boxGap);
      return `
        <g class="anim-fade w${i * 4}">
          <rect x="${bx}" y="${boxY}" width="${boxW}" height="72" rx="10" fill="${theme.tile}" stroke="${box.highlight ? theme.accent : theme.border}" stroke-width="${box.highlight ? 1.4 : 1}" />
          <text x="${bx + 20}" y="${boxY + 26}" font-size="11.5" fill="${theme.muted}">${box.label}</text>
          <text x="${bx + 20}" y="${boxY + 52}" font-size="20" font-weight="700" fill="${box.highlight ? theme.accentBright : theme.text}">${box.value}</text>
          <text x="${bx + boxW - 20}" y="${boxY + 52}" text-anchor="end" font-size="11.5" fill="${theme.muted}">${escapeXml(box.sub)}</text>
        </g>
      `;
    })
    .join('');

  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('streak', 'contribution graph · longest streak', theme, width, Boolean(data.isSample))}
    ${calRects.join('')}
    ${boxesSvg}
  `;

  const textUsed =
    'streak contribution graph · longest streak Sample data ' +
    summaryBoxes.map((b) => `${b.label} ${b.value} ${b.sub}`).join(' ');
  return wrapCardSvg({ width, height, title: 'Contribution Streak', textUsed, extraCss, body });
}

/**
 * 7a. Projects Heading Card (1280 x 72)
 */
export async function renderProjectsHeadingCard(config, theme) {
  const width = 1280;
  const height = 72;
  const count = (config.projects || []).length;
  const extraCss = waveDelayRules(8, 0.65, 'w');
  const miniSquares = Array.from({ length: 8 }, (_, i) => {
    const level = (i % 4) + 1;
    return `<rect class="anim w${i}" x="${1096 + i * 19}" y="29" width="14" height="14" rx="3" fill="${theme.squares[level]}" />`;
  }).join('');

  const subtitle = `pinned · ${count} repositories`;
  const body = `
    ${cardFrame(width, height, theme)}
    ${cardHeading('projects', subtitle, theme, width)}
    ${miniSquares}
  `;

  return wrapCardSvg({
    width,
    height,
    title: 'Projects',
    textUsed: `projects ${subtitle}`,
    extraCss,
    body
  });
}

/**
 * 7b. Individual Project Card (630 x 216, half width)
 */
export async function renderProjectCard(project, index, theme) {
  const width = 630;
  const height = 216;
  const extraCss = waveDelayRules(6, 0.55, 'w');

  const descLines = wrapText(project.description, 66, 2);
  const titleFontSize = project.name.length > 32 ? 14.5 : 17;
  const tags = (project.tags || []).slice(0, 3);

  let tagX = 596;
  const tagPills = [...tags]
    .reverse()
    .map((tag, idx) => {
      const pillW = Math.max(54, Math.round(tag.length * 7.8 + 20));
      tagX -= pillW;
      const svg = `
        <g class="anim-fade w${4 - idx}">
          <rect x="${tagX}" y="160" width="${pillW}" height="24" rx="6" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1" />
          <text x="${tagX + pillW / 2}" y="176" text-anchor="middle" font-size="11" fill="${theme.muted}">${escapeXml(tag)}</text>
        </g>
      `;
      tagX -= 8;
      return svg;
    })
    .join('');

  const cornerSquares = Array.from({ length: 4 }, (_, i) => {
    const x = 532 + i * 16;
    const shade = theme.squares[Math.min(4, ((index + i) % 4) + 1)];
    return `<rect class="anim w${i}" x="${x}" y="28" width="11" height="11" rx="2.5" fill="${shade}" />`;
  }).join('');

  const body = `
    ${cardFrame(width, height, theme)}
    <rect class="anim w0" x="32" y="29" width="10" height="10" rx="2.5" fill="${theme.accentBright}" />
    <text class="anim-fade w1" x="52" y="39" font-size="${titleFontSize}" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
    ${cornerSquares}
    ${descLines
      .map(
        (line, lIdx) =>
          `<text class="anim-fade w${lIdx + 2}" x="32" y="${84 + lIdx * 24}" font-size="13.5" fill="${theme.muted}">${escapeXml(line)}</text>`
      )
      .join('')}
    <g class="anim-fade w4">
      <rect x="32" y="166" width="11" height="11" rx="3" fill="${theme.accent}" />
      <text x="51" y="176" font-size="12.5" font-weight="700" fill="${theme.text}">${escapeXml(project.language)}</text>
    </g>
    ${tagPills}
  `;

  const textUsed = `${project.name} ${project.description} ${project.language} ${tags.join(' ')}`;
  return wrapCardSvg({
    width,
    height,
    title: `Project ${project.name}`,
    textUsed,
    extraCss,
    body
  });
}

/**
 * 8. Link Button Card (300 x 92, displayed at 23% width)
 */
export async function renderLinkCard(link, index, theme) {
  const width = 300;
  const height = 92;
  const extraCss = waveDelayRules(4, 0.45, 'w');

  const body = `
    ${cardFrame(width, height, theme)}
    <g class="anim-flip w${index % 4}">
      <rect x="20" y="20" width="52" height="52" rx="10" fill="${theme.tile}" stroke="${theme.border}" stroke-width="1" />
      ${renderIconSvg(link.icon, theme, 33, 33, 26, link.icon !== 'github')}
      <text x="88" y="42" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
      <text x="88" y="63" font-size="12" fill="${theme.muted}">${escapeXml(link.handle)}</text>
      <rect x="266" y="41" width="10" height="10" rx="2.5" fill="${theme.accentBright}" />
    </g>
  `;

  return wrapCardSvg({
    width,
    height,
    title: `${link.label} Link`,
    textUsed: `${link.label} ${link.handle}`,
    extraCss,
    body
  });
}

/**
 * 9. Footer Card (1280 x 114)
 */
export async function renderFooterCard(config, theme) {
  const width = 1280;
  const height = 114;
  const barCount = 28;
  const barStartX = 34;
  const barStep = 22;
  const barSq = 18;

  const extraCss = `
    ${waveDelayRules(barCount, 1.5, 'w')}
    .anim-done {
      transform-box: fill-box;
      transform-origin: left center;
      animation: doneReveal ${CYCLE_SEC}s ease both infinite;
    }
    @keyframes doneReveal {
      0%, 15% { opacity: 0; transform: translateX(-6px); }
      21%, 89% { opacity: 1; transform: translateX(0); }
      95%, 100% { opacity: 0; transform: translateX(-6px); }
    }
  `;

  const squares = Array.from({ length: barCount }, (_, i) => {
    const shadeIdx = Math.min(4, 1 + Math.floor((i / (barCount - 1)) * 3.4));
    const x = barStartX + i * barStep;
    return `
      <rect x="${x}" y="64" width="${barSq}" height="${barSq}" rx="3.5" fill="${theme.squares[0]}" />
      <rect class="anim w${i}" x="${x}" y="64" width="${barSq}" height="${barSq}" rx="3.5" fill="${theme.squares[shadeIdx]}" />
    `;
  }).join('');

  const body = `
    ${cardFrame(width, height, theme)}
    <rect x="34" y="29" width="9" height="9" rx="2" fill="${theme.accentBright}" />
    <text class="anim-fade w0" x="52" y="38" font-size="14" fill="${theme.text}">$ git push origin main</text>
    <text x="1244" y="38" text-anchor="end" font-size="12.5" fill="${theme.muted}">github.com/${escapeXml(config.username)}</text>
    ${squares}
    <g class="anim-done">
      <rect x="668" y="68" width="10" height="10" rx="2.5" fill="${theme.accentBright}" />
      <text x="686" y="78" font-size="14" font-weight="700" fill="${theme.accentBright}">Everything up-to-date</text>
    </g>
  `;

  const textUsed = `$ git push origin main Everything up-to-date github.com/${config.username}`;
  return wrapCardSvg({ width, height, title: 'Git Push Footer', textUsed, extraCss, body });
}
