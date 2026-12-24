import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { PALETTES, escXml } from "./lib/palette.mjs";
import { buildEmbeddedFontCss } from "./lib/font.mjs";
import { getIconMarkup } from "./lib/icons.mjs";
import { renderTextPixels } from "./lib/pixel-font.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const cardsDir = resolve(__dirname, "cards");

const CYCLE = 12; // seconds (10-14s loop)

function baseSvgStyle(fontCss, palette, extraCss = "") {
  return `<style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', monospace; }
    .txt { fill: ${palette.text}; }
    .sec { fill: ${palette.secondary}; }
    .acc { fill: ${palette.accent}; }
    @keyframes popSq {
      0%, 76% { opacity: 1; transform: scale(1); }
      82%, 88% { opacity: 0.08; transform: scale(0.72); }
      95%, 100% { opacity: 1; transform: scale(1); }
    }
    @keyframes fadeItem {
      0%, 76% { opacity: 1; transform: translateY(0); }
      82%, 88% { opacity: 0.1; transform: translateY(4px); }
      95%, 100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes flipTile {
      0%, 76% { opacity: 1; transform: scaleY(1); }
      82%, 88% { opacity: 0.12; transform: scaleY(0.15); }
      95%, 100% { opacity: 1; transform: scaleY(1); }
    }
    @keyframes dropBlock {
      0%, 76% { opacity: 1; transform: translateY(0); }
      82%, 88% { opacity: 0.06; transform: translateY(-16px); }
      95%, 100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes drawLine {
      0%, 76% { stroke-dashoffset: 0; }
      82%, 88% { stroke-dashoffset: 300; }
      96%, 100% { stroke-dashoffset: 0; }
    }
    @keyframes sweepGlow {
      0%, 76% { opacity: 0; transform: translateX(-220px); }
      88% { opacity: 0; transform: translateX(-220px); }
      94% { opacity: 0.55; transform: translateX(360px); }
      100% { opacity: 0; transform: translateX(680px); }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
      }
    }
    ${extraCss}
  </style>`;
}

function cardShell(width, height, palette, fontCss, title, body, extraCss = "", isSample = false) {
  const sampleBadge = isSample
    ? `<g transform="translate(${width - 118}, 16)">
        <rect width="102" height="22" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
        <text x="51" y="15" text-anchor="middle" font-size="10" font-weight="700" class="sec">Sample data</text>
      </g>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(title)}">
  ${baseSvgStyle(fontCss, palette, extraCss)}
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${palette.bg}" stroke="${palette.border}" stroke-width="2"/>
  ${body}
  ${sampleBadge}
</svg>`;
}

async function loadAvatarGrid(avatarPath) {
  const absPath = resolve(rootDir, avatarPath);
  const { data } = await sharp(absPath)
    .resize(40, 40, { fit: "cover", position: "attention" })
    .grayscale()
    .normalize()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Return 40x40 array of shade indices: -1 for empty background, 0..6 for 7 shades
  const grid = [];
  for (let r = 0; r < 40; r++) {
    const row = [];
    for (let c = 0; c < 40; c++) {
      const lum = data[r * 40 + c]; // 0 = black, 255 = white
      if (lum > 225) {
        row.push(-1);
      } else {
        // Map 0..225 to 6..0 (darker = higher index in light mode)
        const shade = Math.min(6, Math.max(0, Math.floor(((225 - lum) / 225) * 7)));
        row.push(shade);
      }
    }
    grid.push(row);
  }
  return grid;
}

