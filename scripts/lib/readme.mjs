// README.md template. Images are laid out with plain HTML that GitHub allows:
// percentage widths + align="top" make the slices sit flush, without gaps.
import { esc, fmt } from './svg.mjs';
import { W } from './components.mjs';

// Widths are floored so a row never adds up to more than 100% (no wrapping).
const pct = (w) => `${Math.floor((w / W) * 99.9 * 1000) / 1000}%`;
const img = (src, width, alt) => `<img src="./${src}" width="${width}" align="top" alt="${esc(alt)}">`;

function themed(ctx, file, alt) {
  const light = file.replace(/\.svg$/, '-light.svg');
  return [
    '<p>',
    '  <picture>',
    `    <source media="(prefers-color-scheme: light)" srcset="${ctx.raw}/${light}">`,
    `    ${img(file, '100%', alt)}`,
    '  </picture>',
    '</p>',
  ].join('\n');
}

const block = (inner) => `<p align="center">\n${inner}\n</p>`;

export function renderReadme({ cfg, ctx, projects, connect, data, headings }) {
  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const row = projects.slice(i, i + 2);
    const top = row
      .map((p) => `<a href="${esc(p.repoUrl)}">${img(`assets/projects/${p.slug}-top.svg`, pct(p.slices.top.sw), `${p.name} — ${p.description}`)}</a>`)
      .join('');
    const foot = row
      .map((p) => [
        `<a href="${esc(p.repoUrl)}">${img(`assets/projects/${p.slug}-repo.svg`, pct(p.slices.repo.sw), `${p.name}: repository`)}</a>`,
        `<a href="${esc(p.demoUrl)}">${img(`assets/projects/${p.slug}-demo.svg`, pct(p.slices.demo.sw), `${p.name}: live demo`)}</a>`,
        `<a href="${esc(p.starsUrl)}">${img(`assets/projects/${p.slug}-stars.svg`, pct(p.slices.stars.sw), `${p.name}: ${fmt(p.stars)} stars`)}</a>`,
      ].join(''))
      .join('');
    projectRows.push(`${top}<br>\n${foot}`);
  }

  const statsAlt = data
    ? `GitHub stats: ${fmt(data.stars)} stars, ${fmt(data.forks)} forks, ${fmt(data.commits)} commits, ${fmt(data.repos)} repositories, ${fmt(data.followers)} followers. ${fmt(data.contributionsLastYear)} contributions in the last year.`
    : 'GitHub stats and contribution activity';

  const parts = [
    `<!--
  Este README é gerado automaticamente por scripts/build.mjs.
  Para mudar textos, links, projetos ou a stack, edite profile.config.json:
  a GitHub Action reconstrói tudo e atualiza as estatísticas sozinha.
-->`,
    block(`  ${img('assets/banner.svg', '100%', `BUILD. LEARN. EVOLVE. — ${[].concat(cfg.banner?.subtitle || []).join(' | ')}`)}`),
    themed(ctx, 'assets/headings/about.svg', headings.about),
    cfg.about,
    themed(ctx, 'assets/headings/stack.svg', headings.stack),
    block(`  ${img('assets/tech-stack.svg', '100%', `Tech stack: ${cfg.techStack.map((t) => t.name).join(', ')}`)}`),
  ];
  if (projects.length) {
    parts.push(themed(ctx, 'assets/headings/projects.svg', headings.projects), block(projectRows.join('<br>\n')));
  }
  if (cfg.learning?.length) {
    parts.push(
      themed(ctx, 'assets/headings/learning.svg', headings.learning),
      block(`  ${img('assets/learning.svg', '100%', `Currently learning: ${cfg.learning.map((l) => l.name).join(', ')}`)}`),
    );
  }
  parts.push(themed(ctx, 'assets/github-stats.svg', statsAlt));
  if (connect.length) {
    parts.push(
      themed(ctx, 'assets/headings/connect.svg', headings.connect),
      cfg.connect?.text || '',
      block(connect.map((c) => `<a href="${esc(c.url)}">${img(`assets/connect/${c.kind}.svg`, pct(c.width), `${c.title}: ${c.subtitle}`)}</a>`).join('')),
    );
  }
  return `${parts.filter(Boolean).join('\n\n')}\n`;
}
