// Every visual block of the profile, drawn as standalone SVG documents.
// Canvas width is 830px (GitHub's README column); everything scales from it.
import { HEADLINE } from './headline.mjs';
import { textWidth, fitSize, wrap } from './metrics.mjs';
import { FONT, esc, r2, fmt, svgDoc, text, icon, octicon, techLogo, linkedinLogo } from './svg.mjs';

export const W = 830;
const X0 = 4; // content inset — leaves room for the soft glows
const X1 = W - 4;
const CW = X1 - X0;

export const C = {
  accent: '#2bea7a',
  accentHi: '#3df283',
  mint: '#5df5a8',
  text: '#f0f6fc',
  body: '#d0d7de',
  muted: '#8b949e',
  link: '#4aa8ff',
  star: '#f5c518',
  statTitle: '#3aa0ff',
};

export const THEMES = {
  dark: { title: '#f0f6fc', divider: '#2a3833', icon: C.accent },
  light: { title: '#1f2328', divider: '#d1d9e0', icon: '#17a052' },
};

// ---------------------------------------------------------------------------
// Card surfaces
// ---------------------------------------------------------------------------
const TONES = {
  project: { bg: ['#11211b', '#0a1411'], stroke: ['#24443a', '#28604a', '#40f08c'], vector: [0, 1, 1, 0], glow: 0.32, sheen: true },
  stat: { bg: ['#0e1d18', '#091310'], stroke: ['#1b4f39', '#1f6e4a', '#2bea7a'], vector: [0, 0, 1, 1], glow: 0.4 },
  connect: { bg: ['#0e2019', '#0a1512'], stroke: ['#21995d', '#26b86a', '#3cf08a'], vector: [0, 0, 1, 1], glow: 0.55 },
  learn: { bg: ['#0f2c1f', '#0b1a14'], stroke: ['#1f8a56', '#24a663', '#3cf08a'], vector: [0, 1, 1, 0], glow: 0.45 },
  pill: { bg: ['#121d1a', '#0c1513'], stroke: ['#2d403a', '#2d403a', '#355247'], vector: [0, 0, 1, 1], glow: 0 },
};

function surface(id, x, y, w, h, toneName, r = 12) {
  const t = TONES[toneName];
  const [vx1, vy1, vx2, vy2] = t.vector;
  const defs = [
    `<linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient>`,
    `<linearGradient id="${id}-st" x1="${vx1}" y1="${vy1}" x2="${vx2}" y2="${vy2}"><stop offset="0" stop-color="${t.stroke[0]}"/><stop offset=".62" stop-color="${t.stroke[1]}"/><stop offset="1" stop-color="${t.stroke[2]}"/></linearGradient>`,
    `<clipPath id="${id}-clip"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}"/></clipPath>`,
  ];
  let body = '';
  if (t.glow) {
    defs.push(`<filter id="${id}-glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>`);
    body += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}" stroke="url(#${id}-st)" stroke-width="2.4" opacity="${t.glow}" filter="url(#${id}-glow)"/>`;
  }
  body += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}" fill="url(#${id}-bg)"/>`;
  if (t.sheen) {
    defs.push(
      `<radialGradient id="${id}-corner" gradientUnits="userSpaceOnUse" cx="${r2(x + w)}" cy="${r2(y)}" r="${r2(w * 0.55)}"><stop offset="0" stop-color="#2bea7a" stop-opacity=".22"/><stop offset="1" stop-color="#2bea7a" stop-opacity="0"/></radialGradient>`,
      `<linearGradient id="${id}-sheen" gradientUnits="userSpaceOnUse" x1="${r2(x + w)}" y1="${r2(y)}" x2="${r2(x + w * 0.6)}" y2="${r2(y + h * 0.7)}"><stop offset="0" stop-color="#3cf08a" stop-opacity=".2"/><stop offset="1" stop-color="#3cf08a" stop-opacity="0"/></linearGradient>`,
      `<linearGradient id="${id}-line" gradientUnits="userSpaceOnUse" x1="${r2(x + w * 0.6)}" y1="${r2(y)}" x2="${r2(x + w)}" y2="${r2(y + h * 0.6)}"><stop offset="0" stop-color="#3cf08a" stop-opacity=".05"/><stop offset=".45" stop-color="#3cf08a" stop-opacity=".55"/><stop offset="1" stop-color="#3cf08a" stop-opacity=".15"/></linearGradient>`,
    );
    const curve = `M${r2(x + w * 0.63)} ${r2(y)}C${r2(x + w * 0.79)} ${r2(y + h * 0.16)} ${r2(x + w * 0.86)} ${r2(y + h * 0.5)} ${r2(x + w)} ${r2(y + h * 0.6)}`;
    body += `<g clip-path="url(#${id}-clip)"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="url(#${id}-corner)"/><path d="${curve}L${r2(x + w)} ${r2(y)}Z" fill="url(#${id}-sheen)"/><path d="${curve}" stroke="url(#${id}-line)" stroke-width="1.2"/></g>`;
  }
  body += `<rect x="${r2(x + 0.5)}" y="${r2(y + 0.5)}" width="${r2(w - 1)}" height="${r2(h - 1)}" rx="${r - 0.5}" stroke="url(#${id}-st)"/>`;
  return { defs: defs.join(''), body };
}