function buildSampleGithubData() {
  // Deterministic 52-week sample contribution calendar
  const weeks = [];
  const today = new Date("2026-12-24T00:00:00Z");
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let total = 0;
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      const dateStr = cur.toISOString().slice(0, 10);
      const seed = (w * 7 + d) * 37 + 11;
      let count = (seed % 11 === 0) ? 0 : (seed % 7) + 1;
      if (w >= 28 && w <= 31) count = Math.max(3, count); // sample 28-day streak
      total += count;
      const level =
        count === 0 ? "NONE" :
        count <= 2 ? "FIRST_QUARTILE" :
        count <= 4 ? "SECOND_QUARTILE" :
        count <= 6 ? "THIRD_QUARTILE" : "FOURTH_QUARTILE";
      days.push({ date: dateStr, contributionCount: count, contributionLevel: level });
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    commits: 412,
    pullRequests: 38,
    issues: 19,
    stars: 47,
    repos: 9,
    totalContributions: total,
    weeks,
    languages: [
      { name: "TypeScript", color: "#3178C6", size: 42000 },
      { name: "Python", color: "#3572A5", size: 31000 },
      { name: "Astro", color: "#FF5A03", size: 15000 },
      { name: "JavaScript", color: "#F1E05A", size: 8000 },
      { name: "CSS", color: "#563D7C", size: 4000 },
    ],
  };
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  let longest = { len: 0, start: "", end: "", indices: [] };
  let curLen = 0;
  let curStartIdx = 0;

  for (let i = 0; i < days.length; i++) {
    if (days[i].contributionCount > 0) {
      if (curLen === 0) curStartIdx = i;
      curLen++;
      if (curLen >= longest.len) {
        longest = {
          len: curLen,
          start: days[curStartIdx].date,
          end: days[i].date,
          indices: Array.from({ length: curLen }, (_, k) => curStartIdx + k),
        };
      }
    } else {
      curLen = 0;
    }
  }

  let current = { len: 0, start: "", end: "" };
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) {
      current.len++;
      current.start = days[i].date;
      if (!current.end) current.end = days[i].date;
    } else if (current.len > 0 || i < days.length - 2) {
      break;
    }
  }

  return { days, longest, current };
}

async function renderHeader(config, avatarGrid, palette) {
  const width = 1280;
  const height = 420;
  const text = `${config.shortName} ${config.role} ${config.location} @${config.username}`;
  const fontCss = await buildEmbeddedFontCss(text);

  // Left: 40x40 face grid (size 8.5px step, 7px square -> 340px)
  const step = 8.4;
  const sqSize = 7;
  const faceX0 = 44;
  const faceY0 = 42;
  const faceEls = [];

  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const shadeIdx = avatarGrid[r][c];
      const fill =
        shadeIdx === -1
          ? palette.squares[0]
          : palette.faceShades[palette.name === "dark" ? 6 - shadeIdx : shadeIdx];
      const x = (faceX0 + c * step).toFixed(1);
      const y = (faceY0 + r * step).toFixed(1);
      const delay = (((r + c) / 80) * 1.1 - CYCLE).toFixed(2);
      faceEls.push(
        `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="1.8" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out ${delay}s infinite"/>`
      );
    }
  }

  // Right: 5x7 pixel name on contribution grid
  const nameGrid = renderTextPixels(config.shortName);
  const cols = Math.max(47, nameGrid[0].length + 4);
  const rows = 11;
  const pStep = 14.5;
  const pSize = 11.5;
  const gridX0 = 445;
  const gridY0 = 66;
  const nameOffsetR = 2;
  const nameOffsetC = 2;
  const nameEls = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nr = r - nameOffsetR;
      const nc = c - nameOffsetC;
      const isName =
        nr >= 0 && nr < 7 && nc >= 0 && nc < nameGrid[0].length && nameGrid[nr][nc];

      const rand = ((r * 31 + c * 17) % 9);
      const bgColor = rand < 4 ? palette.squares[0] : rand < 7 ? palette.squares[1] : palette.squares[2];
      const fill = isName ? palette.accent : bgColor;
      const x = (gridX0 + c * pStep).toFixed(1);
      const y = (gridY0 + r * pStep).toFixed(1);
      const delay = ((c / cols) * 1.0 - CYCLE).toFixed(2);
      nameEls.push(
        `<rect x="${x}" y="${y}" width="${pSize}" height="${pSize}" rx="2.5" fill="${fill}" opacity="${isName ? 1 : 0.45}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out ${delay}s infinite"/>`
      );
    }
  }

  const body = `
    <defs>
      <linearGradient id="sweep-${palette.name}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${palette.bg}" stop-opacity="0"/>
        <stop offset="50%" stop-color="#ffffff" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="${palette.bg}" stop-opacity="0"/>
      </linearGradient>
      <clipPath id="name-clip-${palette.name}">
        <rect x="${gridX0}" y="${gridY0}" width="${cols * pStep}" height="${rows * pStep}" rx="8"/>
      </clipPath>
    </defs>
    ${faceEls.join("")}
    ${nameEls.join("")}
    <g clip-path="url(#name-clip-${palette.name})">
      <rect x="${gridX0}" y="${gridY0}" width="180" height="${rows * pStep}" fill="url(#sweep-${palette.name})" style="animation:sweepGlow ${CYCLE}s ease-in-out infinite"/>
    </g>
    <text x="${gridX0}" y="274" font-size="23" font-weight="700" class="txt">${escXml(config.role)}</text>
    <text x="${gridX0}" y="314" font-size="16" font-weight="400" class="sec">@${escXml(config.username)}  ·  ${escXml(config.location)}</text>
    <rect x="${gridX0}" y="344" width="760" height="2" fill="${palette.border}"/>
    <text x="${gridX0}" y="376" font-size="13" font-weight="400" class="sec">Built from contribution squares · SVG animated profile</text>
  `;

  return cardShell(width, height, palette, fontCss, `${config.shortName} GitHub Profile Header`, body);
}

