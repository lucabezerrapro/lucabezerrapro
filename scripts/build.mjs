#!/usr/bin/env node
/**
 * Gera o README.md e todos os SVGs da pasta assets/ a partir de profile.config.json.
 *
 *   node scripts/build.mjs
 *
 * - Na GitHub Action: usa o GITHUB_TOKEN automático para buscar estrelas, forks,
 *   commits, repositórios, seguidores e o calendário de contribuições.
 * - No seu computador: sem token, reaproveita o último resultado salvo em
 *   data/github.json (ou use GITHUB_TOKEN=seu_token node scripts/build.mjs).
 *
 * Não precisa de npm install: só Node 18+.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as UI from './lib/components.mjs';
import { fetchGitHubData } from './lib/github.mjs';
import { renderReadme } from './lib/readme.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const HEADINGS = {
  about: ['About Me', 'user'],
  stack: ['Tech Stack', 'layers'],
  projects: ['Featured Projects', 'code'],
  learning: ['Currently Learning', 'book-open'],
  connect: ['Connect', 'link'],
};

const slugify = (s) =>
  String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';

const bareUrl = (u) => String(u).replace(/^mailto:/, '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');

export function resolveContext(cfg, env = process.env) {
  const login = (cfg.github?.username || env.GITHUB_REPOSITORY_OWNER || '').trim() || 'SEU-USUARIO';
  const repo = env.GITHUB_REPOSITORY || `${login}/${login}`;
  const branch = env.GITHUB_REF_NAME || cfg.github?.branch || 'main';
  return { login, repo, branch, raw: `https://raw.githubusercontent.com/${repo}/${branch}` };
}

function connectItems(connect = {}) {
  const items = [];
  if (connect.linkedin) {
    const url = connect.linkedin.startsWith('http') ? connect.linkedin : `https://www.linkedin.com/in/${connect.linkedin}`;
    items.push({ kind: 'linkedin', title: 'LinkedIn', url, subtitle: bareUrl(url) });
  }
  if (connect.portfolio) {
    const url = connect.portfolio.startsWith('http') ? connect.portfolio : `https://${connect.portfolio}`;
    items.push({ kind: 'portfolio', title: 'Portfolio', url, subtitle: bareUrl(url) });
  }
  if (connect.email) items.push({ kind: 'email', title: 'Email', url: `mailto:${bareUrl(connect.email)}`, subtitle: bareUrl(connect.email) });
  return items;
}

/** Pure render step: config + context + data -> { relativePath: content }. */
export function renderAll(cfg, ctx, data) {
  const files = {};
  const name = cfg.name || data?.name || ctx.login;
  const headings = Object.fromEntries(Object.entries(HEADINGS).map(([id, [title]]) => [id, cfg.headings?.[id] || title]));

  files['assets/banner.svg'] = UI.banner({ subtitle: cfg.banner?.subtitle });
  for (const [id, [, iconName]] of Object.entries(HEADINGS)) {
    files[`assets/headings/${id}.svg`] = UI.heading({ title: headings[id], icon: iconName, theme: 'dark' });
    files[`assets/headings/${id}-light.svg`] = UI.heading({ title: headings[id], icon: iconName, theme: 'light' });
  }
  files['assets/tech-stack.svg'] = UI.techStack(cfg.techStack || []);

  const projects = (cfg.projects || []).map((p) => {
    const [owner, repoName] = p.repo.includes('/') ? p.repo.split('/') : [ctx.login, p.repo];
    const repoUrl = `https://github.com/${owner}/${repoName}`;
    const live = data?.projects?.[p.repo];
    return {
      ...p,
      slug: slugify(repoName),
      repoUrl,
      demoUrl: p.demo || live?.homepage || repoUrl,
      starsUrl: `${repoUrl}/stargazers`,
      stars: live ? live.stars : null,
      slices: {},
    };
  });
  const rowCount = Math.ceil(projects.length / 2);
  projects.forEach((p, i) => {
    const row = Math.floor(i / 2);
    const slices = UI.projectCard(p, {
      side: i % 2 === 0 ? 'left' : 'right',
      topPad: row === 0 ? 4 : 8,
      bottomPad: row === rowCount - 1 ? 4 : 9,
    });
    for (const k of ['top', 'repo', 'demo', 'stars']) {
      p.slices[k] = slices[k];
      files[`assets/projects/${p.slug}-${k}.svg`] = slices[k].svg;
    }
  });

  if (cfg.learning?.length) files['assets/learning.svg'] = UI.learning(cfg.learning);
  files['assets/github-stats.svg'] = UI.statsRow({ data, name, theme: 'dark' });
  files['assets/github-stats-light.svg'] = UI.statsRow({ data, name, theme: 'light' });

  const connect = UI.connectCards(connectItems(cfg.connect));
  for (const c of connect) files[`assets/connect/${c.kind}.svg`] = c.svg;

  files['README.md'] = renderReadme({ cfg, ctx, projects, connect, data, headings });
  return files;
}

async function loadData(root, cfg, ctx, env, log) {
  const cacheFile = path.join(root, 'data', 'github.json');
  const token = env.GITHUB_TOKEN || env.GH_TOKEN;
  if (token && ctx.login !== 'SEU-USUARIO') {
    try {
      const data = await fetchGitHubData({
        token,
        login: ctx.login,
        projects: cfg.projects || [],
        countPrivate: cfg.stats?.countPrivateContributions !== false,
      });
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(cacheFile, `${JSON.stringify({ updatedAt: new Date().toISOString(), ...data }, null, 2)}\n`);
      log(`✓ Dados do GitHub atualizados para @${data.login}`);
      return data;
    } catch (err) {
      log(`::warning::Não foi possível buscar os dados do GitHub (${err.message}). Usando o último cache.`);
    }
  }
  if (fs.existsSync(cacheFile)) {
    const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    if (cached.login?.toLowerCase() === ctx.login.toLowerCase()) return cached;
  }
  log('ℹ Ainda sem dados do GitHub: os números aparecem após a primeira execução da Action.');
  return null;
}

export async function build({ root = ROOT, env = process.env, log = console.log } = {}) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'profile.config.json'), 'utf8'));
  const ctx = resolveContext(cfg, env);
  const data = await loadData(root, cfg, ctx, env, log);
  const files = renderAll(cfg, ctx, data);

  // Generated folders are rebuilt from scratch so renamed projects leave no leftovers.
  for (const dir of ['assets/projects', 'assets/connect', 'assets/headings']) {
    fs.rmSync(path.join(root, dir), { recursive: true, force: true });
  }
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  log(`✓ ${Object.keys(files).length} arquivos gerados para @${ctx.login}`);
  return { ctx, data, files };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  build().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