// ---------------------------------------------------------------------------
// Banner
// ---------------------------------------------------------------------------
const lerp = (a, b, t) => a + (b - a) * t;

function ribbon(edge, far, count, { color, from = 0.85, to = 0.05, width = 0.9 }) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const p = edge.map((pt, k) => [lerp(pt[0], far[k][0], t), lerp(pt[1], far[k][1], t)]);
    const d = `M${r2(p[0][0])} ${r2(p[0][1])}C${r2(p[1][0])} ${r2(p[1][1])} ${r2(p[2][0])} ${r2(p[2][1])} ${r2(p[3][0])} ${r2(p[3][1])}`;
    out += `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-opacity="${r2(lerp(from, to, Math.sqrt(t)))}"/>`;
  }
  return out;
}

export function banner({ subtitle = ['Full Stack Developer', 'Software Engineering'] } = {}) {
  const h = 152;
  const x = X0, y = 3, w = CW, bh = h - 7, r = 14;
  const leftEdge = [[-20, 84], [70, 92], [150, 150], [262, 158]];
  const leftFar = [[-20, 18], [80, 26], [150, 120], [330, 166]];
  const rightEdge = [[592, 164], [690, 150], [760, 92], [846, 28]];
  const rightFar = [[700, 176], [780, 168], [820, 132], [846, 96]];
  const rightHigh = [[520, 160], [640, 118], [742, 22], [846, -12]];
  const leftLow = [[-20, 150], [40, 150], [100, 162], [170, 172]];
  const edgePath = (p) => `M${p[0][0]} ${p[0][1]}C${p[1][0]} ${p[1][1]} ${p[2][0]} ${p[2][1]} ${p[3][0]} ${p[3][1]}`;

  const defs = `
<linearGradient id="bn-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05130e"/><stop offset="1" stop-color="#030a08"/></linearGradient>
<radialGradient id="bn-gr" gradientUnits="userSpaceOnUse" cx="830" cy="110" r="270"><stop offset="0" stop-color="#19e6a6" stop-opacity=".36"/><stop offset="1" stop-color="#19e6a6" stop-opacity="0"/></radialGradient>
<radialGradient id="bn-gl" gradientUnits="userSpaceOnUse" cx="40" cy="150" r="230"><stop offset="0" stop-color="#2bea7a" stop-opacity=".27"/><stop offset="1" stop-color="#2bea7a" stop-opacity="0"/></radialGradient>
<radialGradient id="bn-gc" gradientUnits="userSpaceOnUse" cx="415" cy="150" r="300"><stop offset="0" stop-color="#2bea7a" stop-opacity=".035"/><stop offset="1" stop-color="#2bea7a" stop-opacity="0"/></radialGradient>
<linearGradient id="bn-st" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c6b47"/><stop offset=".5" stop-color="#1a3f31"/><stop offset="1" stop-color="#32e7a8"/></linearGradient>
<linearGradient id="bn-redge" gradientUnits="userSpaceOnUse" x1="600" y1="160" x2="840" y2="30"><stop offset="0" stop-color="#2bea7a" stop-opacity=".1"/><stop offset=".55" stop-color="#3cf6a0"/><stop offset="1" stop-color="#7dfbe0"/></linearGradient>
<linearGradient id="bn-ledge" gradientUnits="userSpaceOnUse" x1="0" y1="86" x2="260" y2="158"><stop offset="0" stop-color="#5dffb0"/><stop offset=".6" stop-color="#2bea7a" stop-opacity=".7"/><stop offset="1" stop-color="#2bea7a" stop-opacity="0"/></linearGradient>
<pattern id="bn-dots" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#2bea7a"/></pattern>
<radialGradient id="bn-dm1" gradientUnits="userSpaceOnUse" cx="40" cy="20" r="170"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<radialGradient id="bn-dm2" gradientUnits="userSpaceOnUse" cx="790" cy="20" r="210"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="bn-dmask"><rect width="${W}" height="${h}" fill="url(#bn-dm1)"/><rect width="${W}" height="${h}" fill="url(#bn-dm2)"/></mask>
<clipPath id="bn-clip"><rect x="${x}" y="${y}" width="${w}" height="${bh}" rx="${r}"/></clipPath>
<filter id="bn-blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="bn-soft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>
<filter id="bn-txt" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="6"/></filter>`;

  const cx = W / 2;
  const hl = HEADLINE;
  const hx = r2(cx - (hl.x1 + hl.x2) / 2);
  const hy = 91;
  const sub = Array.isArray(subtitle) ? subtitle : [subtitle];
  const subText = sub
    .map((s, i) => (i === 0 ? `<tspan>${esc(s)}</tspan>` : `<tspan dx="11" fill="#c9d1d9">|</tspan><tspan dx="11">${esc(s)}</tspan>`))
    .join('');

  const body = `
<rect x="${x}" y="${y}" width="${w}" height="${bh}" rx="${r}" stroke="url(#bn-st)" stroke-width="3" opacity=".35" filter="url(#bn-soft)"/>
<rect x="${x}" y="${y}" width="${w}" height="${bh}" rx="${r}" fill="url(#bn-bg)"/>
<g clip-path="url(#bn-clip)">
  <rect width="${W}" height="${h}" fill="url(#bn-gl)"/>
  <rect width="${W}" height="${h}" fill="url(#bn-gr)"/>
  <rect width="${W}" height="${h}" fill="url(#bn-gc)"/>
  <rect width="${W}" height="${h}" fill="url(#bn-dots)" mask="url(#bn-dmask)" opacity=".38"/>
  <g>${ribbon(leftEdge, leftLow, 10, { color: '#2bea7a', from: 0.35, to: 0.02, width: 0.6 })}</g>
  <g>${ribbon(leftEdge, leftFar, 30, { color: '#2bea7a', from: 0.9, to: 0.04, width: 0.7 })}</g>
  <path d="${edgePath(leftEdge)}" stroke="#2bea7a" stroke-width="8" opacity=".75" filter="url(#bn-blur)"/>
  <path d="${edgePath(leftEdge)}" stroke="url(#bn-ledge)" stroke-width="1.6"/>
  <g>${ribbon(rightEdge, rightHigh, 16, { color: '#33f0a4', from: 0.3, to: 0.02, width: 0.6 })}</g>
  <g>${ribbon(rightEdge, rightFar, 32, { color: '#33f0a4', from: 0.95, to: 0.06, width: 0.7 })}</g>
  <path d="${edgePath(rightEdge)}" stroke="#3cf6a0" stroke-width="10" opacity=".8" filter="url(#bn-blur)"/>
  <path d="${edgePath(rightEdge)}" stroke="url(#bn-redge)" stroke-width="2"/>
</g>
<rect x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${bh - 1}" rx="${r - 0.5}" stroke="url(#bn-st)"/>
${icon('code-xml', cx - 16, 14, 32, { color: C.accent, stroke: 2.4, filter: 'bn-soft' })}
${icon('code-xml', cx - 16, 14, 32, { color: '#46f590', stroke: 2.2 })}
<g transform="translate(${hx} ${hy})">
  <path d="${hl.accent}" fill="${C.accentHi}" opacity=".55" filter="url(#bn-txt)"/>
  <path d="${hl.white}" fill="#ffffff"/>
  <path d="${hl.accent}" fill="${C.accentHi}"/>
</g>
<text x="${cx}" y="125" font-family="${FONT}" font-size="18.5" fill="#f0f6fc" text-anchor="middle">${subText}</text>`;

  return svgDoc({ width: W, height: h, title: `BUILD. LEARN. EVOLVE. — ${sub.join(' | ')}`, defs, body });
}