async function renderAbout(config, palette) {
  const width = 1280;
  const commits = config.about || [];
  const height = 96 + commits.length * 46;

  const text = `git log --graph --oneline (HEAD -> main) ` + commits.map((c) => `${c.message} ${c.date} 0123456789abcdef`).join(" ");
  const fontCss = await buildEmbeddedFontCss(text);

  const lineH = 46;
  const startY = 82;
  const rows = commits.map((c, idx) => {
    const hash = createHash("sha1").update(`${c.message}|${c.date}`).digest("hex").slice(0, 7);
    const y = startY + idx * lineH;
    const delay = (idx * 0.16 - CYCLE).toFixed(2);
    const headBadge = idx === 0
      ? `<text x="150" y="${y + 5}" font-size="14" font-weight="700" class="acc">(HEAD -&gt; main)</text>`
      : "";
    const msgX = idx === 0 ? 295 : 150;

    return `<g style="animation:fadeItem ${CYCLE}s ease-in-out ${delay}s infinite">
      <rect x="44" y="${y - 7}" width="14" height="14" rx="3" fill="${idx === 0 ? palette.accent : palette.squares[3]}"/>
      <text x="74" y="${y + 5}" font-size="14" font-weight="700" class="acc">${hash}</text>
      ${headBadge}
      <text x="${msgX}" y="${y + 5}" font-size="15" font-weight="400" class="txt">${escXml(c.message)}</text>
      <text x="${width - 42}" y="${y + 5}" text-anchor="end" font-size="13" class="sec">${escXml(c.date)}</text>
    </g>`;
  });

  const branchLen = Math.max(0, (commits.length - 1) * lineH);
  const body = `
    <text x="42" y="40" font-size="15" font-weight="700" class="sec">$ git log --graph --oneline</text>
    <line x1="51" y1="${startY}" x2="51" y2="${startY + branchLen}" stroke="${palette.border}" stroke-width="3" stroke-dasharray="300" style="animation:drawLine ${CYCLE}s ease-in-out infinite"/>
    ${rows.join("")}
  `;

  return cardShell(width, height, palette, fontCss, "About git log", body);
}

async function renderStack(config, palette) {
  const width = 1280;
  const tools = (config.stack || []).slice(0, 16);
  const rowsCount = Math.ceil(tools.length / 8) || 1;
  const height = 82 + rowsCount * 124;

  const text = `TECH STACK ${tools.join(" ")}`;
  const fontCss = await buildEmbeddedFontCss(text);

  const tileW = 138;
  const tileH = 104;
  const gap = 14;
  const startX = 42;
  const startY = 64;

  const tiles = tools.map((tool, i) => {
    const r = Math.floor(i / 8);
    const c = i % 8;
    const x = startX + c * (tileW + gap);
    const y = startY + r * (tileH + 16);
    const delay = (i * 0.06 - CYCLE).toFixed(2);
    const iconSvg = getIconMarkup(tool, palette.accent, 30, tileW / 2 - 15, 22);

    return `<g transform="translate(${x}, ${y})">
      <g style="transform-box:fill-box;transform-origin:center;animation:flipTile ${CYCLE}s ease-in-out ${delay}s infinite">
        <rect width="${tileW}" height="${tileH}" rx="12" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.5"/>
        ${iconSvg}
        <text x="${tileW / 2}" y="82" text-anchor="middle" font-size="12" font-weight="700" class="txt">${escXml(tool)}</text>
      </g>
    </g>`;
  });

  const body = `
    <text x="42" y="40" font-size="15" font-weight="700" class="sec">TECH STACK</text>
    ${tiles.join("")}
  `;

  return cardShell(width, height, palette, fontCss, "Tech Stack", body);
}

async function renderStats(data, palette) {
  const width = 630;
  const height = 310;
  const items = [
    { label: "Commits", value: data.commits },
    { label: "PRs", value: data.pullRequests },
    { label: "Issues", value: data.issues },
    { label: "Stars", value: data.stars },
    { label: "Repos", value: data.repos },
  ];

  const text = `STATS Sample data ${items.map((i) => `${i.label} ${i.value}`).join(" ")}`;
  const fontCss = await buildEmbeddedFontCss(text);

  const maxBlocks = 9;
  const colW = 104;
  const startX = 56;
  const baseY = 248;
  const sq = 16;
  const gap = 4;

  const towers = items.map((item, idx) => {
    const cx = startX + idx * colW + 40;
    const logVal = Math.log10(Math.max(1, item.value) + 1);
    const blocks = Math.min(maxBlocks, Math.max(1, Math.round((logVal / 3.2) * maxBlocks)));
    const rects = [];
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (sq + gap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / blocks) * 4)));
      const delay = ((idx * 0.12 + b * 0.05) - CYCLE).toFixed(2);
      rects.push(
        `<rect x="${cx - 18}" y="${y}" width="36" height="${sq}" rx="3.5" fill="${palette.squares[shadeIdx]}" style="transform-box:fill-box;transform-origin:center;animation:dropBlock ${CYCLE}s ease-in-out ${delay}s infinite"/>`
      );
    }
    const topY = baseY - blocks * (sq + gap) - 10;
    return `
      ${rects.join("")}
      <text x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" class="txt">${item.value}</text>
      <text x="${cx}" y="276" text-anchor="middle" font-size="13" font-weight="400" class="sec">${item.label}</text>
    `;
  });

  const body = `
    <text x="32" y="38" font-size="15" font-weight="700" class="sec">STATS</text>
    ${towers.join("")}
  `;

  return cardShell(width, height, palette, fontCss, "GitHub Stats", body, "", data.isSample);
}