// ---------------------------------------------------------------------------
// Section headings (dark + light variants)
// ---------------------------------------------------------------------------
function headingBody(title, iconName, x, right, theme) {
  const t = THEMES[theme];
  const bars = iconName === 'chart-no-axes-column-increasing';
  return (
    icon(iconName, x, 5, 26, { color: t.icon, stroke: bars ? 3.2 : 2.1 }) +
    text(x + 40, 25.5, title, { size: 24, weight: 700, fill: t.title }) +
    `<path d="M${r2(x + 40)} 35.5H${r2(right)}" stroke="${t.divider}"/>`
  );
}

export function heading({ title, icon: iconName, theme = 'dark' }) {
  return svgDoc({ width: W, height: 37, title, body: headingBody(title, iconName, X0, X1, theme) });
}

// ---------------------------------------------------------------------------
// Tech stack pills
// ---------------------------------------------------------------------------
export function techStack(techs) {
  const ph = 40, gap = 12, logo = 22, inner = 10, size = 15, weight = 500;
  const natural = techs.map((t) => 14 + logo + inner + textWidth(t.name, size, weight) + 16);
  // Greedy rows, each row justified to the full width (like the reference).
  const rows = [];
  let row = [], used = 0;
  natural.forEach((nw, i) => {
    const need = used + (row.length ? gap : 0) + nw;
    if (row.length && need > CW) { rows.push(row); row = []; used = 0; }
    used += (row.length ? gap : 0) + nw;
    row.push(i);
  });
  if (row.length) rows.push(row);

  const h = rows.length * ph + (rows.length - 1) * 12 + 8;
  let defs = '', body = '';
  rows.forEach((idxs, ri) => {
    const sum = idxs.reduce((s, i) => s + natural[i], 0) + gap * (idxs.length - 1);
    const lastPartial = ri === rows.length - 1 && rows.length > 1 && sum < CW * 0.7;
    const extra = lastPartial ? 0 : (CW - sum) / idxs.length;
    let x = X0;
    const y = 4 + ri * (ph + 12);
    idxs.forEach((i) => {
      const t = techs[i];
      const pw = natural[i] + extra;
      const s = surface(`p${i}`, x, y, pw, ph, 'pill', 10);
      defs += s.defs;
      const groupW = logo + inner + textWidth(t.name, size, weight);
      const gx = x + (pw - groupW) / 2;
      body += s.body + techLogo(t.logo, gx, y + 9, logo, t.color) + text(gx + logo + inner, y + 25.5, t.name, { size, weight, fill: C.text });
      x += pw + gap;
    });
  });
  return svgDoc({ width: W, height: h, title: `Tech stack: ${techs.map((t) => t.name).join(', ')}`, defs, body });
}