async function renderLanguages(data, palette) {
  const width = 630;
  const height = 310;
  const rawLangs = (data.languages || []).slice(0, 5);
  const totalSize = rawLangs.reduce((s, l) => s + l.size, 0) || 1;

  // Allocate exactly 100 squares
  const langs = rawLangs.map((l, idx) => ({
    name: l.name,
    color: palette.squares[4 - Math.min(3, idx)],
    pct: Math.round((l.size / totalSize) * 100),
  }));
  const sumPct = langs.reduce((s, l) => s + l.pct, 0);
  if (langs.length > 0 && sumPct !== 100) {
    langs[0].pct += 100 - sumPct;
  }

  const text = `LANGUAGES Sample data ${langs.map((l) => `${l.name} ${l.pct}%`).join(" ")}`;
  const fontCss = await buildEmbeddedFontCss(text);

  const cellColors = [];
  for (const l of langs) {
    for (let i = 0; i < l.pct; i++) cellColors.push(l.color);
  }
  while (cellColors.length < 100) cellColors.push(palette.squares[0]);

  const sq = 17;
  const gap = 4;
  const gridX = 36;
  const gridY = 66;
  const squares = [];

  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * (sq + gap);
    const y = gridY + r * (sq + gap);
    const delay = ((i / 100) * 1.1 - CYCLE).toFixed(2);
    squares.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3.5" fill="${cellColors[i]}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out ${delay}s infinite"/>`
    );
  }

  const legend = langs.map((l, idx) => {
    const y = 92 + idx * 38;
    return `<g transform="translate(290, ${y})">
      <rect width="14" height="14" rx="3.5" fill="${l.color}"/>
      <text x="26" y="12" font-size="14" font-weight="700" class="txt">${escXml(l.name)}</text>
      <text x="296" y="12" text-anchor="end" font-size="14" class="sec">${l.pct}%</text>
    </g>`;
  });

  const body = `
    <text x="32" y="38" font-size="15" font-weight="700" class="sec">LANGUAGES (10×10 = 100%)</text>
    ${squares.join("")}
    ${legend.join("")}
  `;

  return cardShell(width, height, palette, fontCss, "Top Languages", body, "", data.isSample);
}

async function renderStreak(data, palette) {
  const width = 1280;
  const height = 310;
  const { days, longest, current } = computeStreaks(data.weeks);
  const longestSet = new Set(longest.indices);

  const text = `STREAK Total Contributions Current Streak Longest Streak ${data.totalContributions} ${current.len} ${longest.len} days ${longest.start} ${longest.end} Sample data`;
  const fontCss = await buildEmbeddedFontCss(text);

  const sq = 13.5;
  const gap = 4.2;
  const gridX = 42;
  const gridY = 66;
  const cells = [];

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  days.forEach((day, idx) => {
    const w = Math.floor(idx / 7);
    const d = idx % 7;
    const x = (gridX + w * (sq + gap)).toFixed(1);
    const y = (gridY + d * (sq + gap)).toFixed(1);
    const isStreak = longestSet.has(idx);
    const lvl = levelMap[day.contributionLevel] ?? 0;
    const fill = isStreak ? palette.accent : palette.squares[lvl];
    const delay = isStreak
      ? (0.5 + (longest.indices.indexOf(idx) / Math.max(1, longest.len)) * 0.8 - CYCLE).toFixed(2)
      : ((w / 52) * 0.5 - CYCLE).toFixed(2);
    cells.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out ${delay}s infinite"/>`
    );
  });

  const statY = 230;
  const body = `
    <text x="42" y="40" font-size="15" font-weight="700" class="sec">CONTRIBUTION STREAK</text>
    ${cells.join("")}
    <g transform="translate(42, ${statY})">
      <text x="0" y="18" font-size="13" class="sec">TOTAL CONTRIBUTIONS</text>
      <text x="0" y="48" font-size="26" font-weight="700" class="txt">${data.totalContributions}</text>
    </g>
    <g transform="translate(440, ${statY})">
      <text x="0" y="18" font-size="13" class="sec">CURRENT STREAK</text>
      <text x="0" y="48" font-size="26" font-weight="700" class="txt">${current.len} days</text>
    </g>
    <g transform="translate(820, ${statY})">
      <text x="0" y="18" font-size="13" class="sec">LONGEST STREAK (${escXml(longest.start)} → ${escXml(longest.end)})</text>
      <text x="0" y="48" font-size="26" font-weight="700" class="acc">${longest.len} days</text>
    </g>
  `;

  return cardShell(width, height, palette, fontCss, "Contribution Streak", body, "", data.isSample);
}