// ---------------------------------------------------------------------------
// Project cards — each card is sliced so Repository / Live Demo / stars can
// carry their own links on GitHub (an <img> can only have one link).
// ---------------------------------------------------------------------------
export const PROJECT = { cardH: 117, split: 80, half: W / 2, gap: 20 };

export function projectCard(p, { side = 'left', topPad = 4, bottomPad = 9 }) {
  const { cardH, split, half, gap } = PROJECT;
  const cw = (CW - gap) / 2;
  // Each half of the row is its own canvas (415px); the right card sits flush right.
  const x = side === 'left' ? X0 : X1 - cw - half;
  const y = topPad;
  const s = surface('c', x, y, cw, cardH, 'project', 12);

  const box = `
<linearGradient id="ib" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d7a4e"/><stop offset="1" stop-color="#0d3524"/></linearGradient>
<linearGradient id="ibs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4cf59a" stop-opacity=".75"/><stop offset="1" stop-color="#1d7a4e" stop-opacity=".5"/></linearGradient>
<filter id="ig" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>`;
  const descLines = wrap(p.description || '', 14, cw - 97 - 14, 400, 2);
  const stars = fmt(p.stars);

  const body = `${s.body}
<rect x="${r2(x + 17)}" y="${y + 12}" width="54" height="54" rx="12" fill="url(#ib)" opacity=".92"/>
<rect x="${r2(x + 17.5)}" y="${y + 12.5}" width="53" height="53" rx="11.5" stroke="url(#ibs)"/>
${icon(p.icon || 'code', x + 30, y + 25, 28, { color: '#3cf08a', stroke: 2.4, filter: 'ig' })}
${icon(p.icon || 'code', x + 30, y + 25, 28, { color: '#7dffbf', stroke: 2 })}
${text(x + 97, y + 29, p.name, { size: 20, weight: 700, fill: C.text })}
${descLines.map((l, i) => text(x + 97, y + 48 + i * 18.5, l, { size: 14, fill: C.body })).join('\n')}
${octicon('mark-github', x + 21, y + 86, 18, '#f0f6fc')}
${text(x + 47, y + 99, 'Repository', { size: 14, fill: C.body })}
${icon('external-link', x + 163, y + 87, 16, { color: C.link, stroke: 2.2 })}
${text(x + 186, y + 99, 'Live Demo', { size: 14, fill: C.link })}
<path d="M${r2(x + 301.5)} ${y + 83}V${y + 106}" stroke="#2f433c"/>
${octicon('star-fill', x + 339, y + 86, 17, C.star)}
${text(x + 364, y + 99, stars, { size: 14, weight: 600, fill: C.text })}`;

  const fullH = topPad + cardH + bottomPad;
  const view = (sx, sy, sw, sh) => ({ sx, sy, sw, sh, svg: svgDoc({ width: sw, height: sh, view: [r2(sx), r2(sy), r2(sw), r2(sh)], title: p.name, defs: s.defs + box, body }) });
  const b1 = x + 145, b2 = x + 301;
  return {
    top: view(0, 0, half, topPad + split),
    repo: view(0, topPad + split, b1, fullH - topPad - split),
    demo: view(b1, topPad + split, b2 - b1, fullH - topPad - split),
    stars: view(b2, topPad + split, half - b2, fullH - topPad - split),
  };
}