async function renderProjectsHeader(palette) {
  const width = 1280;
  const height = 74;
  const fontCss = await buildEmbeddedFontCss("PROJECTS Selected repositories");
  const body = `
    <rect x="34" y="27" width="20" height="20" rx="4" fill="${palette.accent}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out infinite"/>
    <text x="70" y="43" font-size="18" font-weight="700" class="txt">PROJECTS</text>
    <text x="${width - 36}" y="42" text-anchor="end" font-size="13" class="sec">Selected repositories</text>
  `;
  return cardShell(width, height, palette, fontCss, "Projects Header", body);
}

async function renderProjectCard(project, palette) {
  const width = 630;
  const height = 200;
  const tags = (project.tags || []).slice(0, 3);
  const text = `${project.name} ${project.description} ${project.language} ${tags.join(" ")}`;
  const fontCss = await buildEmbeddedFontCss(text);

  let tagX = 32;
  const tagEls = tags.map((tag, i) => {
    const w = tag.length * 8.5 + 24;
    const el = `<g transform="translate(${tagX}, 144)">
      <rect width="${w}" height="28" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
      <text x="${w / 2}" y="18" text-anchor="middle" font-size="12" class="sec">${escXml(tag)}</text>
    </g>`;
    tagX += w + 10;
    return el;
  });

  const body = `
    <rect x="32" y="32" width="14" height="14" rx="3" fill="${palette.accent}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out infinite"/>
    <text x="56" y="45" font-size="20" font-weight="700" class="txt">${escXml(project.name)}</text>
    <text x="32" y="88" font-size="14" class="sec">${escXml(project.description)}</text>
    <circle cx="${width - 130}" cy="40" r="6" fill="${escXml(project.languageColor || palette.accent)}"/>
    <text x="${width - 116}" y="45" font-size="13" font-weight="700" class="txt">${escXml(project.language)}</text>
    ${tagEls.join("")}
  `;

  return cardShell(width, height, palette, fontCss, `Project ${project.name}`, body);
}

async function renderLinkCard(link, palette) {
  const width = 295;
  const height = 88;
  const text = `${link.label} ${link.handle}`;
  const fontCss = await buildEmbeddedFontCss(text);
  const iconSvg = getIconMarkup(link.icon || link.label, palette.accent, 28, 26, 30);

  const body = `
    ${iconSvg}
    <text x="72" y="40" font-size="16" font-weight="700" class="txt">${escXml(link.label)}</text>
    <text x="72" y="62" font-size="12" class="sec">${escXml(link.handle)}</text>
  `;

  return cardShell(width, height, palette, fontCss, `${link.label} link`, body);
}

async function renderFooter(palette) {
  const width = 1280;
  const height = 112;
  const text = `$ git push origin main Everything up-to-date`;
  const fontCss = await buildEmbeddedFontCss(text);

  const barCount = 34;
  const sq = 14;
  const gap = 5;
  const startX = 360;
  const barEls = [];
  for (let i = 0; i < barCount; i++) {
    const x = startX + i * (sq + gap);
    const delay = ((i / barCount) * 0.9 - CYCLE).toFixed(2);
    const fill = i > 26 ? palette.accent : palette.squares[3];
    barEls.push(
      `<rect x="${x}" y="48" width="${sq}" height="${sq}" rx="3" fill="${fill}" style="transform-box:fill-box;transform-origin:center;animation:popSq ${CYCLE}s ease-in-out ${delay}s infinite"/>`
    );
  }

  const body = `
    <text x="42" y="61" font-size="16" font-weight="700" class="txt">$ git push origin main</text>
    ${barEls.join("")}
    <text x="${width - 42}" y="61" text-anchor="end" font-size="15" font-weight="700" class="acc">Everything up-to-date</text>
  `;

  return cardShell(width, height, palette, fontCss, "Footer git push", body);
}

function validateSvg(name, content) {
  if (!content.startsWith("<?xml") || !content.includes("<svg") || !content.trim().endsWith("</svg>")) {
    throw new Error(`Invalid SVG structure in ${name}`);
  }
  const openTags = (content.match(/<svg\b/g) || []).length;
  const closeTags = (content.match(/<\/svg>/g) || []).length;
  if (openTags !== 1 || closeTags !== 1) {
    throw new Error(`Mismatched <svg> tags in ${name}`);
  }
}