// ---------------------------------------------------------------------------
// Currently learning pills
// ---------------------------------------------------------------------------
export function learning(items) {
  const n = Math.max(1, items.length);
  const gap = 14, ph = 48;
  const pw = (CW - gap * (n - 1)) / n;
  let defs = `<filter id="lg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4"/></filter>`;
  let body = '';
  items.forEach((it, i) => {
    const x = X0 + i * (pw + gap);
    const s = surface(`l${i}`, x, 4, pw, ph, 'learn', 11);
    defs += s.defs;
    const size = fitSize(it.name, 16, pw - 66 - 14, 500, 12);
    body += s.body +
      icon(it.icon || 'book-open', x + 22, 4 + 11, 26, { color: C.accent, stroke: 2.1, filter: 'lg' }) +
      icon(it.icon || 'book-open', x + 22, 4 + 11, 26, { color: '#4ff29a', stroke: 1.9 }) +
      text(x + 64, 4 + 29.5, it.name, { size, weight: 500, fill: C.text });
  });
  return svgDoc({ width: W, height: ph + 9, title: `Currently learning: ${items.map((i) => i.name).join(', ')}`, defs, body });
}

// ---------------------------------------------------------------------------
// GitHub stats + contribution heatmap (one image, with its two headings)
// ---------------------------------------------------------------------------
const HEAT = ['#11261d', '#0f4a2d', '#16793f', '#22b65a', '#3df283'];

function placeholderCalendar() {
  const weeks = [];
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364 - start.getUTCDay());
  let week = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    week.push({ date: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), count: 0, level: 0 });
    if (d.getUTCDay() === 6) { weeks.push(week); week = []; }
  }
  if (week.length) weeks.push(week);
  return weeks;
}

export function statsRow({ data, name, theme = 'dark' }) {
  const top = 50, ch = 168, h = top + ch + 5;
  const sw = 362, gap = 18;
  const sx = X0, ax = X0 + sw + gap, aw = X1 - ax;
  const d = data || {};

  // Stats card ------------------------------------------------------------
  const s1 = surface('s', sx, top, sw, ch, 'stat', 12);
  const title = `${name}'s GitHub Stats`;
  const tSize = fitSize(title, 16, sw - 36, 700, 12);
  const rows = [
    ['star', 'Total Stars Earned', d.stars],
    ['repo-forked', 'Total Forks', d.forks],
    ['history', 'Total Commits', d.commits],
    ['repo', 'Total Repositories', d.repos],
    ['people', 'Followers', d.followers],
    ['person', 'Following', d.following],
  ];
  const rcx = sx + 292, rcy = top + 74, rr = 35;
  const circ = 2 * Math.PI * rr;
  const arc = 0.62; // decorative sweep, as in the reference design
  let body = headingBody('GitHub Stats', 'chart-no-axes-column-increasing', sx, sx + sw, theme) +
    headingBody('Contribution Activity', 'calendar', ax, X1, theme);
  body += s1.body + text(sx + 18, top + 30, title, { size: tSize, weight: 700, fill: C.statTitle });
  rows.forEach(([ic, label, value], i) => {
    const by = top + 57 + i * 19.2;
    body += octicon(ic, sx + 20, by - 11.5, 14, '#c9d1d9') +
      text(sx + 44, by, label, { size: 13.5, fill: C.body }) +
      text(sx + 222, by, fmt(value), { size: 13.5, weight: 600, fill: C.text, anchor: 'end' });
  });
  body += `
<circle cx="${rcx}" cy="${rcy}" r="${rr}" stroke="#2a3833" stroke-width="7"/>
<circle cx="${rcx}" cy="${rcy}" r="${rr}" stroke="${C.accent}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${r2(circ * arc)} ${r2(circ)}" transform="rotate(-90 ${rcx} ${rcy})" opacity=".45" filter="url(#rg)"/>
<circle cx="${rcx}" cy="${rcy}" r="${rr}" stroke="${C.accent}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${r2(circ * arc)} ${r2(circ)}" transform="rotate(-90 ${rcx} ${rcy})"/>
${octicon('mark-github', rcx - 15, rcy - 15, 30, '#f0f6fc')}
${text(rcx, top + 140, fmt(d.commits), { size: 21, weight: 700, fill: C.text, anchor: 'middle' })}
${text(rcx, top + 157, 'Commits', { size: 13.5, fill: C.body, anchor: 'middle' })}`;

  // Heatmap card ------------------------------------------------------------
  const s2 = surface('a', ax, top, aw, ch, 'stat', 12);
  const weeks = d.calendar?.length ? d.calendar : placeholderCalendar();
  const total = d.contributionsLastYear;
  body += s2.body + text(ax + 18, top + 30, `${fmt(total)} contributions in the last year`, { size: 14, fill: '#e6edf3' });
  const gx = ax + 18, gy = top + 46, gw = aw - 36;
  const pitch = gw / weeks.length;
  const cell = pitch * 0.82;
  let cells = '', hot = '', months = '';
  let lastMonth = -1, lastLabelX = -100;
  weeks.forEach((week, wi) => {
    const x = gx + wi * pitch;
    week.forEach((day) => {
      const y = gy + day.weekday * pitch;
      const lvl = Math.max(0, Math.min(4, day.level | 0));
      const rect = `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(cell)}" height="${r2(cell)}" rx="1.4" fill="${HEAT[lvl]}"/>`;
      cells += rect;
      if (lvl === 4) hot += rect;
    });
    const first = new Date(`${week[0].date}T00:00:00Z`);
    const m = first.getUTCMonth();
    if (m !== lastMonth) {
      if (wi > 0 || first.getUTCDate() <= 7) {
        if (x - lastLabelX >= 26 && x < gx + gw - 14) {
          months += text(x, gy + 7 * pitch + 17, first.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 11.5, fill: C.muted });
          lastLabelX = x;
        }
      }
      lastMonth = m;
    }
  });
  const ly = top + 148;
  let legend = text(ax + aw - 18, ly, 'More', { size: 11.5, fill: C.muted, anchor: 'end' });
  const lx0 = ax + aw - 18 - 31 - 5 * 13;
  HEAT.forEach((c, i) => { legend += `<rect x="${r2(lx0 + i * 13)}" y="${ly - 9.5}" width="10" height="10" rx="2" fill="${c}"/>`; });
  legend += text(lx0 - 6, ly, 'Less', { size: 11.5, fill: C.muted, anchor: 'end' });
  body += `<g>${cells}</g><g filter="url(#hg)" opacity=".75">${hot}</g>${months}${legend}`;

  const defs = s1.defs + s2.defs +
    `<filter id="rg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>` +
    `<filter id="hg" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>`;
  return svgDoc({ width: W, height: h, title: 'GitHub stats and contribution activity', defs, body });
}