function pictureTag(fileBase, alt, widthAttr) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${fileBase}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${fileBase}-light.svg" />
  <img alt="${escXml(alt)}" src="profile/cards/${fileBase}-light.svg" width="${widthAttr}" />
</picture>`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectPairs = [];
  for (let i = 0; i < projects.length; i += 2) {
    const left = `<a href="${escXml(projects[i].url)}">${pictureTag(`project-${i}`, `${projects[i].name} repository`, "49%")}</a>`;
    const right = projects[i + 1]
      ? `<a href="${escXml(projects[i + 1].url)}">${pictureTag(`project-${i + 1}`, `${projects[i + 1].name} repository`, "49%")}</a>`
      : "";
    projectPairs.push(`<p align="center">\n${left}\n${right}\n</p>`);
  }

  const linkRow = links
    .map((l, i) => `<a href="${escXml(l.url)}">${pictureTag(`link-${i}`, `${l.label} profile link`, "23%")}</a>`)
    .join("\n");

  return `<p align="center">
${pictureTag("header", `${config.shortName} GitHub profile header`, "100%")}
</p>

<p align="center">
${pictureTag("about", "About me git log", "100%")}
</p>

<p align="center">
${pictureTag("stack", "Tech stack", "100%")}
</p>

<p align="center">
${pictureTag("stats", "GitHub stats", "49%")}
${pictureTag("languages", "Top languages", "49%")}
</p>

<p align="center">
${pictureTag("streak", "Contribution streak", "100%")}
</p>

<p align="center">
${pictureTag("projects-header", "Featured projects", "100%")}
</p>

${projectPairs.join("\n\n")}

<p align="center">
${linkRow}
</p>

<p align="center">
${pictureTag("footer", "git push origin main", "100%")}
</p>
`;
}

async function main() {
  const config = JSON.parse(await readFile(resolve(__dirname, "config.json"), "utf8"));
  let data;
  try {
    const raw = await readFile(resolve(__dirname, "data/github.json"), "utf8");
    data = { ...JSON.parse(raw), isSample: false };
    console.log("Using fetched GitHub data from profile/data/github.json");
  } catch {
    data = buildSampleGithubData();
    console.log("No profile/data/github.json found; using Sample data.");
  }

  const avatarGrid = await loadAvatarGrid(config.avatar || "profile/avatar.jpg");
  await mkdir(cardsDir, { recursive: true });

  const tasks = [];
  for (const theme of ["light", "dark"]) {
    const palette = PALETTES[theme];
    const outputs = [
      ["header", await renderHeader(config, avatarGrid, palette)],
      ["about", await renderAbout(config, palette)],
      ["stack", await renderStack(config, palette)],
      ["stats", await renderStats(data, palette)],
      ["languages", await renderLanguages(data, palette)],
      ["streak", await renderStreak(data, palette)],
      ["projects-header", await renderProjectsHeader(palette)],
      ["footer", await renderFooter(palette)],
    ];

    (config.projects || []).slice(0, 4).forEach((p, idx) => {
      tasks.push(
        renderProjectCard(p, palette).then((svg) => [`project-${idx}`, svg])
      );
    });

    (config.links || []).slice(0, 4).forEach((l, idx) => {
      tasks.push(
        renderLinkCard(l, palette).then((svg) => [`link-${idx}`, svg])
      );
    });

    const dynamicOutputs = await Promise.all(tasks.splice(0));
    for (const [name, svg] of [...outputs, ...dynamicOutputs]) {
      const fileName = `${name}-${theme}.svg`;
      validateSvg(fileName, svg);
      await writeFile(resolve(cardsDir, fileName), svg, "utf8");
    }
  }

  const readme = buildReadme(config);
  await writeFile(resolve(rootDir, "README.md"), readme, "utf8");
  console.log("Rendered all light/dark SVG cards to profile/cards/ and updated README.md.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