// ---------------------------------------------------------------------------
// Connect cards (one image per link)
// ---------------------------------------------------------------------------
export function connectCards(items) {
  const n = items.length;
  const gap = 16, ch = 64, top = 3;
  const cw = (CW - gap * (n - 1)) / n;
  const cards = [];
  items.forEach((it, i) => {
    const cardX = X0 + i * (cw + gap);
    const start = i === 0 ? 0 : cardX - gap / 2;
    const end = i === n - 1 ? W : cardX + cw + gap / 2;
    const x = cardX - start;
    const s = surface('k', x, top, cw, ch, 'connect', 12);
    let logo = '';
    if (it.kind === 'linkedin') logo = linkedinLogo(x + 18, top + 15, 34);
    else if (it.kind === 'portfolio') logo = icon('laptop', x + 16, top + 13, 38, { color: C.accent, stroke: 1.8 });
    else if (it.kind === 'email') logo = icon('mail', x + 17, top + 14, 36, { color: '#f0f6fc', stroke: 1.7 });
    else logo = icon(it.icon || 'link', x + 17, top + 14, 36, { color: C.accent, stroke: 1.8 });
    const subSize = fitSize(it.subtitle, 13, cw - 68 - 30, 400, 10);
    const body = s.body + logo +
      text(x + 68, top + 28, it.title, { size: 15, weight: 700, fill: C.text }) +
      text(x + 68, top + 47, it.subtitle, { size: subSize, fill: C.body }) +
      icon('external-link', x + cw - 29, top + 12, 15, { color: '#c9d1d9', stroke: 2 });
    cards.push({ ...it, x0: start, width: end - start, svg: svgDoc({ width: end - start, height: top + ch + 5, title: `${it.title}: ${it.subtitle}`, defs: s.defs, body }) });
  });
  return cards;
}
